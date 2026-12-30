"""Net Worth import API, independent of the existing Finance Tracker importer.

Add `from app.routers.networth_imports import router as networth_imports_router`
to main.py, then `app.include_router(networth_imports_router)`.

POST /networth-imports/preview: validate selected worksheets (including HSA and Cot Fidelity) without writing.
POST /networth-imports/import: save accounts, monthly snapshots, and dated transactions.
"""
import json
from collections import Counter, defaultdict
from decimal import Decimal
from io import BytesIO

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from database import get_db
from networth_models import NetWorthAccount, NetWorthHolding, NetWorthTransaction
from app.services.networth_import_service import parse_networth_workbook

router = APIRouter(prefix="/networth-imports", tags=["Net Worth Imports"])


def _account_key(values):
    """Stable account identity; transaction workbook sheet may differ from position sheet."""
    return (values["source_sheet"], values["institution"],
            values["account_name"], values["account_number"])


def _tx_key(values):
    """Content fingerprint excluding Excel row number, which changes between exports."""
    def normalized_number(item):
        if item is None:
            return None
        return Decimal(str(item)).normalize()

    return (values["transaction_date"], values["source_sheet"],
            values["transaction_type"], values["description"], values["symbol"],
            normalized_number(values["quantity"]), normalized_number(values["price"]),
            normalized_number(values["amount"]))


def _existing_tx_key(record):
    return _tx_key({
        "transaction_date": record.transaction_date,
        "source_sheet": record.source_sheet,
        "transaction_type": record.transaction_type or "",
        "description": record.description or "",
        "symbol": record.symbol or "",
        "quantity": record.quantity,
        "price": record.price,
        "amount": record.amount,
    })


async def _parse_input(file, snapshot_year, snapshot_month, selected_sheets):
    if not file.filename or not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(400, "Please select an .xlsx workbook")
    try:
        document = await file.read()
        if not document or len(document) > 25 * 1024 * 1024:
            raise HTTPException(400, "Workbook is empty or exceeds the 25 MB limit")
        try:
            selected = json.loads(selected_sheets) if selected_sheets else None
        except (ValueError, TypeError):
            raise HTTPException(400, "Invalid worksheet selection")
        if selected is not None and (not isinstance(selected, list) or
            not selected or any(not isinstance(item, str) for item in selected)):
            raise HTTPException(400, "Select at least one valid worksheet")
        return parse_networth_workbook(BytesIO(document), snapshot_year, snapshot_month, selected)
    except ValueError as error:
        raise HTTPException(400, str(error)) from error
    except (OSError, KeyError, IndexError) as error:
        raise HTTPException(400, "Workbook layout could not be read") from error
    finally:
        await file.close()


def _matching_accounts(db, parsed):
    """Retrieve known accounts by identity; no writes during preview."""
    known = {(_account_key({
                "source_sheet": row.source_sheet,
                "institution": row.institution,
                "account_name": row.account_name,
                "account_number": row.account_number or "",
            })): row
            for row in db.query(NetWorthAccount).all()}
    identities = {_account_key(item["account"]) for item in
                  (parsed["accounts"] + parsed["transactions"])}
    return known, identities


def _conflict_accounts(db, parsed, known, year, month):
    position_keys = {_account_key(p["account"]) for p in parsed["accounts"]}
    relevant_ids = [known[k].id for k in position_keys if k in known]
    if not relevant_ids:
        return set()
    rows = db.query(NetWorthHolding.account_id).filter(
        NetWorthHolding.snapshot_year == year,
        NetWorthHolding.snapshot_month == month,
        NetWorthHolding.account_id.in_(relevant_ids)
    ).distinct().all()
    return {row[0] for row in rows}


@router.post("/preview")
async def preview_networth(
    file: UploadFile = File(...),
    snapshot_month: int = Form(..., ge=1, le=12),
    snapshot_year: int = Form(..., ge=1900, le=2200),
    selected_sheets: str = Form(""),
    db: Session = Depends(get_db),
):
    parsed = await _parse_input(file, snapshot_year, snapshot_month, selected_sheets)
    known, _ = _matching_accounts(db, parsed)
    conflicts = _conflict_accounts(db, parsed, known, snapshot_year, snapshot_month)
    return {
        "snapshot_month": snapshot_month,
        "snapshot_year": snapshot_year,
        "account_detail_rows": len(parsed["accounts"]),
        "transactions_in_file": len(parsed["transactions"]),
        "account_rows_by_sheet": dict(Counter(a["source_sheet"] for a in parsed["accounts"])),
        "transaction_rows_by_sheet": dict(Counter(t["source_sheet"] for t in parsed["transactions"])),
        "accounts_with_existing_snapshots": len(conflicts),
        "requires_replacement_confirmation": bool(conflicts),
        "saved": False,
    }


@router.post("/import")
async def import_networth(
    file: UploadFile = File(...),
    snapshot_month: int = Form(..., ge=1, le=12),
    snapshot_year: int = Form(..., ge=1900, le=2200),
    replace_existing: bool = Form(False),
    selected_sheets: str = Form(""),
    db: Session = Depends(get_db),
):
    parsed = await _parse_input(file, snapshot_year, snapshot_month, selected_sheets)
    known, identities = _matching_accounts(db, parsed)
    conflicts = _conflict_accounts(db, parsed, known, snapshot_year, snapshot_month)
    if conflicts and not replace_existing:
        raise HTTPException(409, detail={
            "message": "Monthly snapshots already exist for one or more imported accounts. Confirm replacement to continue.",
            "accounts_with_existing_snapshots": len(conflicts),
        })

    new_accounts = 0
    inserted_snapshots = 0
    inserted_transactions = 0
    duplicates_skipped = 0
    replaced_snapshots = 0
    try:
        # Changes only become permanent at the single commit below.
        for identity in sorted(identities):
            if identity not in known:
                seed = next(item["account"] for item in
                            (parsed["accounts"] + parsed["transactions"])
                            if _account_key(item["account"]) == identity)
                model = NetWorthAccount(**seed)
                db.add(model)
                db.flush()  # obtain ID without committing
                known[identity] = model
                new_accounts += 1
        by_account = defaultdict(list)
        for entry in parsed["accounts"]:
            by_account[known[_account_key(entry["account"])].id].append(entry)

        for account_id, snapshots in by_account.items():
            if account_id in conflicts:
                old = db.query(NetWorthHolding).filter(
                    NetWorthHolding.account_id == account_id,
                    NetWorthHolding.snapshot_year == snapshot_year,
                    NetWorthHolding.snapshot_month == snapshot_month,
                ).all()
                for row in old:
                    db.delete(row)
                replaced_snapshots += len(old)
            for item in snapshots:
                db.add(NetWorthHolding(
                    account_id=account_id,
                    snapshot_month=snapshot_month,
                    snapshot_year=snapshot_year,
                    record_type=item["record_type"],
                    symbol=item["symbol"],
                    description=item["description"],
                    quantity=item["quantity"], price=item["price"],
                    value=item["value"], cost_basis=item["cost_basis"],
                    source_sheet=item["source_sheet"],
                ))
                inserted_snapshots += 1

        # Deduplicate by content and account, not by sheet position.
        # A multiset retains legitimately repeated identical entries.
        grouped = defaultdict(list)
        for entry in parsed["transactions"]:
            grouped[known[_account_key(entry["account"])].id].append(entry)
        for account_id, entries in grouped.items():
            existing = Counter(_existing_tx_key(row) for row in db.query(NetWorthTransaction).filter(
                NetWorthTransaction.account_id == account_id).all())
            seen_in_file = Counter()
            for item in entries:
                fingerprint = _tx_key(item)
                seen_in_file[fingerprint] += 1
                if seen_in_file[fingerprint] <= existing[fingerprint]:
                    duplicates_skipped += 1
                    continue
                db.add(NetWorthTransaction(
                    account_id=account_id,
                    transaction_date=item["transaction_date"],
                    description=item["description"],
                    transaction_type=item["transaction_type"],
                    symbol=item["symbol"], quantity=item["quantity"],
                    price=item["price"], amount=item["amount"],
                    source_sheet=item["source_sheet"], source_row=item["source_row"],
                ))
                inserted_transactions += 1

        db.commit()
    except Exception:
        db.rollback()
        raise

    return {
        "saved": True,
        "snapshot_month": snapshot_month,
        "snapshot_year": snapshot_year,
        "new_accounts": new_accounts,
        "account_detail_rows_saved": inserted_snapshots,
        "previous_snapshot_rows_replaced": replaced_snapshots,
        "transactions_saved": inserted_transactions,
        "duplicate_transactions_skipped": duplicates_skipped,
    }
