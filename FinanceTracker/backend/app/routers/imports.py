from fastapi import APIRouter
from fastapi import Depends
from sqlalchemy.orm import Session
from database import get_db
from app.services.import_service import (
    import_fidelity_file,
    import_categories
)
from datetime import date

router = APIRouter(
    prefix="/imports",
    tags=["Imports"]
)


@router.post("/fidelity")
def import_fidelity(
        import_start_date: date,
        db: Session = Depends(get_db)
):

    result = import_fidelity_file(
        db,
        r"\\192.168.2.20\Documents\Fidelity.xlsx",
        import_start_date
    )
    return result

@router.post("/categories")
def load_categories(
        db: Session = Depends(get_db)
):

    return import_categories(
        db,
        r"\\192.168.2.20\Documents\Fidelity.xlsx"
    )
