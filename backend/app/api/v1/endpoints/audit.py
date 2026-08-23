from typing import List
from fastapi import APIRouter, Depends
from app.api import deps
from app.db.session import db_manager
from app.models.user import User

router = APIRouter()


@router.get("/")
async def get_audit_log(current_user: User = Depends(deps.get_admin_user)):
    entries = (
        await db_manager.db.audit_log.find({}, {"_id": 0})
        .sort("created_at", -1)
        .to_list(200)
    )
    return entries
