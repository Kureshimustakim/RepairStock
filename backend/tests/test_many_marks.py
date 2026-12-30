"""Add part with several marks of one model: saved together, or not at all."""
import pytest

R = 100  # one rupee in paise


def body(**changes):
    return {"company": "Tecno", "model_name": "Spark 20", "part_type": "display", **changes}


def line(mark="", quality="", count=0, cost=0):
    return {"mark": mark, "quality": quality, "count": count, "unit_cost": cost * R}


def in_stock(api):
    return {r["label"]: r for r in api.get("/catalog/stock", params={"q": "tecno"})}


@pytest.fixture(scope="module")
def saved(api):
    return api.post("/catalog/stock/many", body(
        low_limit=1,
        lines=[line("", "Original", 2, 1450), line("Mercury", "AAA", 4, 620), line("Ticon", "AAA", 3, 590)],
        prices=[{"quality": "AAA", "retailer": {"part": 950 * R, "fitting": 150 * R}, "direct": {"part": 1300 * R, "fitting": 200 * R}}]))


def test_every_mark_is_its_own_part_with_its_own_average(api, saved):
    assert [(r["label"], r["count"], r["avg_cost"], r["low_limit"]) for r in saved] == [
        ("Tecno Spark 20 Display Original", 2, 1450 * R, 1),
        ("Tecno Spark 20 Display Mercury AAA", 4, 620 * R, 1),
        ("Tecno Spark 20 Display Ticon AAA", 3, 590 * R, 1)]
    for r in saved:
        history = api.get(f"/catalog/stock/{r['id']}/history")
        assert [(h["reason"], h["qty"]) for h in history] == [("opening", r["count"])]


def test_one_price_for_every_mark_of_a_quality(api, saved):
    totals = {r["label"]: r["price"] for r in api.get("/catalog/stock", params={"q": "tecno", "price_for": "retailer"})}
    assert totals["Tecno Spark 20 Display Mercury AAA"] == totals["Tecno Spark 20 Display Ticon AAA"] == 1100 * R
    assert totals["Tecno Spark 20 Display Original"] is None


def test_a_purchase_changes_the_average_of_that_mark_only(api, saved):
    supplier = api.post("/suppliers", {"name": "Many Marks Supply"})
    api.post("/purchases", {"supplier_id": supplier["id"], "lines": [{"stock_id": saved[1]["id"], "qty": 6, "cost": 700 * R}]})
    now = in_stock(api)
    assert (now["Tecno Spark 20 Display Mercury AAA"]["count"], now["Tecno Spark 20 Display Mercury AAA"]["avg_cost"]) == (10, 668 * R)
    assert now["Tecno Spark 20 Display Ticon AAA"]["avg_cost"] == 590 * R


def test_a_refused_save_leaves_nothing_behind(api, saved):
    before, prices = in_stock(api), api.get("/catalog/prices", params={"q": "tecno"})
    new_price = [{"quality": "OLED", "retailer": {"part": 1 * R}, "direct": {"part": 1 * R}}]
    # One of them is in stock already
    r = api.post("/catalog/stock/many", expect=400, json=body(lines=[line("GX", "OLED", 1, 900), line("mercury", "aaa", 1, 600)], prices=new_price))
    assert "Mercury AAA is already in stock" in str(r)
    # The same mark on two lines
    r = api.post("/catalog/stock/many", expect=400, json=body(lines=[line("GX", "OLED", 1, 900), line("gx ", "oled", 2, 900)], prices=new_price))
    assert "is there twice" in str(r)
    api.post("/catalog/stock/many", expect=422, json=body(lines=[]))
    assert in_stock(api) == before and api.get("/catalog/prices", params={"q": "tecno"}) == prices


def test_a_new_mark_of_a_known_model_without_pieces(api, saved):
    """New purchase, "+ New": the pieces come with the bill. A mark that is
    there already is only picked, its pieces stay."""
    rows = api.post("/catalog/stock/many", body(lines=[line("GX", "OLED"), line("Ticon", "AAA")]))
    assert [(r["label"], r["count"]) for r in rows] == [("Tecno Spark 20 Display GX OLED", 0), ("Tecno Spark 20 Display Ticon AAA", 3)]
    assert rows[1]["id"] == saved[2]["id"]


def test_a_category_without_marks_is_one_part(api):
    rows = api.post("/catalog/stock/many", body(part_type="middle", lines=[line("dropped", "too", 5, 200)]))
    assert [(r["label"], r["count"]) for r in rows] == [("Tecno Spark 20 Middle", 5)]
