from typing import Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from app.api import deps
from app.db.session import db_manager
from app.models.user import User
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

    return {
        "sales": sales,
        "summary": {
            "total_sales": total_sales,
            "total_paid": total_paid,
            "total_due": total_due,
            "count": len(sales),
        },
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

    return {"customer": customer, "sales": sales, "payments": payments}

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
    
    total_cogs = 0.0
    for sale in sales:
        for item in sale.get("items", []):
            product_id = item.get("product_id")
            if product_id:
                product = await db_manager.db.products.find_one({"id": product_id}, {"_id": 0, "cost_price": 1})
                if product:
                    cost_per_unit = product.get("cost_price", 0)
                    quantity = item.get("quantity", 0)
                    total_cogs += cost_per_unit * quantity
    
    retailer_orders = await db_manager.db.retailer_orders.find(query, {"_id": 0}).to_list(10000)
    retailer_revenue = sum(
        order.get("total", 0) for order in retailer_orders
        if order.get("status") in ["Approved", "Shipped", "Delivered"]
    )
    
    for order in retailer_orders:
        if order.get("status") in ["Approved", "Shipped", "Delivered"]:
            for item in order.get("items", []):
                product_id = item.get("product_id")
                if product_id:
                    product = await db_manager.db.products.find_one({"id": product_id}, {"_id": 0, "cost_price": 1})
                    if product:
                        cost_per_unit = product.get("cost_price", 0)
                        quantity = item.get("quantity", 0)
                        total_cogs += cost_per_unit * quantity
    
    total_revenue_with_orders = total_revenue + retailer_revenue
    profit = total_revenue_with_orders - total_cogs

    return {
        "total_revenue": total_revenue_with_orders,
        "retailer_revenue": retailer_revenue,
        "total_cogs": total_cogs,
        "total_cost": total_cogs,  # For backward compatibility
        "profit": profit,
        "profit_margin_percent": (profit / total_revenue_with_orders * 100) if total_revenue_with_orders > 0 else 0,
        "sales_count": len(sales),
        "retailer_orders_count": len([o for o in retailer_orders if o.get("status") in ["Approved", "Shipped", "Delivered"]]),
        "purchases_count": len(purchases),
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
