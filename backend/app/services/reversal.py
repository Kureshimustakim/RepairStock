"""Undo a saved entry by adding the opposite entries. Nothing is edited or
deleted, so the history always shows what happened and when."""
from app.services import cash, ledger, stock
from app.services.common import BusinessError


async def reverse_ref(db, ref_type: str, ref_id: str, *, note: str = None, session=None) -> dict:
    """Reverse every stock, ledger and money line made by one entry
    (a sale, purchase, payment...). Checks stock first, so a refused
    reversal changes nothing."""
    stock_lines = [
        h async for h in db.stock_history.find(
            {"ref_type": ref_type, "ref_id": ref_id, "reversal": False, "reversed": False}, {"_id": 0}, session=session
        )
    ]
    # Taking back pieces that came in (a purchase) needs them still in stock.
    needs = {}
    for h in stock_lines:
        if h["qty"] > 0:
            needs[h["stock_id"]] = needs.get(h["stock_id"], 0) + h["qty"]
    await stock.check_available(db, needs, session)

    ledger_lines = [
        line async for line in db.ledger_lines.find(
            {"ref_type": ref_type, "ref_id": ref_id, "reversal": False, "reversed": False}, {"_id": 0}, session=session
        )
    ]
    payments = [
        p async for p in db.payments.find(
            {"ref_type": ref_type, "ref_id": ref_id, "reversal_of": None, "reversed": False}, {"_id": 0}, session=session
        )
    ]
    if not (stock_lines or ledger_lines or payments):
        raise BusinessError("Nothing to cancel")

    for h in stock_lines:
        await stock.change_stock(
            db, h["stock_id"], -h["qty"], cost=-h["cost"], reason="reversal",
            ref_type=ref_type, ref_id=ref_id, note=note, reversal=True, session=session,
        )
    for line in ledger_lines:
        await ledger.add_line(
            db, line["party_type"], line["party_id"], -line["amount"], kind="reversal",
            ref_type=ref_type, ref_id=ref_id, note=note or f"Cancelled {line['kind']}",
            mode=line.get("mode"), reversal=True, session=session,
        )
    for p in payments:
        await cash.record(
            db, "out" if p["direction"] == "in" else "in", p["mode"], p["amount"],
            purpose="reversal", category=p.get("category"), party_type=p.get("party_type"),
            party_id=p.get("party_id"), party_name=p.get("party_name"), ref_type=ref_type,
            ref_id=ref_id, note=note or f"Cancelled {p['purpose'].replace('_', ' ')}",
            reversal_of=p["id"], session=session,
        )

    query = {"ref_type": ref_type, "ref_id": ref_id}
    await db.stock_history.update_many({**query, "reversal": False}, {"$set": {"reversed": True}}, session=session)
    await db.ledger_lines.update_many({**query, "reversal": False}, {"$set": {"reversed": True}}, session=session)
    await db.payments.update_many({**query, "reversal_of": None}, {"$set": {"reversed": True}}, session=session)
    return {"stock": len(stock_lines), "ledger": len(ledger_lines), "payments": len(payments)}
