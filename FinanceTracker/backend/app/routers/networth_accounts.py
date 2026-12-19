"""Read-only Net Worth accounts report API.

Install as backend/app/routers/networth_accounts.py.
Uses existing networth_accounts and networth_holdings tables.
"""
from collections import defaultdict
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, ConfigDict, Field

from database import get_db
from networth_models import NetWorthAccount, NetWorthHolding

router = APIRouter(prefix="/networth", tags=["Net Worth Accounts"])


def _amount(value):
    return float(value if value is not None else Decimal("0"))


@router.get("/accounts")
def get_networth_accounts(
    year: int = Query(..., ge=1900, le=2200),
    month: int = Query(..., ge=1, le=12),
    db: Session = Depends(get_db),
):
    accounts = db.query(NetWorthAccount).order_by(
        NetWorthAccount.institution,
        NetWorthAccount.account_name,
        NetWorthAccount.id,
    ).all()
    holdings = db.query(NetWorthHolding).filter(
        NetWorthHolding.snapshot_year == year,
        NetWorthHolding.snapshot_month == month,
    ).order_by(NetWorthHolding.account_id, NetWorthHolding.id).all()

    by_account = defaultdict(list)
    for holding in holdings:
        by_account[holding.account_id].append(holding)

    output = []
    total_net_worth = Decimal("0")
    for account in accounts:
        details = by_account.get(account.id, [])
        balance = sum((Decimal(str(h.value)) for h in details), Decimal("0"))
        included = bool(account.include_in_networth)
        is_liability = account.asset_or_liability == "LIABILITY"
        if included and details:
            total_net_worth += -balance if is_liability else balance

        output.append({
            "id": account.id,
            "account_name": account.display_name or account.account_name,
            "imported_account_name": account.account_name,
            "imported_institution": account.institution,
            "display_name": account.display_name,
            "display_institution": account.display_institution,
            "notes": account.notes,
            "institution": account.display_institution or account.institution,
            "account_number": account.account_number,
            "account_type": account.account_type,
            "source_sheet": account.source_sheet,
            "asset_or_liability": account.asset_or_liability,
            "include_in_networth": included,
            "has_snapshot": bool(details),
            "balance": _amount(balance) if details else None,
            "investments": [
                {
                    "id": h.id,
                    "record_type": h.record_type,
                    "symbol": h.symbol,
                    "description": h.description,
                    "quantity": _amount(h.quantity) if h.quantity is not None else None,
                    "price": _amount(h.price) if h.price is not None else None,
                    "value": _amount(h.value),
                    "cost_basis": _amount(h.cost_basis) if h.cost_basis is not None else None,
                }
                for h in details
            ],
        })

    return {
        "snapshot_year": year,
        "snapshot_month": month,
        "total_net_worth": _amount(total_net_worth),
        "accounts": output,
    }


class AccountEdits(BaseModel):
    """Only editable, non-import-identity fields."""
    model_config = ConfigDict(extra="forbid")
    display_name: str | None = Field(default=None, max_length=200)
    display_institution: str | None = Field(default=None, max_length=100)
    account_type: str | None = Field(default=None, max_length=100)
    include_in_networth: bool | None = None
    notes: str | None = Field(default=None, max_length=2000)


@router.patch("/accounts/{account_id}")
def edit_networth_account(account_id: int, changes: AccountEdits, db: Session = Depends(get_db)):
    row = db.query(NetWorthAccount).filter(NetWorthAccount.id == account_id).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Account not found")
    edits = changes.model_dump(exclude_unset=True)
    for key in ("display_name", "display_institution", "account_type"):
        if key in edits and edits[key] is not None:
            edits[key] = edits[key].strip()
            if not edits[key]:
                edits[key] = None
    if "include_in_networth" in edits and edits["include_in_networth"] is None:
        raise HTTPException(status_code=422, detail="Include in net worth must be true or false")
    for key, value in edits.items():
        setattr(row, key, value)
    try:
        db.commit()
        db.refresh(row)
    except Exception:
        db.rollback()
        raise
    return {
        "saved": True,
        "id": row.id,
        "account_name": row.display_name or row.account_name,
        "institution": row.display_institution or row.institution,
        "imported_account_name": row.account_name,
        "imported_institution": row.institution,
        "display_name": row.display_name,
        "display_institution": row.display_institution,
        "notes": row.notes,
        "account_type": row.account_type,
        "include_in_networth": row.include_in_networth,
    }
