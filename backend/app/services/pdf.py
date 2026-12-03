"""Slip, receipt and bill as narrow PDFs (80 mm, like a thermal printer
roll), shared or printed only when the owner taps Share or Print."""
import base64
import io
from datetime import datetime

from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from app.services.common import SHOP_TZ

WIDTH = 80 * mm
MARGIN = 5 * mm
LINE = 4.6 * mm


def rupees(paise: int) -> str:
    value = (paise or 0) / 100
    text = f"{value:,.2f}".rstrip("0").rstrip(".")
    return f"Rs. {text}"


def local_time(iso: str) -> str:
    try:
        return datetime.fromisoformat(iso).astimezone(SHOP_TZ).strftime("%d-%m-%Y %I:%M %p")
    except (TypeError, ValueError):
        return iso or ""


def _wrap(text: str, size: float, font: str, max_width: float):
    from reportlab.pdfbase.pdfmetrics import stringWidth

    words, lines, current = str(text or "").split(), [], ""
    for word in words:
        trial = f"{current} {word}".strip()
        if stringWidth(trial, font, size) <= max_width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines or [""]


class Doc:
    """Collects drawing steps first, so the page height fits the content."""

    def __init__(self):
        self.items = []

    def text(self, text, size=9, bold=False, align="left"):
        font = "Helvetica-Bold" if bold else "Helvetica"
        for line in _wrap(text, size, font, WIDTH - 2 * MARGIN):
            self.items.append(("text", line, size, font, align))

    def pair(self, left, right, size=9, bold=False):
        self.items.append(("pair", str(left), str(right), size, "Helvetica-Bold" if bold else "Helvetica"))

    def rule(self):
        self.items.append(("rule",))

    def gap(self):
        self.items.append(("gap",))

    def image(self, data_url):
        try:
            raw = base64.b64decode(data_url.split(",", 1)[1])
            self.items.append(("image", ImageReader(io.BytesIO(raw))))
        except Exception:
            pass  # a broken logo never blocks the slip

    def _height(self, item):
        kind = item[0]
        if kind in ("text", "pair"):
            return max(LINE, item[2 if kind == "text" else 3] * 1.35)
        return {"rule": LINE * 0.8, "gap": LINE * 0.6, "image": 16 * mm}[kind]

    def render(self) -> bytes:
        height = sum(self._height(i) for i in self.items) + 2 * MARGIN
        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=(WIDTH, height))
        y = height - MARGIN
        for item in self.items:
            h = self._height(item)
            kind = item[0]
            if kind == "text":
                _, line, size, font, align = item
                c.setFont(font, size)
                if align == "center":
                    c.drawCentredString(WIDTH / 2, y - h * 0.75, line)
                else:
                    c.drawString(MARGIN, y - h * 0.75, line)
            elif kind == "pair":
                _, left, right, size, font = item
                c.setFont(font, size)
                c.drawString(MARGIN, y - h * 0.75, left[:40])
                c.drawRightString(WIDTH - MARGIN, y - h * 0.75, right)
            elif kind == "rule":
                c.setDash(1, 2)
                c.line(MARGIN, y - h / 2, WIDTH - MARGIN, y - h / 2)
                c.setDash()
            elif kind == "image":
                size = 14 * mm
                c.drawImage(item[1], (WIDTH - size) / 2, y - size - 1 * mm, size, size, preserveAspectRatio=True, mask="auto")
            y -= h
        c.showPage()
        c.save()
        return buf.getvalue()


def _header(doc: Doc, shop: dict):
    if shop.get("logo"):
        doc.image(shop["logo"])
    doc.text(shop.get("shop_name") or "RepairStock", 13, True, "center")
    for line in (shop.get("address"), shop.get("phone") and f"Mobile: {shop['phone']}"):
        if line:
            doc.text(line, 8, align="center")
    doc.rule()


def _footer(doc: Doc, shop: dict):
    doc.rule()
    if shop.get("upi_id"):
        doc.text(f"UPI: {shop['upi_id']}", 9, True, "center")
    doc.text(shop.get("receipt_footer") or "Thank you!", 8, align="center")


def repair_slip(repair: dict, shop: dict) -> bytes:
    doc = Doc()
    _header(doc, shop)
    doc.text("REPAIR SLIP", 10, True, "center")
    doc.text(f"Token #{repair['token']}", 18, True, "center")
    doc.gap()
    doc.pair("Date", local_time(repair["created_at"]), 8)
    if repair.get("retailer_name"):
        doc.pair("Retailer", repair["retailer_name"])
    if repair.get("customer_name") and repair.get("customer_name") != repair.get("retailer_name"):
        doc.pair("Customer", repair["customer_name"])
    if repair.get("customer_phone"):
        doc.pair("Phone", repair["customer_phone"])
    doc.pair("Model", repair["phone_model"])
    doc.text(f"Problem: {repair['problem']}", 9)
    if repair.get("estimate"):
        doc.rule()
        doc.pair("Estimated amount", rupees(repair["estimate"]), 10, True)
        doc.text("Final amount is confirmed at delivery.", 7, align="center")
    doc.gap()
    doc.text("Please bring this slip when you collect the phone.", 8, align="center")
    _footer(doc, shop)
    return doc.render()


def repair_receipt(repair: dict, shop: dict) -> bytes:
    doc = Doc()
    _header(doc, shop)
    doc.text("REPAIR RECEIPT", 10, True, "center")
    doc.pair("Token", f"#{repair['token']}", 10, True)
    doc.pair("Date", local_time(repair.get("delivered_at") or repair["created_at"]), 8)
    if repair.get("retailer_name"):
        doc.pair("Retailer", repair["retailer_name"])
    if repair.get("customer_name") and repair.get("customer_name") != repair.get("retailer_name"):
        doc.pair("Customer", repair["customer_name"])
    doc.pair("Model", repair["phone_model"])
    doc.text(f"Work: {repair['problem']}", 9)
    doc.rule()
    if repair["status"] == "returned":
        doc.text("Returned without repair", 10, True, "center")
        doc.pair("Total", rupees(0), 11, True)
    else:
        doc.pair("Total", rupees(repair["total"]), 12, True)  # only the total is shown
        if repair.get("paid_now"):
            doc.pair(f"Paid ({'GPay' if repair.get('mode') == 'gpay' else 'Cash'})", rupees(repair["paid_now"]))
        due = repair["total"] - (repair.get("paid_now") or 0)
        if due > 0:
            doc.pair("Added to account", rupees(due))
    _footer(doc, shop)
    return doc.render()


def sale_bill(sale: dict, shop: dict, balance_after: int = None) -> bytes:
    doc = Doc()
    _header(doc, shop)
    doc.text("BILL", 10, True, "center")
    doc.pair("Bill", f"#{sale['bill_no']}", 10, True)
    doc.pair("Date", local_time(sale["created_at"]), 8)
    doc.pair("To", sale["retailer_name"])
    if sale.get("status") == "cancelled":
        doc.text("CANCELLED", 12, True, "center")
    doc.rule()
    for line in sale["lines"]:
        doc.text(line["label"], 9)
        doc.pair(f"  {line['qty']} x {rupees(line['rate'])}", rupees(line["amount"]), 8)
    doc.rule()
    doc.pair("Total", rupees(sale["total"]), 11, True)
    if sale.get("paid_now"):
        doc.pair(f"Paid now ({'GPay' if sale.get('mode') == 'gpay' else 'Cash'})", rupees(sale["paid_now"]))
    if balance_after is not None:
        doc.pair("Total outstanding", rupees(balance_after), 10, True)
    _footer(doc, shop)
    return doc.render()
