"""Shared receipt-style PDF renderer for Sale and Repair receipts.

Mirrors the in-app HTML receipt preview pixel-for-pixel in spirit: centered
shop header, an ID badge pill, labeled section rows (label left, value
bold right), a left-aligned items table, a subtotal/total block, and a
colored Payment Status pill. Kept as one shared builder (rather than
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
    from reportlab.lib.enums import TA_CENTER, TA_RIGHT, TA_LEFT
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, HRFlowable
    REPORTLAB_AVAILABLE = True
except ImportError:
    REPORTLAB_AVAILABLE = False

logger = logging.getLogger(__name__)

PAGE_WIDTH = 6.2 * inch if REPORTLAB_AVAILABLE else None


def _label_value_rows(styles, rows, value_size=10.5):
    """A borderless 2-col table: gray label left, bold value right."""
    label_style = ParagraphStyle("LVLabel", parent=styles["Normal"], fontSize=10, textColor=colors.HexColor("#666666"))
    value_style = ParagraphStyle("LVValue", parent=styles["Normal"], fontSize=value_size, fontName="Helvetica-Bold", alignment=TA_RIGHT)
    data = [[Paragraph(str(label), label_style), Paragraph(str(value), value_style)] for label, value in rows]
    t = Table(data, colWidths=[PAGE_WIDTH * 0.4, PAGE_WIDTH * 0.6])
    t.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    return t


def _pill(styles, text, bg_hex, fg_hex):
    style = ParagraphStyle("Pill", parent=styles["Normal"], fontSize=9, fontName="Helvetica-Bold", textColor=colors.HexColor(fg_hex), alignment=TA_CENTER)
    t = Table([[Paragraph(text, style)]])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(bg_hex)),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("ROUNDEDCORNERS", [8, 8, 8, 8]),
    ]))
    t.hAlign = "RIGHT"
    return t


def build_receipt_pdf(
    *,
    shop_name,
    shop_address=None,
    shop_phone=None,
    doc_id,
    sections,
    items_header,
    items,
    subtotal_rows,
    total_label,
    total_value,
    status_label,
    status_ok,
    date_str,
    footer_text="Thank you for your business!",
):
    """Renders a receipt PDF and returns its bytes.

    sections: list of (title_or_None, [(label, value), ...]) label/value blocks.
    items_header / items: table header row and body rows (equal column counts).
    subtotal_rows: [(label, value), ...] shown above the total (e.g. Subtotal, Discount).
    status_ok: True renders the status pill green (e.g. Paid), False red (e.g. Due).
    """
    if not REPORTLAB_AVAILABLE:
        raise RuntimeError("PDF generation libraries not installed")

    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=0.6 * inch, bottomMargin=0.6 * inch)
    styles = getSampleStyleSheet()
    elements = []

    shop_style = ParagraphStyle("ShopName", parent=styles["Heading1"], fontSize=19, alignment=TA_CENTER, spaceAfter=4)
    tagline_style = ParagraphStyle("Tagline", parent=styles["Normal"], fontSize=9.5, alignment=TA_CENTER, textColor=colors.HexColor("#666666"))
    elements.append(Paragraph(shop_name, shop_style))
    if shop_address:
        elements.append(Paragraph(shop_address, tagline_style))
    if shop_phone:
        elements.append(Paragraph(shop_phone, tagline_style))
    elements.append(Spacer(1, 0.12 * inch))

    id_style = ParagraphStyle("DocId", parent=styles["Normal"], fontSize=10.5, fontName="Helvetica-Bold", alignment=TA_CENTER)
    id_badge = Table([[Paragraph(doc_id, id_style)]])
    id_badge.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#f3f4f6")),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("ROUNDEDCORNERS", [6, 6, 6, 6]),
    ]))
    id_badge.hAlign = "CENTER"
    elements.append(id_badge)
    elements.append(Spacer(1, 0.18 * inch))
    elements.append(HRFlowable(width="100%", thickness=1.4, color=colors.black))
    elements.append(Spacer(1, 0.14 * inch))

    section_title_style = ParagraphStyle("SectionTitle", parent=styles["Normal"], fontSize=9, fontName="Helvetica-Bold", textColor=colors.HexColor("#666666"), spaceAfter=4)
    for title, rows in sections:
        if title:
            elements.append(Paragraph(title.upper(), section_title_style))
        elements.append(_label_value_rows(styles, rows))
        elements.append(Spacer(1, 0.1 * inch))

    header_style = ParagraphStyle("ItemsHeader", parent=styles["Normal"], fontSize=8.5, fontName="Helvetica-Bold", textColor=colors.HexColor("#666666"))
    cell_style = ParagraphStyle("ItemsCell", parent=styles["Normal"], fontSize=9.5)
    col_count = len(items_header)
    data = [[Paragraph(h.upper(), header_style) for h in items_header]]
    for row in items:
        data.append([Paragraph(str(v), cell_style) for v in row])
    table = Table(data, colWidths=[PAGE_WIDTH / col_count] * col_count)
    table.setStyle(TableStyle([
        ("ALIGN", (0, 0), (-1, -1), "LEFT"),
        ("LINEBELOW", (0, 0), (-1, 0), 1, colors.HexColor("#dddddd")),
        ("LINEBELOW", (0, 1), (-1, -1), 0.5, colors.HexColor("#f0f0f0")),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    elements.append(table)
    elements.append(Spacer(1, 0.1 * inch))

    if subtotal_rows:
        elements.append(_label_value_rows(styles, subtotal_rows))
        elements.append(Spacer(1, 0.08 * inch))
    elements.append(HRFlowable(width="100%", thickness=1.4, color=colors.black))
    elements.append(Spacer(1, 0.08 * inch))

    total_label_style = ParagraphStyle("TotalLabel", parent=styles["Normal"], fontSize=15, fontName="Helvetica-Bold")
    total_value_style = ParagraphStyle("TotalValue", parent=styles["Normal"], fontSize=15, fontName="Helvetica-Bold", alignment=TA_RIGHT)
    total_row = Table([[Paragraph(total_label, total_label_style), Paragraph(total_value, total_value_style)]], colWidths=[PAGE_WIDTH * 0.5, PAGE_WIDTH * 0.5])
    total_row.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 2), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    elements.append(total_row)

    status_label_style = ParagraphStyle("StatusLabel", parent=styles["Normal"], fontSize=10, textColor=colors.HexColor("#666666"))
    status_bg, status_fg = ("#dcfce7", "#166534") if status_ok else ("#fef2f2", "#991b1b")
    status_row = Table([[Paragraph("Payment Status", status_label_style), _pill(styles, status_label, status_bg, status_fg)]], colWidths=[PAGE_WIDTH * 0.5, PAGE_WIDTH * 0.5])
    status_row.setStyle(TableStyle([
        ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    elements.append(status_row)
    elements.append(Spacer(1, 0.25 * inch))

    elements.append(HRFlowable(width="100%", thickness=0.7, color=colors.HexColor("#cccccc"), dash=(2, 2)))
    elements.append(Spacer(1, 0.12 * inch))

    footer_style = ParagraphStyle("Footer", parent=styles["Normal"], fontSize=9, alignment=TA_CENTER, textColor=colors.HexColor("#888888"))
    elements.append(Paragraph(f"Date: {date_str}", footer_style))
    elements.append(Paragraph(footer_text, footer_style))

    doc.build(elements)
    buffer.seek(0)
    return buffer.getvalue()
