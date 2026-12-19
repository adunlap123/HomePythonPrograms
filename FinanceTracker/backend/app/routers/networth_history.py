"""Read-only monthly Net Worth history for the existing Finance Tracker backend.

Install at backend/app/routers/networth_history.py, then register router in main.py.
No schema changes, and no financial records are modified.
"""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from database import get_db
from networth_models import NetWorthAccount, NetWorthHolding

router = APIRouter(prefix="/networth", tags=["Net Worth History"])

MONTH_NAMES = (
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
)
CENT = Decimal("0.01")


def money(value):
    """Serialize amounts as JSON numbers with two decimal places."""
    return float(value.quantize(CENT, rounding=ROUND_HALF_UP))


@router.get("/history")
def monthly_networth_history(
    year: int = Query(..., ge=1900, le=2200),
    db: Session = Depends(get_db),
):
    """Monthly totals with missing-account coverage and month-over-month change.

    Completeness means every currently included account has a snapshot in
    that month. A month without full coverage has net_worth=None, while
    partial_net_worth still reports the sum of available account values.
    Comparisons are shown only when both consecutive months are complete.
    """
    included_accounts = db.query(NetWorthAccount).filter(
        NetWorthAccount.include_in_networth.is_(True)
    ).all()
    account_map = {a.id: a for a in included_accounts}

    snapshots = db.query(NetWorthHolding).filter(
        NetWorthHolding.snapshot_year == year,
        NetWorthHolding.snapshot_month >= 1,
        NetWorthHolding.snapshot_month <= 12,
    ).all()

    values = defaultdict(lambda: defaultdict(lambda: Decimal("0")))
    present = defaultdict(set)
    for snapshot in snapshots:
        account = account_map.get(snapshot.account_id)
        if account is None:
            continue
        month = snapshot.snapshot_month
        amount = Decimal(str(snapshot.value))
        values[month][snapshot.account_id] += amount
        present[month].add(snapshot.account_id)

    months = []
    previous_total = None
    previous_complete = False
    for month in range(1, 13):
        present_ids = present[month]
        missing = [a for a in included_accounts if a.id not in present_ids]
        complete = bool(included_accounts) and not missing
        partial = sum((
            -balance if account_map[account_id].asset_or_liability == "LIABILITY" else balance
            for account_id, balance in values[month].items()
        ), Decimal("0"))
        total = partial if complete else None

        change = None
        change_percent = None
        if complete and previous_complete and previous_total is not None:
            change = total - previous_total
            if previous_total != 0:
                change_percent = (change / abs(previous_total)) * Decimal("100")

        months.append({
            "month": month,
            "month_name": MONTH_NAMES[month - 1],
            "year": year,
            "complete": complete,
            "account_count": len(present_ids),
            "expected_account_count": len(included_accounts),
            "missing_accounts": [
                {"id": a.id, "account_name": a.display_name or a.account_name}
                for a in missing
            ],
            "partial_net_worth": money(partial) if present_ids else None,
            "net_worth": money(total) if total is not None else None,
            "monthly_change": money(change) if change is not None else None,
            "monthly_change_percent": float(change_percent.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
                if change_percent is not None else None,
        })
        previous_total = total
        previous_complete = complete

    return {
        "year": year,
        "included_account_count": len(included_accounts),
        "months": months,
    }
