from fastapi import APIRouter
from auth.auth_users_router import require_admin
from fastapi import Depends
from fastapi import HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_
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

@router.post("/reassign-all")
def reassign_all_categories(
        db: Session = Depends(get_db),
        _admin = Depends(require_admin)
):
    """Assign by longest matching keyword; ties use category name, then ID."""
    categories = db.query(Category).all()
    keywords = db.query(CategoryKeyword).all()
    names = {c.id: c.name for c in categories}
    rules = sorted(
        [(k.keyword.strip().casefold(), k.category_id) for k in keywords
         if k.keyword and k.keyword.strip() and k.category_id in names],
        key=lambda x: (-len(x[0]), names[x[1]].casefold(), x[1])
    )
    updated = unchanged = unmatched = 0
    try:
        for transaction in db.query(Transaction).yield_per(500):
            description = (transaction.description or "").casefold()
            match = next((names[category_id] for keyword, category_id in rules
                          if keyword in description), None)
            if match is None:
                unmatched += 1
            elif transaction.category == match:
                unchanged += 1
            else:
                transaction.category = match
                updated += 1
        db.commit()
    except Exception:
        db.rollback()
        raise
    return {"updated": updated, "unchanged": unchanged, "unmatched": unmatched}


@router.post("/{category_id}/reassign")
def reassign_category(
        category_id: int,
        db: Session = Depends(get_db)
):
    # Find the selected category
    category = (
        db.query(Category)
        .filter(Category.id == category_id)
        .first()
    )
    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found."
        )
    # Get all keywords for this category
    keyword_records = (
        db.query(CategoryKeyword)
        .filter(
            CategoryKeyword.category_id == category_id
        )
        .all()
    )
    keywords = list({
        record.keyword.strip()
        for record in keyword_records
        if record.keyword and record.keyword.strip()
    })
    # Do not change existing assignments
    # when there are no keywords.
    if not keywords:
        return {
            "assigned": 0,
            "message": "No keywords defined."
        }
    # Build matching conditions for all keywords
    conditions = []
    for keyword in keywords:
        # Treat % and _ as literal characters
        escaped_keyword = (
            keyword
            .replace("!", "!!")
            .replace("%", "!%")
            .replace("_", "!_")
        )
        conditions.append(
            Transaction.description.ilike(
                f"%{escaped_keyword}%",
                escape="!"
            )
        )
    try:
        # Clear existing assignments for this category
        (
            db.query(Transaction)
            .filter(
                Transaction.category == category.name
            )
            .update(
                {"category": None},
                synchronize_session=False
            )
        )
        # Find transactions matching ANY keyword
        transactions = (
            db.query(Transaction)
            .filter(or_(*conditions))
            .all()
        )
        assigned = 0
        # Assign each matching transaction once
        for transaction in transactions:
            transaction.category = category.name
            assigned += 1
        # Save all changes together
        db.commit()
        return {"assigned": assigned}
    except Exception:
        db.rollback()
        raise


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
        db: Session = Depends(get_db),
        _admin = Depends(require_admin)
):
    # Delete keywords and category records atomically, leaving transactions intact.
    try:
        category_names = [name for (name,) in db.query(Category.name).all()]
        keywords_deleted = db.query(CategoryKeyword).delete(synchronize_session=False)
        if category_names:
            db.query(Transaction).filter(Transaction.category.in_(category_names)).update(
                {Transaction.category: None}, synchronize_session=False
            )
        categories_deleted = db.query(Category).delete(synchronize_session=False)
        db.commit()
        return {"success": True, "deleted_records": categories_deleted,
                "deleted_keywords": keywords_deleted}
    except Exception:
        db.rollback()
        raise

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