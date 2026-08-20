"""Shared receipt-style PDF renderer for Sale and Repair receipts.

Mirrors the visual layout of the in-app HTML receipt preview: centered shop
header, a doc-id badge, a few labeled meta lines, an items table, and a
right-aligned total/status block. Kept as one shared builder (rather than
duplicated in sales.py and repair.py) since the two receipts differ only in
their content, not their structure.
"""
import logging
from io import BytesIO

try:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import inch
    from reportlab.lib.enums import TA_CENTER, TA_RIGHT
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
    REPORTLAB_AVAILABLE = True
except ImportError:
    REPORTLAB_AVAILABLE = False

logger = logging.getLogger(__name__)


def build_receipt_pdf(
    *,
    shop_name,
    shop_address=None,
    shop_phone=None,
    doc_id,
    date_str,
    meta_lines,
    items_header,
    items,
    total_label,
    total_value,
    status_label,
    status_ok,
    footer_text="Thank you for your business!",
):
    """Renders a receipt PDF and returns its bytes.

    meta_lines: list of (label, value) tuples shown under the header.
    items_header / items: table header row and body rows (equal column counts).
    status_ok: True renders the status line green (e.g. Paid), False red (e.g. Due).
    """
    if not REPORTLAB_AVAILABLE:
        raise RuntimeError("PDF generation libraries not installed")

    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=0.6 * inch, bottomMargin=0.6 * inch)
    styles = getSampleStyleSheet()
    elements = []

    shop_style = ParagraphStyle("ShopName", parent=styles["Heading1"], fontSize=18, alignment=TA_CENTER, spaceAfter=4)
    tagline_style = ParagraphStyle("Tagline", parent=styles["Normal"], fontSize=9, alignment=TA_CENTER, textColor=colors.grey)
    elements.append(Paragraph(shop_name, shop_style))
    if shop_address:
        elements.append(Paragraph(shop_address, tagline_style))
    if shop_phone:
        elements.append(Paragraph(shop_phone, tagline_style))

    id_style = ParagraphStyle(
        "DocId", parent=styles["Normal"], fontSize=10, alignment=TA_CENTER,
        textColor=colors.HexColor("#1e3a8a"), fontName="Helvetica-Bold",
        spaceBefore=8, spaceAfter=12,
    )
    elements.append(Paragraph(doc_id, id_style))

    meta_style = ParagraphStyle("Meta", parent=styles["Normal"], fontSize=10, spaceAfter=2)
    elements.append(Paragraph(f"<b>Date:</b> {date_str}", meta_style))
    for label, value in meta_lines:
        elements.append(Paragraph(f"<b>{label}:</b> {value}", meta_style))
    elements.append(Spacer(1, 0.15 * inch))

    col_count = len(items_header)
    data = [items_header] + [list(row) for row in items]
    table = Table(data, colWidths=[6.2 * inch / col_count] * col_count)
    table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e3a8a")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("ALIGN", (1, 0), (-1, -1), "CENTER"),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("BOTTOMPADDING", (0, 0), (-1, 0), 8),
            ("TOPPADDING", (0, 0), (-1, 0), 8),
        ])
    )
    elements.append(table)
    elements.append(Spacer(1, 0.2 * inch))

    total_style = ParagraphStyle("Total", parent=styles["Heading2"], fontSize=14, alignment=TA_RIGHT)
    elements.append(Paragraph(f"{total_label}: {total_value}", total_style))
    status_color = colors.HexColor("#166534") if status_ok else colors.HexColor("#991b1b")
    status_style = ParagraphStyle(
        "Status", parent=styles["Normal"], fontSize=10, alignment=TA_RIGHT,
        textColor=status_color, fontName="Helvetica-Bold",
    )
    elements.append(Paragraph(status_label, status_style))
    elements.append(Spacer(1, 0.4 * inch))

    footer_style = ParagraphStyle("Footer", parent=styles["Normal"], fontSize=9, alignment=TA_CENTER, textColor=colors.grey)
    elements.append(Paragraph(footer_text, footer_style))

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()
