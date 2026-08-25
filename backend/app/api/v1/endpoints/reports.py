from typing import Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from app.api import deps
from app.db.session import db_manager
from app.models.user import User
from app.models.shop import ShopProfile
from app.services.receipt_pdf import build_receipt_pdf
from io import BytesIO
import logging

try:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import inch
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
except ImportError:
    logging.warning("ReportLab not installed. PDF generation will fallback or fail.")

router = APIRouter()
logger = logging.getLogger(__name__)

@router.get("/sales")
async def sales_report(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: User = Depends(deps.require_permission("reports")),
):
    query = {}
    if start_date and end_date:
        query["created_at"] = {"$gte": start_date, "$lte": end_date}

    sales = await db_manager.db.sales.find(query, {"_id": 0}).sort("created_at", -1).to_list(10000)
    total_sales = sum(sale["total"] for sale in sales)
    total_paid = sum(sale["paid_amount"] for sale in sales)
    total_due = sum(sale["due_amount"] for sale in sales)

    # Repair revenue, kept as its own line rather than merged into total_sales
    # -- product sales and repair service revenue are different things.
    repair_query = {"status": "Delivered", "payment_status": "Paid"}
    if start_date and end_date:
        repair_query["completed_at"] = {"$gte": start_date, "$lte": end_date}
    paid_repairs = await db_manager.db.repair_jobs.find(
        repair_query, {"_id": 0, "actual_cost": 1, "cost_estimate": 1}
    ).to_list(10000)
    total_repair_revenue = sum(
        (r.get("actual_cost") or r.get("cost_estimate", 0)) for r in paid_repairs
    )

    return {
        "sales": sales,
        "summary": {
            "total_sales": total_sales,
            "total_paid": total_paid,
            "total_due": total_due,
            "count": len(sales),
            "total_repair_revenue": total_repair_revenue,
            "repair_count": len(paid_repairs),
        },
    }

@router.get("/analytics")
async def business_analytics(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: User = Depends(deps.require_permission("reports")),
):
    sales_match = {}
    if start_date and end_date:
        sales_match["created_at"] = {"$gte": start_date, "$lte": end_date}

    top_products = await db_manager.db.sales.aggregate([
        {"$match": sales_match},
        {"$unwind": "$items"},
        {"$group": {
            "_id": "$items.product_id",
            "product_name": {"$first": "$items.product_name"},
            "quantity_sold": {"$sum": "$items.quantity"},
            "revenue": {"$sum": "$items.total"},
        }},
        {"$sort": {"quantity_sold": -1}},
        {"$limit": 10},
        {"$project": {"_id": 0, "product_name": 1, "quantity_sold": 1, "revenue": 1}},
    ]).to_list(10)

    top_customers = await db_manager.db.sales.aggregate([
        {"$match": {**sales_match, "customer_id": {"$ne": None}}},
        {"$group": {
            "_id": "$customer_id",
            "customer_name": {"$first": "$customer_name"},
            "total_spent": {"$sum": "$total"},
            "order_count": {"$sum": 1},
        }},
        {"$sort": {"total_spent": -1}},
        {"$limit": 10},
        {"$project": {"_id": 0, "customer_name": 1, "total_spent": 1, "order_count": 1}},
    ]).to_list(10)

    repair_match = {}
    if start_date and end_date:
        repair_match["created_at"] = {"$gte": start_date, "$lte": end_date}

    top_repair_issues = await db_manager.db.repair_jobs.aggregate([
        {"$match": repair_match},
        {"$group": {"_id": "$problem", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 10},
        {"$project": {"_id": 0, "problem": "$_id", "count": 1}},
    ]).to_list(10)

    return {
        "top_products": top_products,
        "top_customers": top_customers,
        "top_repair_issues": top_repair_issues,
    }


@router.get("/customer/{customer_id}")
async def customer_statement(
    customer_id: str, current_user: User = Depends(deps.require_permission("reports"))
):
    customer = await db_manager.db.customers.find_one({"id": customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    sales = (
        await db_manager.db.sales.find({"customer_id": customer_id}, {"_id": 0})
        .sort("created_at", -1)
        .to_list(1000)
    )
    payments = (
        await db_manager.db.payments.find(
            {"entity_type": "customer", "entity_id": customer_id}, {"_id": 0}
        )
        .sort("created_at", -1)
        .to_list(1000)
    )
    repairs = (
        await db_manager.db.repair_jobs.find({"customer_id": customer_id}, {"_id": 0})
        .sort("created_at", -1)
        .to_list(1000)
    )

    return {"customer": customer, "sales": sales, "payments": payments, "repairs": repairs}

@router.get("/supplier/{supplier_id}")
async def supplier_statement(
    supplier_id: str, current_user: User = Depends(deps.require_permission("reports"))
):
    supplier = await db_manager.db.suppliers.find_one({"id": supplier_id}, {"_id": 0})
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    purchases = (
        await db_manager.db.purchases.find({"supplier_id": supplier_id}, {"_id": 0})
        .sort("created_at", -1)
        .to_list(1000)
    )
    payments = (
        await db_manager.db.payments.find(
            {"entity_type": "supplier", "entity_id": supplier_id}, {"_id": 0}
        )
        .sort("created_at", -1)
        .to_list(1000)
    )

    return {"supplier": supplier, "purchases": purchases, "payments": payments}


@router.get("/outstanding")
async def outstanding_report(
    current_user: User = Depends(deps.require_permission("reports")),
):
    """Get all parties with outstanding balance — who owes us and who we owe."""
    # Customers who owe us
    customers = await db_manager.db.customers.find(
        {"outstanding_balance": {"$gt": 0}},
        {"_id": 0, "id": 1, "name": 1, "phone": 1, "outstanding_balance": 1}
    ).sort("outstanding_balance", -1).to_list(1000)

    # Suppliers we owe
    suppliers = await db_manager.db.suppliers.find(
        {"outstanding_balance": {"$gt": 0}},
        {"_id": 0, "id": 1, "name": 1, "phone": 1, "outstanding_balance": 1}
    ).sort("outstanding_balance", -1).to_list(1000)

    total_receivable = sum(c.get("outstanding_balance", 0) for c in customers)
    total_payable = sum(s.get("outstanding_balance", 0) for s in suppliers)

    return {
        "receivable": {
            "total": total_receivable,
            "count": len(customers),
            "parties": customers,
        },
        "payable": {
            "total": total_payable,
            "count": len(suppliers),
            "parties": suppliers,
        },
        "net_position": total_receivable - total_payable,
    }


@router.get("/profit-loss")
async def profit_loss_report(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: User = Depends(deps.require_permission("reports")),
):
    query = {}
    if start_date and end_date:
        query["created_at"] = {"$gte": start_date, "$lte": end_date}

    sales = await db_manager.db.sales.find(query, {"_id": 0}).to_list(10000)
    purchases = await db_manager.db.purchases.find(query, {"_id": 0}).to_list(10000)

    # COGS (Cost of Goods Sold) Profit Calculation
    total_revenue = sum(sale["total"] for sale in sales)
    
    # Batch-fetch all product cost prices to avoid N+1 queries
    all_product_ids = set()
    for sale in sales:
        for item in sale.get("items", []):
            if item.get("product_id"):
                all_product_ids.add(item["product_id"])

    retailer_orders = await db_manager.db.retailer_orders.find(query, {"_id": 0}).to_list(10000)
    for order in retailer_orders:
        if order.get("status") in ["Approved", "Shipped", "Delivered"]:
            for item in order.get("items", []):
                if item.get("product_id"):
                    all_product_ids.add(item["product_id"])

    # Single query to fetch all needed products
    product_cost_map = {}
    if all_product_ids:
        products_cursor = db_manager.db.products.find(
            {"id": {"$in": list(all_product_ids)}},
            {"_id": 0, "id": 1, "cost_price": 1}
        )
        async for product in products_cursor:
            product_cost_map[product["id"]] = product.get("cost_price", 0)

    total_cogs = 0.0
    for sale in sales:
        for item in sale.get("items", []):
            product_id = item.get("product_id")
            if product_id and product_id in product_cost_map:
                cost_per_unit = product_cost_map[product_id]
                quantity = item.get("quantity", 0)
                total_cogs += cost_per_unit * quantity
    
    retailer_revenue = sum(
        order.get("total", 0) for order in retailer_orders
        if order.get("status") in ["Approved", "Shipped", "Delivered"]
    )

    for order in retailer_orders:
        if order.get("status") in ["Approved", "Shipped", "Delivered"]:
            for item in order.get("items", []):
                product_id = item.get("product_id")
                if product_id and product_id in product_cost_map:
                    cost_per_unit = product_cost_map[product_id]
                    quantity = item.get("quantity", 0)
                    total_cogs += cost_per_unit * quantity

    # Repair revenue -- a Delivered job's finalized cost counts as realized
    # revenue regardless of payment_status, same convention customer_ledger
    # uses (Delivered = firm, not just an estimate). COGS is the parts used.
    repair_query = {"status": "Delivered"}
    if start_date and end_date:
        repair_query["completed_at"] = {"$gte": start_date, "$lte": end_date}
    delivered_repairs = await db_manager.db.repair_jobs.find(
        repair_query, {"_id": 0, "actual_cost": 1, "cost_estimate": 1, "parts_used": 1}
    ).to_list(10000)

    repair_revenue = sum((r.get("actual_cost") or r.get("cost_estimate", 0)) for r in delivered_repairs)
    repair_cogs = 0.0
    for r in delivered_repairs:
        for part in r.get("parts_used") or []:
            repair_cogs += part.get("quantity", 0) * part.get("unit_price", 0)
    total_cogs += repair_cogs

    total_revenue_with_orders = total_revenue + retailer_revenue + repair_revenue
    profit = total_revenue_with_orders - total_cogs

    return {
        "total_revenue": total_revenue_with_orders,
        "retailer_revenue": retailer_revenue,
        "repair_revenue": repair_revenue,
        "repair_cogs": repair_cogs,
        "total_cogs": total_cogs,
        "total_cost": total_cogs,  # For backward compatibility
        "profit": profit,
        "profit_margin_percent": (profit / total_revenue_with_orders * 100) if total_revenue_with_orders > 0 else 0,
        "sales_count": len(sales),
        "retailer_orders_count": len([o for o in retailer_orders if o.get("status") in ["Approved", "Shipped", "Delivered"]]),
        "purchases_count": len(purchases),
        "repairs_count": len(delivered_repairs),
    }

@router.get("/profit-loss/pdf")
async def export_profit_loss_pdf(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: User = Depends(deps.require_permission("reports")),
):
    report = await profit_loss_report(start_date=start_date, end_date=end_date, current_user=current_user)
    try:
        buffer = BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4)
        elements = []
        styles = getSampleStyleSheet()

        title_style = ParagraphStyle(
            "CustomTitle",
            parent=styles["Heading1"],
            fontSize=18,
            textColor=colors.HexColor("#1e3a8a"),
            spaceAfter=30,
        )
        elements.append(Paragraph("Profit & Loss Report", title_style))
        elements.append(Spacer(1, 0.2 * inch))

        data = [["Metric", "Amount"]]
        data.append(["Total Revenue", f"₹{report['total_revenue']:.2f}"])
        data.append(["Total COGS", f"₹{report['total_cogs']:.2f}"])
        data.append(["Profit", f"₹{report['profit']:.2f}"])
        data.append(["Profit Margin (%)", f"{report['profit_margin_percent']:.2f}%"])

        table = Table(data, colWidths=[3 * inch, 3 * inch])
        table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e3a8a")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 10),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 12),
                ("GRID", (0, 0), (-1, -1), 1, colors.black),
            ])
        )

        elements.append(table)
        elements.append(Spacer(1, 0.3 * inch))

        doc.build(elements)
        buffer.seek(0)

        return Response(
            content=buffer.getvalue(),
            media_type="application/pdf",
            headers={"Content-Disposition": "attachment; filename=profit_loss_report.pdf"},
        )
    except NameError:
        raise HTTPException(status_code=500, detail="PDF generation libraries not installed")
    except Exception as e:
        logger.error(f"Profit/Loss PDF generation failed: {e}")
        raise HTTPException(status_code=500, detail="PDF generation failed")

@router.get("/sales-pdf")
@router.get("/sales/pdf")
async def export_sales_pdf(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: User = Depends(deps.require_permission("reports")),
):
    query = {}
    if start_date and end_date:
        query["created_at"] = {"$gte": start_date, "$lte": end_date}

    sales = await db_manager.db.sales.find(query, {"_id": 0}).sort("created_at", -1).to_list(10000)

    try:
        buffer = BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4)
        elements = []
        styles = getSampleStyleSheet()

        # Title
        title_style = ParagraphStyle(
            "CustomTitle",
            parent=styles["Heading1"],
            fontSize=18,
            textColor=colors.HexColor("#1e3a8a"),
            spaceAfter=30,
        )
        elements.append(Paragraph("Sales Report", title_style))
        elements.append(Spacer(1, 0.2 * inch))

        # Table data
        data = [["Date", "Customer", "Items", "Total", "Paid", "Due"]]
        for sale in sales:
            date_str = datetime.fromisoformat(sale["created_at"]).strftime("%Y-%m-%d")
            items_count = len(sale["items"])
            data.append(
                [
                    date_str,
                    sale["customer_name"][:20],
                    str(items_count),
                    f"₹{sale['total']:.2f}",
                    f"₹{sale['paid_amount']:.2f}",
                    f"₹{sale['due_amount']:.2f}",
                ]
            )

        # Create table
        table = Table(
            data,
            colWidths=[
                1.2 * inch,
                2 * inch,
                0.8 * inch,
                1.2 * inch,
                1.2 * inch,
                1.2 * inch,
            ],
        )
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e3a8a")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
                    ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, 0), 10),
                    ("BOTTOMPADDING", (0, 0), (-1, 0), 12),
                    ("BACKGROUND", (0, 1), (-1, -1), colors.beige),
                    ("GRID", (0, 0), (-1, -1), 1, colors.black),
                ]
            )
        )

        elements.append(table)
        elements.append(Spacer(1, 0.3 * inch))

        # Summary
        total_sales = sum(sale["total"] for sale in sales)
        elements.append(
            Paragraph(f"<b>Total Sales: ₹{total_sales:.2f}</b>", styles["Normal"])
        )

        doc.build(elements)
        buffer.seek(0)

        return Response(
            content=buffer.getvalue(),
            media_type="application/pdf",
            headers={"Content-Disposition": "attachment; filename=sales_report.pdf"},
        )
    except NameError:
        raise HTTPException(status_code=500, detail="PDF generation libraries not installed")
    except Exception as e:
        logger.error(f"PDF generation failed: {e}")
        raise HTTPException(status_code=500, detail="PDF generation failed")


async def _compute_customer_ledger(customer_id: str) -> dict:
    """OKCredit-style chronological ledger for a customer — shows each transaction with running balance."""
    customer = await db_manager.db.customers.find_one({"id": customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    # Get all sales for this customer
    sales = await db_manager.db.sales.find(
        {"customer_id": customer_id}, {"_id": 0}
    ).sort("created_at", 1).to_list(10000)

    # Get all payments for this customer -- including repair payments, which
    # now have a matching debit entry below (a completed repair's cost), so
    # they net out correctly instead of showing as a phantom credit.
    payments = await db_manager.db.payments.find(
        {"entity_type": "customer", "entity_id": customer_id}, {"_id": 0}
    ).sort("created_at", 1).to_list(10000)

    # Get retailer orders (linked by phone)
    retailer_orders = []
    if customer.get("phone"):
        retailer_user = await db_manager.db.users.find_one(
            {"phone": customer["phone"], "role": "retailer"}, {"_id": 0, "id": 1}
        )
        if retailer_user:
            retailer_orders = await db_manager.db.retailer_orders.find(
                {"retailer_id": retailer_user["id"], "status": {"$in": ["Approved", "Shipped", "Delivered"]}},
                {"_id": 0}
            ).sort("created_at", 1).to_list(10000)

            # Also get retailer payments
            retailer_payments = await db_manager.db.retailer_payments.find(
                {"retailer_id": retailer_user["id"]}, {"_id": 0}
            ).sort("created_at", 1).to_list(10000)
            for rp in retailer_payments:
                payments.append({
                    "created_at": rp.get("created_at"),
                    "amount": rp.get("amount", 0),
                    "payment_method": rp.get("payment_method", "cash"),
                    "id": rp.get("id"),
                })

    # Get repair jobs for this customer
    repairs = await db_manager.db.repair_jobs.find(
        {"customer_id": customer_id}, {"_id": 0, "job_id": 1, "created_at": 1, "device_model": 1, "status": 1, "actual_cost": 1, "cost_estimate": 1, "payment_status": 1}
    ).sort("created_at", 1).to_list(10000)

    # Build chronological ledger entries
    entries = []
    for sale in sales:
        entries.append({
            "date": sale.get("created_at"),
            "type": "sale",
            "description": f"Sale — {len(sale.get('items', []))} item(s)",
            "debit": sale.get("total", 0),
            "credit": 0,
            "ref_id": sale.get("id"),
        })

    for order in retailer_orders:
        entries.append({
            "date": order.get("created_at"),
            "type": "order",
            "description": f"Order {order.get('order_id')} — {len(order.get('items', []))} item(s)",
            "debit": order.get("total", 0),
            "credit": 0,
            "ref_id": order.get("order_id"),
        })

    for payment in payments:
        entries.append({
            "date": payment.get("created_at"),
            "type": "payment",
            "description": f"Payment received ({payment.get('payment_method', 'cash')})",
            "debit": 0,
            "credit": payment.get("amount", 0),
            "ref_id": payment.get("id"),
        })

    for repair in repairs:
        # Only a finalized (Delivered) repair's cost counts as a real debit --
        # an in-progress job's cost_estimate can still change, so it shouldn't
        # show as firm money owed yet.
        is_finalized = repair.get("status") == "Delivered"
        cost = (repair.get("actual_cost") or repair.get("cost_estimate", 0)) if is_finalized else 0
        entries.append({
            "date": repair.get("created_at"),
            "type": "repair",
            "description": f"Repair {repair.get('job_id')} — {repair.get('device_model')} ({repair.get('status')})",
            "debit": cost,
            "credit": 0,
            "ref_id": repair.get("job_id"),
        })

    # Sort by date
    entries.sort(key=lambda x: x.get("date", ""))

    # Calculate running balance
    running_balance = 0.0
    for entry in entries:
        running_balance += entry["debit"] - entry["credit"]
        entry["balance"] = running_balance

    return {
        "customer": customer,
        "entries": entries,
        "total_debit": sum(e["debit"] for e in entries),
        "total_credit": sum(e["credit"] for e in entries),
        "closing_balance": running_balance,
    }


@router.get("/ledger/customer/{customer_id}")
async def customer_ledger(
    customer_id: str, current_user: User = Depends(deps.require_permission("reports"))
):
    return await _compute_customer_ledger(customer_id)


@router.get("/ledger/customer/{customer_id}/pdf")
async def customer_ledger_pdf(
    customer_id: str, current_user: User = Depends(deps.require_permission("reports"))
):
    ledger = await _compute_customer_ledger(customer_id)
    try:
        shop_doc = await db_manager.db.shop_profile.find_one({"_id": "singleton"}, {"_id": 0})
        shop = ShopProfile(**shop_doc) if shop_doc else ShopProfile()
        pdf_bytes = _build_ledger_pdf(ledger["customer"], ledger, shop, they_owe_us=True, party_label="Customer")
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"inline; filename=ledger_{customer_id[:8]}.pdf"},
        )
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        logger.error(f"Customer ledger PDF generation failed: {e}")
        raise HTTPException(status_code=500, detail="PDF generation failed")


async def _compute_supplier_ledger(supplier_id: str) -> dict:
    """OKCredit-style chronological ledger for a supplier — shows each transaction with running balance."""
    supplier = await db_manager.db.suppliers.find_one({"id": supplier_id}, {"_id": 0})
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    # Get all purchases from this supplier
    purchases = await db_manager.db.purchases.find(
        {"supplier_id": supplier_id}, {"_id": 0}
    ).sort("created_at", 1).to_list(10000)

    # Get all payments to this supplier
    payments = await db_manager.db.payments.find(
        {"entity_type": "supplier", "entity_id": supplier_id}, {"_id": 0}
    ).sort("created_at", 1).to_list(10000)

    # Build chronological ledger entries
    entries = []
    for purchase in purchases:
        entries.append({
            "date": purchase.get("created_at"),
            "type": "purchase",
            "description": f"Purchase — {len(purchase.get('items', []))} item(s)",
            "debit": purchase.get("total", 0),  # We owe more
            "credit": 0,
            "ref_id": purchase.get("id"),
        })

    for payment in payments:
        entries.append({
            "date": payment.get("created_at"),
            "type": "payment",
            "description": f"Payment made ({payment.get('payment_method', 'cash')})",
            "debit": 0,
            "credit": payment.get("amount", 0),  # We paid
            "ref_id": payment.get("id"),
        })

    # Sort by date
    entries.sort(key=lambda x: x.get("date", ""))

    # Calculate running balance
    running_balance = 0.0
    for entry in entries:
        running_balance += entry["debit"] - entry["credit"]
        entry["balance"] = running_balance

    return {
        "supplier": supplier,
        "entries": entries,
        "total_debit": sum(e["debit"] for e in entries),
        "total_credit": sum(e["credit"] for e in entries),
        "closing_balance": running_balance,
    }


@router.get("/ledger/supplier/{supplier_id}")
async def supplier_ledger(
    supplier_id: str, current_user: User = Depends(deps.require_permission("reports"))
):
    return await _compute_supplier_ledger(supplier_id)


@router.get("/ledger/supplier/{supplier_id}/pdf")
async def supplier_ledger_pdf(
    supplier_id: str, current_user: User = Depends(deps.require_permission("reports"))
):
    ledger = await _compute_supplier_ledger(supplier_id)
    try:
        shop_doc = await db_manager.db.shop_profile.find_one({"_id": "singleton"}, {"_id": 0})
        shop = ShopProfile(**shop_doc) if shop_doc else ShopProfile()
        pdf_bytes = _build_ledger_pdf(ledger["supplier"], ledger, shop, they_owe_us=False, party_label="Supplier")
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"inline; filename=ledger_{supplier_id[:8]}.pdf"},
        )
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        logger.error(f"Supplier ledger PDF generation failed: {e}")
        raise HTTPException(status_code=500, detail="PDF generation failed")


def _build_ledger_pdf(party: dict, ledger: dict, shop: ShopProfile, *, they_owe_us: bool, party_label: str) -> bytes:
    """Shared by both ledger PDF endpoints -- renders via the same
    build_receipt_pdf used for Sale/Repair receipts, so a shared ledger
    looks like the same document family instead of a different report style.
    Shows the actual shop's identity in the header (not the party's), with
    the customer/supplier's own details in a labeled section below -- same
    shape as the Sale/Repair receipts, which show "Customer: ..." this way."""
    fmt = lambda v: f"Rs {(v or 0):.2f}"
    items = []
    for e in ledger["entries"]:
        items.append([
            (e.get("date") or "")[:10],
            e.get("description", ""),
            fmt(e["debit"]) if e.get("debit") else "-",
            fmt(e["credit"]) if e.get("credit") else "-",
            fmt(e.get("balance")),
        ])
    closing = ledger.get("closing_balance", 0)
    if closing == 0:
        status_label, status_ok = "Settled", True
    elif they_owe_us:
        status_label, status_ok = f"Due {fmt(abs(closing))} (they owe us)", False
    else:
        status_label, status_ok = f"Due {fmt(abs(closing))} (we owe them)", False

    return build_receipt_pdf(
        shop_name=shop.shop_name,
        shop_address=shop.address,
        shop_phone=shop.phone,
        doc_id="Ledger",
        date_str=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        sections=[
            (None, [
                (party_label, party.get("name") or "-"),
                ("Phone", party.get("phone") or "-"),
            ]),
        ],
        items_header=["Date", "Description", "You Gave", "You Got", "Balance"] if they_owe_us
        else ["Date", "Description", "You Owe", "You Paid", "Balance"],
        items=items or [["-", "No transactions yet", "-", "-", "-"]],
        subtotal_rows=[],
        total_label="Closing Balance",
        total_value=fmt(closing),
        status_label=status_label,
        status_ok=status_ok,
        footer_text=shop.receipt_footer or "Thank you for your business!",
    )
