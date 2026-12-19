"""Read-only Net Worth transaction report endpoint.

Install at backend/app/routers/networth_transactions.py.
Uses existing networth_transactions and networth_accounts tables.
"""
from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from networth_models import NetWorthAccount, NetWorthTransaction

router = APIRouter(prefix="/networth", tags=["Net Worth Transactions"])


def decimal_text(value):
    """Preserve imported decimal precision for the frontend."""
    return str(value) if value is not None else None


@router.get("/transactions")
def get_networth_transactions(
    account_id: int | None = Query(default=None, ge=1),
    start_date: date | None = None,
    end_date: date | None = None,
    transaction_type: str | None = None,
    search: str | None = None,
    db: Session = Depends(get_db),
):
    """Return dated investment transactions, newest first.

    Filters are optional. This endpoint never changes the database.
    Amount totals are raw transaction totals, not investment gains or net worth.
    """
    if start_date and end_date and start_date > end_date:
        raise HTTPException(status_code=400, detail="Start date must not be after end date")

    query = db.query(NetWorthTransaction, NetWorthAccount).join(
        NetWorthAccount, NetWorthTransaction.account_id == NetWorthAccount.id
    )
    if account_id is not None:
        query = query.filter(NetWorthTransaction.account_id == account_id)
    if start_date is not None:
        query = query.filter(NetWorthTransaction.transaction_date >= start_date)
    if end_date is not None:
        query = query.filter(NetWorthTransaction.transaction_date <= end_date)
    if transaction_type and transaction_type.strip():
        query = query.filter(NetWorthTransaction.transaction_type == transaction_type.strip())
    if search and search.strip():
        query = query.filter(NetWorthTransaction.description.ilike(f"%{search.strip()}%"))

    records = query.order_by(
        NetWorthTransaction.transaction_date.desc(),
        NetWorthTransaction.id.desc(),
    ).all()

    total = Decimal("0")
    rows = []
    for transaction, account in records:
        if transaction.amount is not None:
            total += Decimal(str(transaction.amount))
        rows.append({
            "id": transaction.id,
            "account_id": transaction.account_id,
            "account_name": account.display_name or account.account_name,
            "institution": account.display_institution or account.institution,
            "transaction_date": transaction.transaction_date.isoformat(),
            "transaction_type": transaction.transaction_type,
            "symbol": transaction.symbol,
            "description": transaction.description,
            "quantity": decimal_text(transaction.quantity),
            "price": decimal_text(transaction.price),
            "amount": decimal_text(transaction.amount),
            "source_sheet": transaction.source_sheet,
            "source_row": transaction.source_row,
        })

    return {
        "total_results": len(rows),
        "total_amount": str(total),
        "transactions": rows,
    }
