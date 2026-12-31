from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import text
from database import get_db
from auth.auth_dependencies import require_admin
from datetime import date
from datetime import datetime
from decimal import Decimal
from app.models.transaction import Transaction
from app.schemas.transaction import (
    TransactionCreate,
    TransactionResponse
)
import csv
from io import StringIO
from fastapi import UploadFile
from fastapi import File
from fastapi import Depends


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

@router.get("/clear-preview", dependencies=[Depends(require_admin)])
def preview_clear_transactions(
        start_date: date = Query(...),
        end_date: date = Query(...),
        db: Session = Depends(get_db)
):
    if start_date > end_date:
        raise HTTPException(status_code=400, detail="Start date must not exceed end date")
    count = db.query(Transaction).filter(
        Transaction.transaction_date >= start_date,
        Transaction.transaction_date <= end_date
    ).count()
    return {"start_date": start_date, "end_date": end_date, "count": count}


@router.delete("/", dependencies=[Depends(require_admin)])
def clear_transactions_list(
        start_date: date = Query(...),
        end_date: date = Query(...),
        expected_count: int = Query(..., ge=0),
        db: Session = Depends(get_db)
):
    if start_date > end_date:
        raise HTTPException(status_code=400, detail="Start date must not exceed end date")
    try:
        # Lock SQLite against concurrent writers before verifying the count.
        db.execute(text("BEGIN IMMEDIATE"))
        matching = db.query(Transaction).filter(
            Transaction.transaction_date >= start_date,
            Transaction.transaction_date <= end_date
        )
        actual_count = matching.count()
        if actual_count != expected_count:
            raise HTTPException(status_code=409, detail="Transaction count changed. Preview again before deleting.")
        deleted = matching.delete(synchronize_session=False)
        db.commit()
        return {"message": "Transactions deleted", "deleted_records": deleted}
    except Exception:
        db.rollback()
        raise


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
    original_amount = Decimal(str(record.amount or 0))
    formatted_amount = f"{'-' if original_amount < 0 else ''}${abs(original_amount):,.2f}"
    clone_note = f"Cloned from {record.description} {formatted_amount}"
    original_notes = (record.notes or "").strip()
    duplicate_notes = f"{original_notes}\n{clone_note}" if original_notes else clone_note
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
                duplicate_notes
        )
        db.add(copy)
        inserted += 1
    db.commit()
    return {
        "duplicated": inserted
    }

@router.post("/import-csv")
async def import_transactions_csv(
        file: UploadFile = File(...),
        db: Session = Depends(get_db)
):

    contents = await file.read()

    csv_text = contents.decode(
        "utf-8"
    )

    reader = csv.DictReader(
        StringIO(csv_text)
    )

    inserted = 0
    duplicates = 0

    for row in reader:

        transaction_date = datetime.strptime(
            row["Transaction Date"],
            "%Y-%m-%d"
        ).date()

        imported_date = datetime.strptime(
            row["Imported Date"],
            "%Y-%m-%d"
        ).date()

        account_name = row["Account"]

        description = row["Description"]

        amount = float(
            row["Amount"]
        )

        category = (
            row["Category"]
            if row["Category"]
            else None
        )

        notes = (
            row["Notes"]
            if row["Notes"]
            else None
        )

        existing = (
            db.query(Transaction)
            .filter(
                Transaction.account_name == account_name,
                Transaction.transaction_date == transaction_date,
                Transaction.description == description,
                Transaction.amount == amount
            )
            .first()
        )

        if existing:
            duplicates += 1

            continue

        transaction = Transaction(
            transaction_date=
                transaction_date,

            imported_date=
                imported_date,

            account_name=
                account_name,

            description=
                description,

            amount=
                amount,

            category=
                category,

            notes=
                notes
        )

        db.add(transaction)

        inserted += 1

    db.commit()

    return {
        "inserted": inserted,
        "duplicates": duplicates
    }