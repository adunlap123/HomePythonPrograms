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

        #implement the Year Calculations
        yearly_budget = category.budget * 12
        year_start = date(year, 1, 1)
        year_end = date(year + 1, 1, 1)
        year_transactions = (
            db.query(Transaction)
            .filter(
                Transaction.category == category.name,
                Transaction.transaction_date >= year_start,
                Transaction.transaction_date < year_end
            )
            .all()
        )
        yearly_added = sum(
            t.amount
            for t in year_transactions
            if t.amount > 0
        )
        yearly_spent = sum(
            abs(t.amount)
            for t in year_transactions
            if t.amount < 0
        )
        yearly_available = (
                yearly_budget +
                yearly_added
        )
        yearly_remaining = (
                yearly_available -
                yearly_spent
        )
        yearly_percent = 0
        if yearly_available > 0:
            yearly_percent = round(
                (
                        yearly_spent /
                        yearly_available
                ) * 100,
                1
            )
        percent_used = 0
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
            "percent_used": percent_used,
            "yearly_budget": round(yearly_budget, 2),
            "yearly_added": round(yearly_added, 2),
            "yearly_spent": round(yearly_spent, 2),
            "yearly_remaining": round(yearly_remaining, 2),
            "yearly_percent": yearly_percent
        })

    return result