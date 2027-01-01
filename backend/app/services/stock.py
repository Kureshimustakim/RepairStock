"""Stock service. Stock changes only through change_stock(), which also
writes a stock_history line, so every count can be explained. (The CSV import
adds new parts many at a time and writes the same history_line for each.)

Each stock row keeps `count` and `total_cost` (paise). The average cost per
piece is total_cost / count, worked out when needed, so it never drifts.
"""
from app.core.errors import BusinessError
from app.utils.dates import now_iso, today
from app.utils.ids import new_id


def avg_cost(row: dict) -> int:
    return round(row["total_cost"] / row["count"]) if row.get("count") else 0


def with_avg(row: dict) -> dict:
    row["avg_cost"] = avg_cost(row)
    row["value"] = row["total_cost"]
    return row


async def get_row(db, stock_id: str, session=None) -> dict:
    row = await db.stock.find_one({"id": stock_id}, {"_id": 0}, session=session)
    if not row:
        raise BusinessError("Part not found in stock", 404)
    return row


async def check_available(db, needs: dict, session=None):
    """needs = {stock_id: qty}. Refuses before anything is written."""
    for stock_id, qty in needs.items():
        row = await get_row(db, stock_id, session)
        if row["count"] < qty:
            raise BusinessError(f"Only {row['count']} left of {row['label']}")


def history_line(stock_id: str, label: str, qty: int, cost: int, count_after: int, *, reason: str,
                 ref_type: str = None, ref_id: str = None, note: str = None, reversal: bool = False) -> dict:
    """One line of a part's history, as it is stored."""
    return {
        "id": new_id(),
        "stock_id": stock_id,
        "label": label,
        "qty": qty,
        "cost": cost,
        "count_after": count_after,
        "reason": reason,
        "ref_type": ref_type,
        "ref_id": ref_id,
        "note": note,
        "reversal": reversal,
        "reversed": False,
        "date": today(),
        "created_at": now_iso(),
    }


async def change_stock(
    db,
    stock_id: str,
    qty: int,
    *,
    reason: str,
    ref_type: str = None,
    ref_id: str = None,
    cost: int = None,
    note: str = None,
    reversal: bool = False,
    session=None,
) -> dict:
    """Add (qty > 0) or remove (qty < 0) pieces.

    cost is the signed change in total cost (paise). Adding needs it; for
    removing, leave it out to take pieces at the average cost.
    Returns the history line (with the cost actually used)."""
    if qty == 0:
        raise BusinessError("Quantity must not be zero")
    if qty > 0 and cost is None:
        raise BusinessError("Cost is needed when adding stock")

    for _ in range(5):  # optimistic retry if another save changed the row
        row = await get_row(db, stock_id, session)
        if qty < 0 and row["count"] < -qty:
            raise BusinessError(f"Only {row['count']} left of {row['label']}")
        if qty < 0 and cost is None:
            take = -qty
            cost_change = -(row["total_cost"] if take == row["count"] else round(row["total_cost"] * take / row["count"]))
        else:
            cost_change = cost
        new_count = row["count"] + qty
        new_total = row["total_cost"] + cost_change
        if new_count == 0:
            new_total = 0  # an empty row holds no value
        result = await db.stock.update_one(
            {"id": stock_id, "count": row["count"], "total_cost": row["total_cost"]},
            {"$set": {"count": new_count, "total_cost": new_total, "updated_at": now_iso()}},
            session=session,
        )
        if result.modified_count == 1:
            break
    else:
        raise BusinessError("Stock is busy, please try again", 409)

    line = history_line(stock_id, row["label"], qty, cost_change, new_count, reason=reason,
                        ref_type=ref_type, ref_id=ref_id, note=note, reversal=reversal)
    await db.stock_history.insert_one(dict(line), session=session)
    return line
