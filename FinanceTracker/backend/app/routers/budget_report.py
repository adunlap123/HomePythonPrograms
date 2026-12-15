from fastapi import APIRouter
from fastapi import Depends

from sqlalchemy.orm import Session

from datetime import date

from database import get_db

from app.models.category import Category
from app.models.transaction import Transaction

router = APIRouter(
    prefix="/budget-report",
    tags=["Budget Report"]
)

@router.get("/")
def budget_report(
        year: int,
        month: int,
        db: Session = Depends(get_db)
):

    start_date = date(year, month, 1)

    if month == 12:
        end_date = date(year + 1, 1, 1)
    else:
        end_date = date(year, month + 1, 1)

    categories = (
        db.query(Category)
        .order_by(Category.name)
        .all()
    )

    result = []

    for category in categories:

        transactions = (
            db.query(Transaction)
            .filter(
                Transaction.category == category.name,
                Transaction.transaction_date >= start_date,
                Transaction.transaction_date < end_date
            )
            .all()
        )

        added = sum(
            t.amount
            for t in transactions
            if t.amount > 0
        )

        available = (
                category.budget + added
        )

        spent = sum(
            abs(t.amount)
            for t in transactions
            if t.amount < 0
        )

        remaining = (
            available - spent
            if category.budget is not None
            else None
        )

        if (
                available is not None
                and available > 0
        ):
            percent_used = round(
                (spent / available) * 100,
                1
            )

        result.append({
            "category": category.name,
            "budget": category.budget,
            "added": round(added, 2),
            "spent": round(spent, 2),
            "remaining": (
                round(remaining, 2)
                if remaining is not None
                else None
            ),
            "percent_used": percent_used
        })

    return result