from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from datetime import date
from app.models.transaction import Transaction
from app.schemas.transaction import (
    TransactionCreate,
    TransactionResponse
)

router = APIRouter(
    prefix="/transactions",
    tags=["Transactions"]
)

print("Router created")


@router.get(
    "/",
    response_model=list[TransactionResponse]
)
def get_transactions(
        db: Session = Depends(get_db)
):

    return db.query(
        Transaction
    ).all()


@router.post(
    "/",
    response_model=TransactionResponse
)
def create_transaction(
        transaction: TransactionCreate,
        db: Session = Depends(get_db)
):

    record = Transaction(
        account_name=transaction.account_name,
        transaction_date=transaction.transaction_date,
        description=transaction.description,
        amount=transaction.amount,
        category=transaction.category,
        notes=transaction.notes
    )

    db.add(record)

    db.commit()

    db.refresh(record)

    return record

@router.put("/{transaction_id}")
def update_transaction(
        transaction_id: int,
        data: TransactionCreate,
        db: Session = Depends(get_db)
):

    record = (
        db.query(Transaction)
        .filter(Transaction.id == transaction_id)
        .first()
    )

    if not record:
        return {"error": "not found"}

    record.account_name = data.account_name
    record.transaction_date = data.transaction_date
    record.description = data.description
    record.amount = data.amount
    record.category = data.category
    record.notes = data.notes

    db.commit()

    db.refresh(record)

    return record

@router.delete("/")
def clear_transactions_list(
        db: Session = Depends(get_db)
):

    deleted = (
        db.query(Transaction)
        .delete()
    )

    db.commit()

    return {
        "message": "Database cleared",
        "deleted_records": deleted
    }

@router.delete("/{transaction_id}")
def delete_transaction(
        transaction_id: int,
        db: Session = Depends(get_db)
):

    record = (
        db.query(Transaction)
        .filter(
            Transaction.id == transaction_id
        )
        .first()
    )

    if not record:

        return {
            "error": "Transaction not found"
        }

    db.delete(record)

    db.commit()

    return {
        "message": "Deleted",
        "id": transaction_id
    }

@router.post(
    "/{transaction_id}/duplicate"
)
def duplicate_transaction(
        transaction_id: int,
        count: int,
        db: Session = Depends(get_db)
):
    record = (
        db.query(Transaction)
        .filter(
            Transaction.id == transaction_id
        )
        .first()
    )
    if not record:
        return {
            "error": "Transaction not found"
        }
    inserted = 0
    for _ in range(count):
        copy = Transaction(
            account_name=
                record.account_name,
            transaction_date=
                record.transaction_date,
            imported_date=
                date.today(),
            description=
                record.description,
            amount=
                record.amount,
            category=
                record.category,
            notes=
                record.notes
        )
        db.add(copy)
        inserted += 1
    db.commit()
    return {
        "duplicated": inserted
    }