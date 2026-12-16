from fastapi import APIRouter
from fastapi import Depends
from fastapi import HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text
from database import get_db
from app.models.category import Category
from app.models.category_keyword import CategoryKeyword
from app.models.transaction import Transaction
from app.schemas.category import (
    CategoryCreate,
    CategoryUpdate
)
from app.schemas.category_keyword import (
    KeywordCreate
)
import csv
import io
from fastapi.responses import Response

router = APIRouter(
    prefix="/categories",
    tags=["Categories"]
)

@router.get("/")
def get_categories(
        db: Session = Depends(get_db)
):

    return (
        db.query(Category)
        .order_by(
            Category.name
        )
        .all()
    )

@router.get(
    "/{category_id}/keywords"
)
def get_keywords(
        category_id: int,
        db: Session = Depends(get_db)
):
    return (
        db.query(CategoryKeyword)
        .filter(
            CategoryKeyword.category_id
            == category_id
        )
        .order_by(
            CategoryKeyword.keyword
        )
        .all()
    )

@router.get(
    "/{category_id}/transaction-count"
)
def get_transaction_count(
        category_id: int,
        db: Session = Depends(get_db)
):
    category = (
        db.query(Category)
        .filter(
            Category.id == category_id
        )
        .first()
    )
    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found"
        )
    count = (
        db.query(Transaction)
        .filter(
            Transaction.category ==
            category.name
        )
        .count()
    )
    return {"count": count}


@router.post("/")
def create_category(
        category: CategoryCreate,
        db: Session = Depends(get_db)
):
    existing = (
        db.query(Category)
        .filter(
            Category.name == category.name
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=400,
            detail="Category already exists"
        )
    record = Category(
        name=category.name,
        budget=category.budget,
        notes=category.notes
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record

@router.post(
    "/{category_id}/keywords"
)
def add_keyword(
        category_id: int,
        payload: KeywordCreate,
        db: Session = Depends(get_db)
):
    existing = (
        db.query(CategoryKeyword)
        .filter(
            CategoryKeyword.category_id
            == category_id,

            CategoryKeyword.keyword.ilike(
                payload.keyword
            )
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=400,
            detail="Keyword already exists"
        )

    record = CategoryKeyword(
        category_id=category_id,
        keyword=payload.keyword
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record

@router.post(
    "/{category_id}/reassign"
)
def reassign_category(
        category_id: int,
        db: Session = Depends(get_db)
):
    category = (
        db.query(Category)
        .filter(
            Category.id == category_id
        )
        .first()
    )
    keywords = (
        db.query(CategoryKeyword)
        .filter(
            CategoryKeyword.category_id ==
            category_id
        )
        .all()
    )
    (
        db.query(Transaction)
        .filter(
            Transaction.category ==
            category.name
        )
        .update(
            {"category": None}
        )
    )
    assigned = 0
    for keyword_record in keywords:
        keyword = (
            keyword_record.keyword
            .upper()
        )
        transactions = (
            db.query(Transaction)
            .filter(
                Transaction.description
                .ilike(
                    f"%{keyword}%"
                )
            )
            .all()
        )
        for transaction in transactions:
            transaction.category = (
                category.name
            )
            assigned += 1
        db.commit()
        return {"assigned": assigned}

@router.put("/keywords/{keyword_id}")
def update_keyword(
        keyword_id: int,
        payload: KeywordCreate,
        db: Session = Depends(get_db)
):
    keyword = (
        db.query(CategoryKeyword)
        .filter(
            CategoryKeyword.id == keyword_id
        )
        .first()
    )
    if not keyword:
        raise HTTPException(
            status_code=404,
            detail="Keyword not found"
        )
    keyword.keyword = payload.keyword
    db.commit()
    db.refresh(keyword)
    return keyword

@router.put("/{category_id}")
def update_category(
        category_id: int,
        category: CategoryUpdate,
        db: Session = Depends(get_db)
):
    record = (
        db.query(Category)
        .filter(
            Category.id == category_id
        )
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=404,
            detail="Category not found"
        )
    record.name = category.name
    record.budget = category.budget
    record.notes = category.notes
    db.commit()
    db.refresh(record)
    return record

@router.delete("/{category_id}")
def delete_category(
        category_id: int,
        db: Session = Depends(get_db)
):
    category = (
        db.query(Category)
        .filter(
            Category.id == category_id
        )
        .first()
    )
    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found"
        )
    (
        db.query(Transaction)
        .filter(
            Transaction.category ==
            category.name
        )
        .update(
            {"category": None}
        )
    )
    (
        db.query(CategoryKeyword)
        .filter(
            CategoryKeyword.category_id
            == category_id
        )
        .delete()
    )
    db.delete(category)
    db.commit()
    return {
        "success": True
    }

@router.delete(
    "/keywords/{keyword_id}"
)
def delete_keyword(
        keyword_id: int,
        db: Session = Depends(get_db)
):
    keyword = (
        db.query(CategoryKeyword)
        .filter(
            CategoryKeyword.id
            == keyword_id
        )
        .first()
    )
    if not keyword:
        raise HTTPException(
            status_code=404,
            detail="Keyword not found"
        )
    db.delete(keyword)
    db.commit()
    return {
        "success": True
    }

@router.delete("/")
def clear_categories(
        db: Session = Depends(get_db)
):

    deleted = (
        db.query(Category)
        .delete()
    )

    db.commit()

    return {
        "message": "Categories cleared",
        "deleted_records": deleted
    }

@router.get("/export")
def export_categories(
        db: Session = Depends(get_db)
):
    output = io.StringIO()
    writer = csv.writer(
        output
    )
    writer.writerow([
        "Category",
        "Budget",
        "Keywords",
        "Notes"
    ])
    categories = (
        db.query(Category)
        .order_by(Category.name)
        .all()
    )
    for category in categories:
        keywords = (
            db.query(CategoryKeyword)
            .filter(
                CategoryKeyword.category_id
                == category.id
            )
            .order_by(
                CategoryKeyword.keyword
            )
            .all()
        )
        keyword_string = ", ".join(
            keyword.keyword
            for keyword in keywords
        )
        writer.writerow([
            category.name,
            category.budget,
            keyword_string,
            category.notes or ""
        ])
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={
            "Content-Disposition":
                "attachment; filename=FinanceTrackerCategories.csv"
        }
    )