"""Read-only account balance history for the Net Worth Tracker.
Install in backend/app/routers/networth_account_history.py and include router.
"""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
from networth_models import NetWorthAccount, NetWorthHolding

router = APIRouter(prefix="/networth", tags=["Net Worth Account History"])
MONTHS = ("January", "February", "March", "April", "May", "June",
          "July", "August", "September", "October", "November", "December")
CENT = Decimal("0.01")


def as_money(value):
    return float(value.quantize(CENT, rounding=ROUND_HALF_UP))


@router.get("/accounts/{account_id}/history")
def account_balance_history(account_id: int, year: int = Query(..., ge=1900, le=2200),
                            db: Session = Depends(get_db)):
    account = db.query(NetWorthAccount).filter(NetWorthAccount.id == account_id).first()
    if account is None:
        raise HTTPException(status_code=404, detail="Account not found")
    holdings = db.query(NetWorthHolding).filter(
        NetWorthHolding.account_id == account_id,
        NetWorthHolding.snapshot_year == year,
        NetWorthHolding.snapshot_month >= 1,
        NetWorthHolding.snapshot_month <= 12,
    ).all()
    monthly = defaultdict(lambda: {"value": Decimal("0"), "count": 0})
    for holding in holdings:
        monthly[holding.snapshot_month]["value"] += Decimal(str(holding.value))
        monthly[holding.snapshot_month]["count"] += 1
    rows = []
    previous = None
    for month in range(1, 13):
        item = monthly.get(month)
        balance = item["value"] if item else None
        change = balance - previous if balance is not None and previous is not None else None
        percent = (change / abs(previous) * 100) if change is not None and previous != 0 else None
        rows.append({
            "id": month,
            "month": month,
            "month_name": MONTHS[month - 1],
            "year": year,
            "status": "Snapshot" if item else "No snapshot",
            "detail_count": item["count"] if item else 0,
            "balance": as_money(balance) if balance is not None else None,
            "monthly_change": as_money(change) if change is not None else None,
            "monthly_change_percent": float(percent.quantize(CENT, rounding=ROUND_HALF_UP)) if percent is not None else None,
        })
        previous = balance
    return {
        "account_id": account.id,
        "account_name": account.display_name or account.account_name,
        "institution": account.display_institution or account.institution,
        "year": year,
        "months": rows,
    }
