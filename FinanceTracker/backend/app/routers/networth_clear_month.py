"""Preview and clear one month's Net Worth snapshots only.

Install at backend/app/routers/networth_clear_month.py and register in main.py.
Does NOT delete transactions, account definitions, or other months.
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from networth_models import NetWorthHolding

router = APIRouter(prefix="/networth", tags=["Net Worth Month Maintenance"])


def snapshot_query(db: Session, year: int, month: int):
    return db.query(NetWorthHolding).filter(
        NetWorthHolding.snapshot_year == year,
        NetWorthHolding.snapshot_month == month,
    )


@router.get("/months/{year}/{month}/clear-preview")
def preview_clear_month(
    year: int, month: int, db: Session = Depends(get_db),
):
    if not 1900 <= year <= 2200 or not 1 <= month <= 12:
        raise HTTPException(422, "Invalid month or year")
    rows = snapshot_query(db, year, month)
    return {
        "year": year,
        "month": month,
        "snapshot_rows": rows.count(),
        "account_count": rows.with_entities(NetWorthHolding.account_id).distinct().count(),
        "transactions_affected": 0,
        "confirmation_token": f"CLEAR-{year}-{month:02d}",
    }


@router.delete("/months/{year}/{month}/snapshots")
def clear_month_snapshots(
    year: int,
    month: int,
    confirm: str = Query(..., description="Exact token returned by clear-preview"),
    db: Session = Depends(get_db),
):
    if not 1900 <= year <= 2200 or not 1 <= month <= 12:
        raise HTTPException(422, "Invalid month or year")
    if confirm != f"CLEAR-{year}-{month:02d}":
        raise HTTPException(400, "Explicit confirmation token required")
    try:
        deleted = snapshot_query(db, year, month).delete(synchronize_session=False)
        db.commit()
    except Exception:
        db.rollback()
        raise
    return {
        "cleared": True,
        "year": year,
        "month": month,
        "snapshot_rows_deleted": deleted,
        "transactions_deleted": 0,
    }
