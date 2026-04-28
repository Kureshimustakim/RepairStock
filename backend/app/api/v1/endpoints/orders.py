from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from app.api import deps
from app.db.session import db_manager
from app.models.orders import RetailerOrder, RetailerOrderCreate, OrderItem, RMA, RMACreate
from app.models.retailer_payment import RetailerPayment, RetailerPaymentCreate
from app.models.user import User
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

async def generate_order_id() -> str:
    """Generate human-readable order ID (e.g., ORD-2025-001)"""
    year = datetime.now(timezone.utc).year
    if db_manager.db is not None:
        count = await db_manager.db.retailer_orders.count_documents({
            "order_id": {"$regex": f"^ORD-{year}-"}
        })
    else:
        count = 0
    return f"ORD-{year}-{count + 1:03d}"

async def generate_rma_id() -> str:
    """Generate human-readable RMA ID (e.g., RMA-2025-001)"""
    year = datetime.now(timezone.utc).year
    if db_manager.db is not None:
        count = await db_manager.db.rmas.count_documents({
            "rma_id": {"$regex": f"^RMA-{year}-"}
        })
    else:
        count = 0
    return f"RMA-{year}-{count + 1:03d}"

# --- Orders ---

@router.post("/", response_model=RetailerOrder)
async def create_retailer_order(
    order_input: RetailerOrderCreate,
    current_user: User = Depends(deps.get_retailer_user)
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    
    if not order_input.items:
        raise HTTPException(status_code=400, detail="Order must contain at least one item")
    
    # Calculate totals using wholesale prices
    subtotal = 0.0
    order_items = []
    
    for item in order_input.items:
        product = await db_manager.db.products.find_one({"id": item.product_id}, {"_id": 0})
        if not product:
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")
        
        # Check stock
        if product.get("current_stock", 0) < item.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient stock for {product.get('name')}. Available: {product.get('current_stock', 0)}"
            )
        
        # Use wholesale price if available, otherwise retail price
        unit_price = product.get("wholesale_price") or product.get("retail_price", 0)
        
        total = unit_price * item.quantity
        subtotal += total
        
        order_items.append(OrderItem(
            product_id=item.product_id,
            product_name=product.get("name"),
            quantity=item.quantity,
            unit_price=unit_price,
            total=total
        ))
    
    total = subtotal - order_input.discount
    order_id = await generate_order_id()
    
    order_dict = {
        "order_id": order_id,
        "retailer_id": current_user.id,
        "retailer_name": current_user.full_name,
        "items": [item.model_dump() for item in order_items],
        "subtotal": subtotal,
        "discount": order_input.discount,
        "total": total,
        "status": "Pending",
        "payment_status": "Unpaid",
        "paid_amount": 0.0,
        "due_amount": total,
        "notes": order_input.notes,
        "created_by": current_user.username,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    
    order_obj = RetailerOrder(**order_dict)
    doc = order_obj.model_dump()
    await db_manager.db.retailer_orders.insert_one(doc)
    
    logger.info(f"Retailer order created: {order_id} by {current_user.username}")
    return order_obj

def _sale_to_order_like(sale: dict, retailer_id: str, retailer_name: str) -> dict:
    """Convert a POS sale record into a RetailerOrder-compatible dict."""
    due = sale.get("due_amount", 0.0)
    paid = sale.get("paid_amount", 0.0)
    payment_status = "Paid" if due == 0 else ("Partial" if paid > 0 else "Unpaid")
    return {
        "id": sale["id"],
        "order_id": f"POS-{sale['id'][:8].upper()}",
        "retailer_id": retailer_id,
        "retailer_name": retailer_name,
        "items": [
            {
                "product_id": it["product_id"],
                "product_name": it["product_name"],
                "quantity": it["quantity"],
                "unit_price": it.get("price", 0.0),
                "total": it["total"],
            }
            for it in sale.get("items", [])
        ],
        "subtotal": sale.get("subtotal", 0.0),
        "discount": sale.get("discount", 0.0),
        "total": sale.get("total", 0.0),
        "status": "Delivered",
        "payment_status": payment_status,
        "paid_amount": paid,
        "due_amount": due,
        "notes": f"In-store sale ({sale.get('payment_method', 'cash')})",
        "created_by": sale.get("created_by", ""),
        "created_at": sale["created_at"],
        "updated_at": sale["created_at"],
    }


async def _get_linked_customer(current_user: User):
    """Find a customer record linked to the retailer user by phone number."""
    if not current_user.phone:
        return None
    return await db_manager.db.customers.find_one(
        {"phone": current_user.phone}, {"_id": 0}
    )


@router.get("/", response_model=List[RetailerOrder])
async def get_retailer_orders(
    current_user: User = Depends(deps.get_retailer_user)
):
    """Get orders for the current retailer, including POS sales made in-store."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    orders = await db_manager.db.retailer_orders.find(
        {"retailer_id": current_user.id},
        {"_id": 0}
    ).to_list(1000)

    # Also pull POS sales for the matching customer (linked by phone)
    customer = await _get_linked_customer(current_user)
    if customer:
        pos_sales = await db_manager.db.sales.find(
            {"customer_id": customer["id"]}, {"_id": 0}
        ).to_list(1000)
        for sale in pos_sales:
            orders.append(_sale_to_order_like(sale, current_user.id, current_user.full_name))

    orders.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    return [RetailerOrder(**o) for o in orders]


@router.get("/all", response_model=List[RetailerOrder])
async def get_all_retailer_orders(
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    """Get orders for all retailers (staff/admin)"""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    orders = await db_manager.db.retailer_orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return orders

@router.get("/{order_id}", response_model=RetailerOrder)
async def get_retailer_order(
    order_id: str,
    current_user: User = Depends(deps.get_retailer_user)
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    
    order = await db_manager.db.retailer_orders.find_one(
        {"order_id": order_id, "retailer_id": current_user.id},
        {"_id": 0}
    )
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    return RetailerOrder(**order)

@router.get("/credit/balance")
async def get_retailer_credit_balance(
    current_user: User = Depends(deps.get_retailer_user)
):
    """Get total outstanding balance (credit/khata) for retailer"""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    orders = await db_manager.db.retailer_orders.find(
        {"retailer_id": current_user.id},
        {"_id": 0, "due_amount": 1, "payment_status": 1}
    ).to_list(1000)

    total_outstanding = sum(
        order.get("due_amount", 0) for order in orders
        if order.get("payment_status") != "Paid"
    )
    order_count = len(orders)

    # Also include POS sales outstanding for linked customer (matched by phone)
    customer = await _get_linked_customer(current_user)
    if customer:
        pos_sales = await db_manager.db.sales.find(
            {"customer_id": customer["id"]},
            {"_id": 0, "due_amount": 1, "paid_amount": 1}
        ).to_list(1000)
        total_outstanding += sum(s.get("due_amount", 0) for s in pos_sales)
        order_count += len(pos_sales)

    return {
        "retailer_id": current_user.id,
        "retailer_name": current_user.full_name,
        "total_outstanding": total_outstanding,
        "order_count": order_count
    }

@router.put("/{order_id}/status")
async def update_order_status(
    order_id: str,
    status: str,
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    """Staff/admin endpoint to approve/reject/update order status"""
    if db_manager.db is None:
        raise HTTPException(
            status_code=503,
            detail="Database connection not available",
        )

    valid_statuses = ["Pending", "Approved", "Rejected", "Shipped", "Delivered", "Cancelled"]
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {', '.join(valid_statuses)}")

    order = await db_manager.db.retailer_orders.find_one({"order_id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    # If approved, validate and update stock with rollback on failure
    if status == "Approved" and order.get("status") == "Pending":
        items = order.get("items", [])
        # Check stock availability first
        for item in items:
            product = await db_manager.db.products.find_one(
                {"id": item["product_id"]}, {"_id": 0}
            )
            if not product:
                raise HTTPException(status_code=404, detail=f"Product {item['product_id']} not found")
            if product.get("current_stock", 0) < item["quantity"]:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient stock for {product.get('name')} (needed {item['quantity']}, available {product.get('current_stock', 0)})",
                )

        updated_products = []
        try:
            for item in items:
                result = await db_manager.db.products.update_one(
                    {"id": item["product_id"], "current_stock": {"$gte": item["quantity"]}},
                    {"$inc": {"current_stock": -item["quantity"]}}
                )
                if result.modified_count == 0:
                    raise HTTPException(
                        status_code=409,
                        detail=f"Stock changed while processing. Please retry approval for {item['product_id']}.",
                    )
                updated_products.append(item)

            # Audit record of stock movements
            audit_record = {
                "event": "order_approved",
                "order_id": order_id,
                "retailer_id": order.get("retailer_id"),
                "items": [
                    {
                        "product_id": it["product_id"],
                        "quantity": it["quantity"],
                        "type": "outbound",
                    }
                    for it in items
                ],
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            await db_manager.db.inventory_audit.insert_one(audit_record)
        except HTTPException:
            # rollback the successful updates
            for item in updated_products:
                await db_manager.db.products.update_one(
                    {"id": item["product_id"]},
                    {"$inc": {"current_stock": item["quantity"]}}
                )
            raise
        except Exception as e:
            for item in updated_products:
                await db_manager.db.products.update_one(
                    {"id": item["product_id"]},
                    {"$inc": {"current_stock": item["quantity"]}}
                )
            raise HTTPException(status_code=500, detail="Could not update stock for approval") from e

    # Set timestamps for shipped/delivered
    updates = {"status": status, "updated_at": datetime.now(timezone.utc).isoformat()}
    if status == "Shipped":
        updates["shipped_at"] = datetime.now(timezone.utc).isoformat()
    if status == "Delivered":
        updates["delivered_at"] = datetime.now(timezone.utc).isoformat()

    await db_manager.db.retailer_orders.update_one(
        {"order_id": order_id},
        {"$set": updates}
    )

    updated_order = await db_manager.db.retailer_orders.find_one({"order_id": order_id}, {"_id": 0})
    return RetailerOrder(**updated_order)


@router.put("/{order_id}/delivered")
async def confirm_delivery(
    order_id: str,
    current_user: User = Depends(deps.get_staff_or_admin_user)
):
    """Mark an order as delivered and set delivered timestamp."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    order = await db_manager.db.retailer_orders.find_one({"order_id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if order.get("status") != "Shipped":
        raise HTTPException(status_code=400, detail="Order must be shipped before delivery can be confirmed")

    await db_manager.db.retailer_orders.update_one(
        {"order_id": order_id},
        {
            "$set": {
                "status": "Delivered",
                "delivered_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        }
    )

    await db_manager.db.inventory_audit.insert_one(
        {
            "event": "order_delivered",
            "order_id": order_id,
            "retailer_id": order.get("retailer_id"),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )

    updated_order = await db_manager.db.retailer_orders.find_one({"order_id": order_id}, {"_id": 0})
    return RetailerOrder(**updated_order)


# --- Retailer payments & ledger ---

@router.post("/payments", response_model=RetailerPayment)
async def create_retailer_payment(
    payment_input: RetailerPaymentCreate,
    current_user: User = Depends(deps.get_retailer_user),
):
    """Record a payment made by a retailer against outstanding orders.  

    The amount is applied FIFO to the oldest unpaid orders; order
    documents are updated with paid_amount, due_amount and payment_status
    accordingly. A separate payment record is kept for transaction history.
    """
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    # apply payment to oldest unpaid orders
    remaining = payment_input.amount
    if remaining <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be positive")

    unpaid_orders = await db_manager.db.retailer_orders.find(
        {"retailer_id": current_user.id, "due_amount": {"$gt": 0}},
        {"_id": 0}
    ).sort("created_at", 1).to_list(1000)

    for order in unpaid_orders:
        if remaining <= 0:
            break
        take = min(remaining, order.get("due_amount", 0))
        new_paid = order.get("paid_amount", 0) + take
        new_due = order.get("due_amount", 0) - take
        new_status = "Paid" if new_due == 0 else "Partial"
        await db_manager.db.retailer_orders.update_one(
            {"order_id": order["order_id"]},
            {"$set": {"paid_amount": new_paid, "due_amount": new_due, "payment_status": new_status}}
        )
        remaining -= take

    # create payment record
    payment_dict = payment_input.model_dump()
    payment_dict["retailer_id"] = current_user.id
    payment_dict["retailer_name"] = current_user.full_name
    payment_dict["created_by"] = current_user.username
    payment_obj = RetailerPayment(**payment_dict)
    await db_manager.db.retailer_payments.insert_one(payment_obj.model_dump())

    return payment_obj


@router.get("/payments", response_model=List[RetailerPayment])
async def get_retailer_payments(
    current_user: User = Depends(deps.get_retailer_user),
):
    """Return all payment transactions recorded for the current retailer."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    payments = await db_manager.db.retailer_payments.find(
        {"retailer_id": current_user.id}, {"_id": 0}
    ).sort("created_at", -1).to_list(1000)
    return payments


@router.get("/ledger")
async def get_retailer_ledger(
    current_user: User = Depends(deps.get_retailer_user),
):
    """Combined history of orders and payments for the retailer."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    orders = await db_manager.db.retailer_orders.find(
        {"retailer_id": current_user.id}, {"_id": 0}
    ).to_list(1000)
    payments = await db_manager.db.retailer_payments.find(
        {"retailer_id": current_user.id}, {"_id": 0}
    ).to_list(1000)

    # Also include POS sales for linked customer (matched by phone)
    customer = await _get_linked_customer(current_user)
    if customer:
        pos_sales = await db_manager.db.sales.find(
            {"customer_id": customer["id"]}, {"_id": 0}
        ).to_list(1000)
        for sale in pos_sales:
            order_like = _sale_to_order_like(sale, current_user.id, current_user.full_name)
            order_like["entry_type"] = "order"
            orders.append(order_like)

    for o in orders:
        if "entry_type" not in o:
            o["entry_type"] = "order"
    for p in payments:
        p["entry_type"] = "payment"

    combined = orders + payments
    combined.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    return combined

# --- RMAs ---

@router.post("/rmas", response_model=RMA)
async def create_rma(
    rma_input: RMACreate,
    current_user: User = Depends(deps.get_retailer_user)
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    
    # Verify product exists
    product = await db_manager.db.products.find_one({"id": rma_input.product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    rma_id = await generate_rma_id()
    rma_dict = rma_input.model_dump()
    rma_dict["rma_id"] = rma_id
    rma_dict["retailer_id"] = current_user.id
    rma_dict["retailer_name"] = current_user.full_name
    rma_dict["product_name"] = product.get("name")
    rma_dict["status"] = "Pending"
    rma_dict["created_by"] = current_user.username
    rma_dict["created_at"] = datetime.now(timezone.utc).isoformat()
    rma_dict["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    rma_obj = RMA(**rma_dict)
    doc = rma_obj.model_dump()
    await db_manager.db.rmas.insert_one(doc)
    
    logger.info(f"RMA created: {rma_id} by {current_user.username}")
    return rma_obj

@router.get("/rmas", response_model=List[RMA])
async def get_rmas(
    current_user: User = Depends(deps.get_current_user)
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    
    query = {}
    # Retailers can only see their own RMAs
    if current_user.role == "retailer":
        query["retailer_id"] = current_user.id
    
    rmas = await db_manager.db.rmas.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return rmas

@router.put("/rmas/{rma_id}/status")
async def update_rma_status(
    rma_id: str,
    status: str,
    return_to_supplier: bool = False,
    supplier_id: Optional[str] = None,
    refund_amount: Optional[float] = None,
    current_user: User = Depends(deps.get_admin_user)
):
    """Admin endpoint to process RMA"""
    if db_manager.db is None:
        raise HTTPException(
            status_code=503,
            detail="Database connection not available",
        )

    valid_statuses = ["Pending", "Approved", "Returned to Supplier", "Rejected", "Refunded"]
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {', '.join(valid_statuses)}")

    rma = await db_manager.db.rmas.find_one({"rma_id": rma_id}, {"_id": 0})
    if not rma:
        raise HTTPException(status_code=404, detail="RMA not found")

    update_dict = {
        "status": status,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }

    if return_to_supplier:
        update_dict["return_to_supplier"] = True
        if supplier_id:
            update_dict["supplier_id"] = supplier_id

    if refund_amount is not None:
        update_dict["refund_amount"] = refund_amount

    # If approved, restore stock (only if quantity is > 0 to avoid silent no-op)
    if status == "Approved" and rma.get("status") == "Pending":
        qty = rma.get("quantity", 0)
        if qty > 0:
            await db_manager.db.products.update_one(
                {"id": rma.get("product_id")},
                {"$inc": {"current_stock": qty}}
            )
    
    await db_manager.db.rmas.update_one({"rma_id": rma_id}, {"$set": update_dict})
    
    updated_rma = await db_manager.db.rmas.find_one({"rma_id": rma_id}, {"_id": 0})
    return RMA(**updated_rma)
