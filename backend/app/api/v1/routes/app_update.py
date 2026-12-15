"""The newest phone app version, for the "Update available" message.
Open (no login), so the app can also check from the login screen."""
from fastapi import APIRouter

from app.services import app_update as service

router = APIRouter()


@router.get("/latest")
async def latest_app():
    return await service.latest()
