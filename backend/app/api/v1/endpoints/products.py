from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from app.api import deps
from app.db.session import db_manager
from app.core import security
from app.models.product import Product, ProductCreate
from app.models.user import User
from datetime import datetime, timezone
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/", response_model=Product)
async def create_product(
    product_input: ProductCreate, current_user: User = Depends(deps.get_staff_or_admin_user)
):
    product_data = product_input.model_dump()
    if not product_data.get("id"):
        product_data.pop("id", None)
    product_obj = Product(**product_data)
    doc = product_obj.model_dump()
    await db_manager.db.products.insert_one(doc)
    return product_obj

@router.get("/", response_model=List[Product])
async def get_products(current_user: User = Depends(deps.get_current_user)):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    query = security.sanitize_mongodb_query({})
    products = await db_manager.db.products.find(query, {"_id": 0}).to_list(1000)
    return products

@router.get("/retailer", response_model=List[Product])
async def get_retailer_products(current_user: User = Depends(deps.get_retailer_user)):
    """Retailer-specific product catalog showing wholesale prices"""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    
    products = await db_manager.db.products.find({}, {"_id": 0}).to_list(1000)
    
    retailer_products = []
    for product in products:
        if product.get("wholesale_price") or product.get("retail_price"):
            retailer_products.append(product)
    
    return retailer_products

@router.get("/low-stock/alert", response_model=List[Product])
async def get_low_stock_products(current_user: User = Depends(deps.get_current_user)):
    products = await db_manager.db.products.find({}, {"_id": 0}).to_list(1000)
    low_stock = [p for p in products if p["current_stock"] <= p["min_stock_level"]]
    return low_stock

@router.get("/{product_id}", response_model=Product)
async def get_product(product_id: str, current_user: User = Depends(deps.get_current_user)):
    sanitized_id = security.sanitize_input(product_id, max_length=100)
    query = security.sanitize_mongodb_query({"id": sanitized_id})
    product = await db_manager.db.products.find_one(query, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return Product(**product)

@router.put("/{product_id}", response_model=Product)
async def update_product(
    product_id: str,
    product_input: ProductCreate,
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    doc = product_input.model_dump()
    doc.pop("id", None)
    doc["updated_at"] = datetime.now(timezone.utc).isoformat()
    result = await db_manager.db.products.update_one({"id": product_id}, {"$set": doc})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    updated = await db_manager.db.products.find_one({"id": product_id}, {"_id": 0})
    return Product(**updated)

@router.delete("/{product_id}")
async def delete_product(product_id: str, current_user: User = Depends(deps.get_admin_user)):
    result = await db_manager.db.products.delete_one({"id": product_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"message": "Product deleted successfully"}


from pydantic import BaseModel
from typing import Optional as OptionalType

class StockAdjustment(BaseModel):
    quantity: int  # positive = add, negative = remove
    reason: str  # Damaged, Lost, Correction, Opening Stock, Found, Other
    notes: OptionalType[str] = None


@router.post("/{product_id}/adjust-stock")
async def adjust_stock(
    product_id: str,
    adjustment: StockAdjustment,
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    """Adjust stock with audit trail. Positive = add, Negative = remove."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    product = await db_manager.db.products.find_one({"id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    new_stock = product.get("current_stock", 0) + adjustment.quantity
    if new_stock < 0:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot reduce stock below 0. Current: {product.get('current_stock', 0)}, Adjustment: {adjustment.quantity}"
        )

    await db_manager.db.products.update_one(
        {"id": product_id},
        {"$set": {"current_stock": new_stock, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )

    # Record in audit trail
    audit_record = {
        "event": "stock_adjustment",
        "product_id": product_id,
        "product_name": product.get("name"),
        "old_stock": product.get("current_stock", 0),
        "new_stock": new_stock,
        "quantity": adjustment.quantity,
        "reason": adjustment.reason,
        "notes": adjustment.notes,
        "created_by": current_user.username,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db_manager.db.inventory_audit.insert_one(audit_record)

    return {
        "message": f"Stock adjusted: {product.get('current_stock', 0)} → {new_stock}",
        "product_id": product_id,
        "old_stock": product.get("current_stock", 0),
        "new_stock": new_stock,
        "reason": adjustment.reason,
    }


@router.get("/{product_id}/stock-history")
async def get_stock_history(
    product_id: str,
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    """Get stock movement history for a product."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    history = await db_manager.db.inventory_audit.find(
        {"product_id": product_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)

    return history
