from fastapi import APIRouter
from fastapi import Depends
from sqlalchemy.orm import Session
from database import get_db
from app.services.import_service import (
    import_fidelity_file,
)
from datetime import date
from pydantic import BaseModel, Field
from fastapi import HTTPException
import os

router = APIRouter(
    prefix="/imports",
    tags=["Imports"]
)

class FidelityImportRequest(BaseModel):
    import_start_date: date
    accounts: list[str] = Field(
        min_length=1
    )

@router.post("/fidelity")
def import_fidelity(
        request: FidelityImportRequest,
        db: Session = Depends(get_db)
):
    valid_accounts = {
        "ChaseCheck",
        "ChaseSavings",
        "ChaseCredit",
        "ChaseSapphire",
        "ChaseCot",
        "HSA"
    }
    invalid_accounts = (
        set(request.accounts) - valid_accounts
    )
    if invalid_accounts:
        raise HTTPException(
            status_code=400,
            detail="Invalid account selection."
        )
    result = import_fidelity_file(
        db,
        os.getenv(
        "FINANCE_WORKBOOK_PATH",
        r"\\192.168.2.20\Documents\Fidelity.xlsx"
        ),
        request.import_start_date,
        selected_sheets=set(request.accounts)
    )
    return result



