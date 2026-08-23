from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from pydantic import BaseModel
from app.api import deps
from app.db.session import db_manager
from app.models.sales import Sale, SaleCreate, SaleItem
from app.models.payment import Payment
from app.models.user import User
from app.models.shop import ShopProfile
from app.services.sms import send_sale_thank_you_message
from app.services.receipt_pdf import build_receipt_pdf
import logging

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("", response_model=Sale)
@router.post("/", response_model=Sale)
async def create_sale(
    sale_input: SaleCreate, current_user: User = Depends(deps.get_staff_or_admin_user)
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    sale_dict = sale_input.model_dump()
    if not sale_dict.get("id"):
        sale_dict.pop("id", None)
    sale_dict["created_by"] = current_user.username
    sale_obj = Sale(**sale_dict)
    doc = sale_obj.model_dump()

    updated_stock = []
    customer_balance_applied = False
    try:
        # Update product stock with optimistic concurrency checks
        for item in sale_input.items:
            result = await db_manager.db.products.update_one(
                {"id": item.product_id, "current_stock": {"$gte": item.quantity}},
                {"$inc": {"current_stock": -item.quantity}},
            )
            if result.modified_count == 0:
                raise HTTPException(
                    status_code=409,
                    detail=f"Insufficient or changed stock for product {item.product_id}",
                )
            updated_stock.append(item)

        # Update customer balance
        if sale_input.customer_id:
            customer_result = await db_manager.db.customers.update_one(
                {"id": sale_input.customer_id},
                {
                    "$inc": {
                        "total_purchases": sale_input.total,
                        "outstanding_balance": sale_input.due_amount,
                    }
                },
            )
            if customer_result.matched_count == 0:
                raise HTTPException(status_code=404, detail="Customer not found")
            customer_balance_applied = True

        await db_manager.db.sales.insert_one(doc)
    except HTTPException:
        for item in updated_stock:
            await db_manager.db.products.update_one(
                {"id": item.product_id},
                {"$inc": {"current_stock": item.quantity}},
            )
        if sale_input.customer_id and customer_balance_applied:
            await db_manager.db.customers.update_one(
                {"id": sale_input.customer_id},
                {
                    "$inc": {
                        "total_purchases": -sale_input.total,
                        "outstanding_balance": -sale_input.due_amount,
                    }
                },
            )
        raise
    except Exception as e:
        for item in updated_stock:
            await db_manager.db.products.update_one(
                {"id": item.product_id},
                {"$inc": {"current_stock": item.quantity}},
            )
        if sale_input.customer_id and customer_balance_applied:
            await db_manager.db.customers.update_one(
                {"id": sale_input.customer_id},
                {
                    "$inc": {
                        "total_purchases": -sale_input.total,
                        "outstanding_balance": -sale_input.due_amount,
                    }
                },
            )
        raise HTTPException(status_code=500, detail="Failed to create sale") from e

    if sale_input.customer_id:
        try:
            customer = await db_manager.db.customers.find_one(
                {"id": sale_input.customer_id}, {"_id": 0, "phone": 1, "name": 1}
            )
            if customer and customer.get("phone"):
                send_sale_thank_you_message(
                    customer["phone"],
                    customer.get("name") or sale_input.customer_name,
                    sale_input.total,
                )
        except Exception:
            pass

    # Auto-create payment record if paid_amount > 0 (audit trail)
    if sale_input.paid_amount > 0:
        try:
            payment_dict = {
                "entity_type": "customer",
                "entity_id": sale_input.customer_id or sale_obj.id,
                "entity_name": sale_input.customer_name,
                "amount": sale_input.paid_amount,
                "payment_method": sale_input.payment_method,
                "notes": f"Payment at sale (Sale #{sale_obj.id[:8]})",
                "created_by": current_user.username,
            }
            payment_obj = Payment(**payment_dict)
            await db_manager.db.payments.insert_one(payment_obj.model_dump())
        except Exception:
            pass  # Non-critical — sale is already recorded

    return sale_obj


@router.get("", response_model=List[Sale])
@router.get("/", response_model=List[Sale])
async def get_sales(
    skip: int = 0,
    limit: int = 50,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    search: Optional[str] = None,
    current_user: User = Depends(deps.get_current_user),
):
    query = {}
    if start_date and end_date:
        query["created_at"] = {"$gte": start_date, "$lte": end_date}
    if search:
        query["customer_name"] = {"$regex": search, "$options": "i"}

    sales = (
        await db_manager.db.sales.find(query, {"_id": 0})
        .sort("created_at", -1)
        .skip(skip)
        .limit(limit)
        .to_list(limit)
    )
    return sales


@router.get("/{sale_id}", response_model=Sale)
async def get_sale(sale_id: str, current_user: User = Depends(deps.get_current_user)):
    sale = await db_manager.db.sales.find_one({"id": sale_id}, {"_id": 0})
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    return Sale(**sale)


class SalePaymentUpdate(BaseModel):
    payment_method: Optional[str] = None
    notes: Optional[str] = None


@router.put("/{sale_id}", response_model=Sale)
async def update_sale(
    sale_id: str,
    update: SalePaymentUpdate,
    current_user: User = Depends(deps.get_current_user),
):
    """Update sale metadata (payment method, notes). Use Payments page to record payments."""
    sale = await db_manager.db.sales.find_one({"id": sale_id}, {"_id": 0})
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")

    update_doc = {}
    if update.payment_method is not None:
        update_doc["payment_method"] = update.payment_method
    if update.notes is not None:
        update_doc["notes"] = update.notes

    if update_doc:
        update_doc["updated_at"] = datetime.now(timezone.utc).isoformat()
        await db_manager.db.sales.update_one({"id": sale_id}, {"$set": update_doc})

    updated = await db_manager.db.sales.find_one({"id": sale_id}, {"_id": 0})
    return Sale(**updated)


@router.get("/{sale_id}/receipt")
async def get_sale_receipt(
    sale_id: str,
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    """Generate receipt data for a sale, mirroring /repair-jobs/{id}/receipt."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    sale = await db_manager.db.sales.find_one({"id": sale_id}, {"_id": 0})
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")

    shop_doc = await db_manager.db.shop_profile.find_one({"_id": "singleton"}, {"_id": 0})
    shop = ShopProfile(**shop_doc) if shop_doc else ShopProfile()

    return {
        "shop_name": shop.shop_name,
        "shop_phone": shop.phone,
        "shop_address": shop.address,
        "shop_receipt_footer": shop.receipt_footer,
        "sale_id": sale.get("id"),
        "date": sale.get("created_at"),
        "customer_name": sale.get("customer_name"),
        "customer_type": sale.get("customer_type"),
        "items": sale.get("items", []),
        "subtotal": sale.get("subtotal", 0),
        "discount": sale.get("discount", 0),
        "total": sale.get("total", 0),
        "paid_amount": sale.get("paid_amount", 0),
        "due_amount": sale.get("due_amount", 0),
        "payment_method": sale.get("payment_method"),
    }


@router.get("/{sale_id}/receipt/pdf")
async def get_sale_receipt_pdf(
    sale_id: str,
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    """A proper PDF receipt (rather than a text share), matching the HTML preview's layout."""
    receipt = await get_sale_receipt(sale_id, current_user)
    try:
        items = [
            [it["product_name"], str(it["quantity"]), f"Rs {it['price']}", f"Rs {it['total']}"]
            for it in receipt.get("items", [])
        ]
        due = receipt.get("due_amount", 0)
        discount = receipt.get("discount", 0)
        subtotal_rows = [("Subtotal", f"Rs {receipt.get('subtotal', 0):.2f}")]
        if discount > 0:
            subtotal_rows.append(("Discount", f"- Rs {discount:.2f}"))
        pdf_bytes = build_receipt_pdf(
            shop_name=receipt["shop_name"],
            shop_address=receipt.get("shop_address"),
            shop_phone=receipt.get("shop_phone"),
            doc_id=receipt["sale_id"][:8],
            date_str=(receipt.get("date") or "")[:10],
            sections=[
                (None, [
                    ("Customer", receipt.get("customer_name") or "-"),
                    ("Payment", receipt.get("payment_method") or "-"),
                ]),
            ],
            items_header=["Item", "Qty", "Price", "Total"],
            items=items,
            subtotal_rows=subtotal_rows,
            total_label="Total",
            total_value=f"Rs {receipt['total']:.2f}",
            status_label="Paid" if due <= 0 else f"Due Rs {due:.2f}",
            status_ok=due <= 0,
            footer_text=receipt.get("shop_receipt_footer") or "Thank you for your business!",
        )
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"inline; filename=receipt_{sale_id[:8]}.pdf"},
        )
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        logger.error(f"Sale receipt PDF generation failed: {e}")
        raise HTTPException(status_code=500, detail="PDF generation failed")


@router.delete("/{sale_id}")
async def cancel_sale(
    sale_id: str,
    current_user: User = Depends(deps.get_admin_user),
):
    """Cancel/void a sale — restores stock and reverses customer balance. Admin only."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    sale = await db_manager.db.sales.find_one({"id": sale_id}, {"_id": 0})
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")

    # Restore stock for all items
    for item in sale.get("items", []):
        await db_manager.db.products.update_one(
            {"id": item["product_id"]},
            {"$inc": {"current_stock": item["quantity"]}},
        )

    # Reverse customer balance if linked
    if sale.get("customer_id"):
        await db_manager.db.customers.update_one(
            {"id": sale["customer_id"]},
            {
                "$inc": {
                    "total_purchases": -sale.get("total", 0),
                    "outstanding_balance": -sale.get("due_amount", 0),
                }
            },
        )

    # Delete related payment records for this sale
    await db_manager.db.payments.delete_many(
        {"notes": {"$regex": f"Sale #{sale_id[:8]}"}}
    )

    # Delete the sale
    await db_manager.db.sales.delete_one({"id": sale_id})

    return {"message": "Sale cancelled — stock restored and balance reversed"}
