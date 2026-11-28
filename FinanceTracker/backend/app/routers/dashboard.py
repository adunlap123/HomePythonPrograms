from fastapi import APIRouter
from fastapi import Depends
from sqlalchemy.orm import Session
from datetime import date
from database import get_db
from app.models.transaction import Transaction

router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"]
)

@router.get("/")
def dashboard(
        year: int,
        month: int,
        db: Session = Depends(get_db)
):

    start_date = date(year, month, 1)

    if month == 12:
        end_date = date(year + 1, 1, 1)
    else:
        end_date = date(year, month + 1, 1)

    transactions = (
        db.query(Transaction)
        .filter(
            Transaction.transaction_date >= start_date,
            Transaction.transaction_date < end_date
        )
        .all()
    )

    expenses = sum(
        abs(t.amount)
        for t in transactions
        if t.amount < 0
    )

    income = sum(
        t.amount
        for t in transactions
        if t.amount > 0
    )

    return {
        "transaction_count": len(transactions),
        "income": round(abs(income), 2),
        "expenses": round(expenses, 2),
        "net": round(abs(income) - expenses, 2)
    }

