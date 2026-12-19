"""Serve the configured default Net Worth workbook to the local frontend.

Install as backend/app/routers/networth_default_workbook.py.
The API reads one fixed UNC path; it never accepts arbitrary file paths.
Only loopback clients can request it. Keep your backend bound to localhost.
"""
from pathlib import Path
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse

router = APIRouter(prefix="/networth-imports", tags=["Net Worth Imports"])
DEFAULT_WORKBOOK = Path(r"\\192.168.2.20\Documents\Fidelity.xlsx")


@router.post("/default-workbook")
def get_default_workbook(request: Request):
    client = request.client.host if request.client else ""
    if client not in ("127.0.0.1", "::1"):
        raise HTTPException(403, "Default workbook access is restricted to the local computer")
    if not DEFAULT_WORKBOOK.is_file():
        raise HTTPException(404, "Default Fidelity.xlsx is unavailable; choose a file manually")
    try:
        size = DEFAULT_WORKBOOK.stat().st_size
    except OSError:
        raise HTTPException(503, "Unable to access default workbook")
    if size <= 0 or size > 25 * 1024 * 1024:
        raise HTTPException(400, "Default workbook must be between 1 byte and 25 MB")
    return FileResponse(
        str(DEFAULT_WORKBOOK),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename="Fidelity.xlsx",
        headers={"Cache-Control": "no-store"},
    )
