from typing import List
from fastapi import APIRouter, Depends, HTTPException
from app.api import deps
from app.db.session import db_manager
from app.models.user import User, UserPermissions, UserPermissionsUpdate
from app.services.audit_log import log_audit_event

router = APIRouter()


@router.get("/", response_model=List[User])
async def get_users(current_user: User = Depends(deps.get_admin_user)):
    users = await db_manager.db.users.find(
        {}, {"_id": 0, "hashed_password": 0}
    ).to_list(1000)
    for user in users:
        if user.get("permissions") and isinstance(user["permissions"], dict):
            user["permissions"] = UserPermissions(**user["permissions"])
        elif not user.get("permissions"):
            user["permissions"] = (
                UserPermissions()
                if user.get("role") == "staff"
                else UserPermissions(users=True)
            )
    return users


@router.put("/{user_id}/permissions", response_model=User)
async def update_user_permissions(
    user_id: str,
    permissions_update: UserPermissionsUpdate,
    current_user: User = Depends(deps.get_admin_user),
):
    target_user = await db_manager.db.users.find_one({"id": user_id}, {"_id": 0})
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    if target_user.get("role") == "admin":
        raise HTTPException(
            status_code=400, detail="Cannot modify admin user permissions"
        )

    permissions_dict = permissions_update.permissions.model_dump()
    result = await db_manager.db.users.update_one(
        {"id": user_id}, {"$set": {"permissions": permissions_dict}}
    )

    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")

    await log_audit_event(
        "permissions_changed", current_user.username,
        f"target={target_user.get('username')}",
    )

    updated_user = await db_manager.db.users.find_one(
        {"id": user_id}, {"_id": 0, "hashed_password": 0}
    )
    if updated_user.get("permissions"):
        updated_user["permissions"] = UserPermissions(**updated_user["permissions"])
    return User(**updated_user)


@router.delete("/{user_id}")
async def delete_user(user_id: str, current_user: User = Depends(deps.get_admin_user)):
    target_user = await db_manager.db.users.find_one({"id": user_id}, {"_id": 0})
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    if target_user.get("role") == "admin":
        raise HTTPException(status_code=400, detail="Cannot delete admin user")

    await db_manager.db.users.delete_one({"id": user_id})
    await log_audit_event(
        "user_deleted", current_user.username,
        f"target={target_user.get('username')}",
    )
    return {"message": "User deleted successfully"}
