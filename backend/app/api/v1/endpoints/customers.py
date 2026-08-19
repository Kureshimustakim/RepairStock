from typing import List
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from app.api import deps
from app.db.session import db_manager
from app.models.customer import Customer, CustomerCreate
from app.models.user import User

router = APIRouter()

@router.post("/", response_model=Customer)
async def create_customer(
    customer_input: CustomerCreate, current_user: User = Depends(deps.get_current_user)
):
    existing = await db_manager.db.customers.find_one({"phone": customer_input.phone}, {"_id": 0, "name": 1})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A customer with this phone number already exists ({existing.get('name')})",
        )
    customer_data = customer_input.model_dump()
    if not customer_data.get("id"):
        customer_data.pop("id", None)
    customer_obj = Customer(**customer_data)
    doc = customer_obj.model_dump()
    await db_manager.db.customers.insert_one(doc)
    return customer_obj

@router.get("/", response_model=List[Customer])
async def get_customers(current_user: User = Depends(deps.get_current_user)):
    customers = await db_manager.db.customers.find({}, {"_id": 0}).to_list(1000)
    return customers

@router.get("/{customer_id}", response_model=Customer)
async def get_customer(
    customer_id: str, current_user: User = Depends(deps.get_current_user)
):
    customer = await db_manager.db.customers.find_one({"id": customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return Customer(**customer)

@router.put("/{customer_id}", response_model=Customer)
async def update_customer(
    customer_id: str,
    customer_input: CustomerCreate,
    current_user: User = Depends(deps.get_current_user),
):
    existing = await db_manager.db.customers.find_one({"id": customer_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Customer not found")

    duplicate = await db_manager.db.customers.find_one(
        {"phone": customer_input.phone, "id": {"$ne": customer_id}}, {"_id": 0, "name": 1}
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A customer with this phone number already exists ({duplicate.get('name')})",
        )

    doc = customer_input.model_dump()
    doc.pop("id", None)
    doc["total_purchases"] = existing["total_purchases"]
    doc["outstanding_balance"] = existing["outstanding_balance"]
    doc["updated_at"] = datetime.now(timezone.utc).isoformat()

    await db_manager.db.customers.update_one({"id": customer_id}, {"$set": doc})
    updated = await db_manager.db.customers.find_one({"id": customer_id}, {"_id": 0})
    return Customer(**updated)

@router.delete("/{customer_id}")
async def delete_customer(
    customer_id: str, current_user: User = Depends(deps.get_admin_user)
):
    result = await db_manager.db.customers.delete_one({"id": customer_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Customer not found")
    return {"message": "Customer deleted successfully"}

import uuid
from datetime import datetime, timezone
from pydantic import BaseModel
from typing import Optional
from app.core import security


class PortalAccessRequest(BaseModel):
    username: str
    password: str
    email: Optional[str] = None


@router.post("/{customer_id}/portal-access")
async def give_portal_access(
    customer_id: str,
    access_input: PortalAccessRequest,
    current_user: User = Depends(deps.get_admin_user),
):
    """Give a retailer customer access to the Retailer Portal by creating a user account."""
    if db_manager.db is None:
        raise HTTPException(status_code=503, detail="Database connection not available")

    customer = await db_manager.db.customers.find_one({"id": customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    # Check if user already exists with this phone
    existing_user = await db_manager.db.users.find_one(
        {"phone": customer.get("phone")}, {"_id": 0, "id": 1, "username": 1}
    )
    if existing_user:
        raise HTTPException(
            status_code=400,
            detail=f"Portal access already exists (username: {existing_user.get('username')})"
        )

    # Validate username
    if not security.is_valid_username(access_input.username):
        raise HTTPException(status_code=400, detail="Invalid username format")

    # Check username not taken
    existing_username = await db_manager.db.users.find_one(
        {"username": access_input.username}, {"_id": 0}
    )
    if existing_username:
        raise HTTPException(status_code=400, detail="Username already taken")

    # Validate password
    is_valid, error_msg = security.validate_password_strength(access_input.password)
    if not is_valid:
        raise HTTPException(status_code=400, detail=error_msg)

    # Create retailer user account
    from app.models.user import UserPermissions
    hashed_password = security.get_password_hash(access_input.password)
    user_id = str(uuid.uuid4())

    user_doc = {
        "id": user_id,
        "username": access_input.username,
        "email": access_input.email or customer.get("email", f"{access_input.username}@retailer.local"),
        "full_name": customer.get("name"),
        "phone": customer.get("phone"),
        "role": "retailer",
        "permissions": UserPermissions(
            products=True, customers=False, suppliers=False,
            sales=False, purchases=False, payments=False,
            reports=False, users=False,
        ).model_dump(),
        "hashed_password": hashed_password,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "failed_login_attempts": 0,
        "lockout_until": None,
        "loyalty_points": 0,
    }
    await db_manager.db.users.insert_one(user_doc)

    # Update customer type to retailer and mark portal access
    await db_manager.db.customers.update_one(
        {"id": customer_id},
        {"$set": {"customer_type": "retailer", "portal_user_id": user_id}}
    )

    return {
        "message": f"Portal access created for {customer.get('name')}",
        "username": access_input.username,
        "customer_id": customer_id,
        "user_id": user_id,
    }


@router.get("/{customer_id}/portal-status")
async def check_portal_status(
    customer_id: str,
    current_user: User = Depends(deps.get_current_user),
):
    """Check if a customer has retailer portal access."""
    customer = await db_manager.db.customers.find_one({"id": customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    # Check by phone number
    user = await db_manager.db.users.find_one(
        {"phone": customer.get("phone"), "role": "retailer"},
        {"_id": 0, "id": 1, "username": 1}
    )

    return {
        "has_access": user is not None,
        "username": user.get("username") if user else None,
        "customer_type": customer.get("customer_type", "walk_in"),
    }


@router.post("/sync-retailers")
async def sync_retailers_to_customers(
    current_user: User = Depends(deps.get_admin_user),
):
    """Sync all existing retailer users to the customers collection. Admin only."""
    if db_manager.db is None:
        raise HTTPException(status_code=503, detail="Database connection not available")

    retailer_users = await db_manager.db.users.find(
        {"role": "retailer"}, {"_id": 0}
    ).to_list(1000)

    created = 0
    linked = 0
    skipped = 0

    for user in retailer_users:
        phone = user.get("phone")
        if not phone:
            skipped += 1
            continue

        existing = await db_manager.db.customers.find_one({"phone": phone}, {"_id": 0, "id": 1})
        if existing:
            # Link existing customer
            await db_manager.db.customers.update_one(
                {"id": existing["id"]},
                {"$set": {"customer_type": "retailer", "portal_user_id": user["id"]}}
            )
            linked += 1
        else:
            # Create new customer record
            from app.models.customer import Customer
            customer_obj = Customer(
                name=user.get("full_name", user.get("username")),
                phone=phone,
                email=user.get("email"),
                customer_type="retailer",
                portal_user_id=user["id"],
            )
            await db_manager.db.customers.insert_one(customer_obj.model_dump())
            created += 1

    return {
        "message": f"Sync complete: {created} created, {linked} linked, {skipped} skipped (no phone)",
        "created": created,
        "linked": linked,
        "skipped": skipped,
    }
