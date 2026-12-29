"""One connected story of a shop day, tested through the API the app uses.
The tests build on each other (stock counts, balances), so they run in
this order and stay in one file. Amounts are paise (100 = Rs. 1)."""
import io
import zipfile

import pytest

R = 100  # one rupee in paise


@pytest.fixture(scope="module")
def setup(api):
    display = api.post("/catalog/stock", {"company": "Vivo", "model_name": "Y200", "part_type": "display", "mark": "Mercury",
                                          "quality": "AAA", "count": 2, "unit_cost": 600 * R, "low_limit": 1})
    battery = api.post("/catalog/stock", {"company": "vivo", "model_name": "y200", "part_type": "battery", "mark": "Ticon",
                                          "quality": "ignored", "low_limit": 2})
    api.put("/catalog/prices", {"company": "Vivo", "model_name": "Y200", "part_type": "display", "quality": "AAA",
                                "retailer": {"part": 700 * R, "fitting": 200 * R},
                                "direct": {"part": 900 * R, "fitting": 300 * R}})
    retailer = api.post("/retailers", {"name": "Shree Mobile", "mobile": "9876543210", "opening_balance": 1000 * R})
    supplier = api.post("/suppliers", {"name": "Mercury Parts", "mobile": "9800000001"})
    api.put("/payments/opening", {"cash": 5000 * R, "gpay": 2000 * R})
    return {"display": display, "battery": battery, "retailer": retailer, "supplier": supplier}


def stock_of(api, row):
    return next(r for r in api.get("/catalog/stock") if r["id"] == row["id"])


def balance_of(api, kind, party):
    return api.get(f"/{kind}/{party['id']}")["balance"]


def test_stock_structure(api, setup):
    assert setup["display"]["label"] == "Vivo Y200 Display Mercury AAA"
    assert setup["display"]["count"] == 2 and setup["display"]["avg_cost"] == 600 * R
    # Battery has a mark only; the model name is matched case-insensitively.
    assert setup["battery"]["quality"] == "" and setup["battery"]["model_name"] == "Y200" and setup["battery"]["company"] == "Vivo"
    assert len(api.get("/catalog/models")) == 1
    low = api.get("/catalog/stock?low=true")
    assert [r["id"] for r in low] == [setup["battery"]["id"]]  # 0 <= 2; display 2 > 1


def test_purchase_average_cost_and_supplier_ledger(api, setup):
    p = api.post("/purchases", {"supplier_id": setup["supplier"]["id"], "paid_now": 1000 * R, "mode": "gpay",
                                "lines": [{"stock_id": setup["display"]["id"], "qty": 2, "cost": 700 * R},
                                          {"stock_id": setup["battery"]["id"], "qty": 4, "cost": 300 * R}]})
    assert p["total"] == 2600 * R and p["balance_after"] == 1600 * R
    d = stock_of(api, setup["display"])
    assert d["count"] == 4 and d["total_cost"] == 2600 * R and d["avg_cost"] == 650 * R
    lines = api.get(f"/suppliers/{setup['supplier']['id']}/ledger")["lines"]
    # Purchase and payment both show, newest first, with the balance after each.
    assert [(l["kind"], l["amount"], l["balance_after"]) for l in lines] == [
        ("payment", -1000 * R, 1600 * R), ("purchase", 2600 * R, 2600 * R)]


def test_sale_updates_stock_ledger_and_cash(api, setup):
    cash_before = api.get("/reports/home")["money"]
    sale = api.post("/sales", {"retailer_id": setup["retailer"]["id"], "paid_now": 500 * R, "mode": "cash",
                               "lines": [{"stock_id": setup["display"]["id"], "qty": 1, "rate": 900 * R},
                                         {"stock_id": setup["battery"]["id"], "qty": 2, "rate": 400 * R}]})
    assert sale["total"] == 1700 * R
    assert sale["balance_before"] == 1000 * R and sale["balance_after"] == 2200 * R
    assert sale["lines"][0]["cost"] == 650 * R  # cost saved on the bill (for a later profit report)
    assert stock_of(api, setup["display"])["count"] == 3
    assert api.get("/reports/home")["money"]["cash"] == cash_before["cash"] + 500 * R
    setup["sale"] = sale


def test_home_week_counts_todays_money(api, setup):
    home = api.get("/reports/home")
    days = [d["date"] for d in home["week"]]
    assert len(days) == 7 and days[-1] == home["date"]  # the last 7 days, ending today
    today_row = next(d for d in home["week"] if d["date"] == home["date"])
    assert home["today_in"]["sale"] >= 500 * R  # the paid part of the sale above
    assert today_row["money_in"] == sum(home["today_in"].values())
    owed = sum(s["balance"] for s in api.get("/suppliers") if s["balance"] > 0)
    assert home["to_pay"] == owed and owed > 0  # the purchase above is on account


def test_failed_sale_changes_nothing(api, setup, mongo):
    before = (stock_of(api, setup["display"])["count"], balance_of(api, "retailers", setup["retailer"]),
              mongo.payments.count_documents({}), mongo.ledger_lines.count_documents({}))
    r = api.post("/sales", expect=400, json={
        "retailer_id": setup["retailer"]["id"], "paid_now": 0,
        "lines": [{"stock_id": setup["display"]["id"], "qty": 1, "rate": 900 * R},
                  {"stock_id": setup["battery"]["id"], "qty": 99, "rate": 400 * R}]})
    assert "Only" in r["detail"]
    after = (stock_of(api, setup["display"])["count"], balance_of(api, "retailers", setup["retailer"]),
             mongo.payments.count_documents({}), mongo.ledger_lines.count_documents({}))
    assert before == after
    api.post("/sales", expect=400, json={"retailer_id": setup["retailer"]["id"], "paid_now": 99999 * R, "mode": "cash",
                                         "lines": [{"stock_id": setup["display"]["id"], "qty": 1, "rate": 1}]})


def test_cancel_sale_reverses_everything(api, setup):
    cash = api.get("/reports/home")["money"]["cash"]
    count = stock_of(api, setup["display"])["count"]
    api.post(f"/sales/{setup['sale']['id']}/cancel")
    assert stock_of(api, setup["display"])["count"] == count + 1
    assert stock_of(api, setup["display"])["avg_cost"] == 650 * R
    assert balance_of(api, "retailers", setup["retailer"]) == 1000 * R
    assert api.get("/reports/home")["money"]["cash"] == cash - 500 * R
    api.post(f"/sales/{setup['sale']['id']}/cancel", expect=400)
    # Nothing was deleted: the ledger shows the sale, the payment and both reversals.
    kinds = [l["kind"] for l in api.get(f"/retailers/{setup['retailer']['id']}/ledger")["lines"]]
    assert kinds.count("reversal") == 2 and "sale" in kinds


def test_retailer_payment_any_amount_and_cancel(api, setup):
    res = api.post("/payments/receive", {"party_id": setup["retailer"]["id"], "amount": 300 * R, "mode": "gpay"})
    assert res["balance_before"] == 1000 * R and res["balance_after"] == 700 * R
    api.post(f"/payments/{res['payment']['id']}/cancel")
    assert balance_of(api, "retailers", setup["retailer"]) == 1000 * R
    api.post("/payments/receive", expect=400, json={"party_id": setup["retailer"]["id"], "amount": 100, "mode": "card"})


def test_direct_repair_flow(api, setup):
    rep = api.post("/repairs", {"customer_type": "direct", "customer_name": "Ravi", "customer_phone": "9000000000",
                                "phone_model": "Vivo Y200", "problem": "Display broken", "password": "1234",
                                "estimate": 1500 * R})
    assert rep["estimate"] == 1500 * R and rep["suggested_amount"] == 1500 * R
    assert rep["status"] == "received" and rep["has_password"] and "password_enc" not in rep
    assert api.get(f"/repairs/{rep['id']}/password")["password"] == "1234"
    rep2 = api.post("/repairs", {"customer_name": "Asha", "phone_model": "X", "problem": "Battery"})
    assert rep2["token"] == rep["token"] + 1

    count = stock_of(api, setup["display"])["count"]
    rep = api.post(f"/repairs/{rep['id']}/parts", {"stock_id": setup["display"]["id"], "qty": 1})
    assert stock_of(api, setup["display"])["count"] == count - 1  # stock reduces when the part is added
    assert rep["parts_price"] == 1200 * R and rep["total"] == 0  # direct AAA 900 + 300; final only at delivery
    assert rep["suggested_amount"] == 1500 * R  # the estimate wins over the parts price
    rep = api.patch(f"/repairs/{rep['id']}", {"status": "in_repair", "note": "Waiting for glue", "estimate": 0})
    assert rep["suggested_amount"] == 1200 * R  # no estimate: parts price
    assert api.get("/catalog/stock", params={"price_for": "direct", "q": "display"})[0]["price"] == 900 * R + 300 * R
    api.post(f"/repairs/{rep['id']}/deliver", expect=400, json={"final_amount": 1100 * R, "paid_now": 500 * R, "mode": "cash"})
    cash = api.get("/reports/home")["money"]["cash"]
    rep = api.post(f"/repairs/{rep['id']}/deliver", {"final_amount": 1100 * R, "paid_now": 1100 * R, "mode": "cash"})  # discount
    assert rep["status"] == "delivered" and rep["total"] == 1100 * R
    assert api.get("/reports/home")["money"]["cash"] == cash + 1100 * R
    api.post(f"/repairs/{rep['id']}/parts", expect=400, json={"stock_id": setup["display"]["id"]})
    assert api.get(f"/documents/repair/{rep['id']}/receipt").headers["content-type"] == "application/pdf"
    assert api.get(f"/documents/repair/{rep['id']}/slip").content[:4] == b"%PDF"


def test_retailer_repair_partial_payment_and_return(api, setup):
    rep = api.post("/repairs", {"customer_type": "retailer", "retailer_id": setup["retailer"]["id"],
                                "phone_model": "Vivo Y200", "problem": "Display"})
    assert rep["customer_name"] == "Shree Mobile"
    rep = api.post(f"/repairs/{rep['id']}/parts", {"stock_id": setup["display"]["id"]})
    assert rep["parts_price"] == 900 * R  # retailer AAA 700 + 200
    rep = api.post(f"/repairs/{rep['id']}/deliver", {"paid_now": 400 * R, "mode": "gpay"})  # final = suggestion
    assert rep["total"] == 900 * R
    assert rep["balance_before"] == 1000 * R and rep["balance_after"] == 1500 * R

    count = stock_of(api, setup["display"])["count"]
    rep = api.post("/repairs", {"customer_type": "retailer", "retailer_id": setup["retailer"]["id"],
                                "phone_model": "Vivo Y200", "problem": "Dead"})
    api.post(f"/repairs/{rep['id']}/parts", {"stock_id": setup["display"]["id"]})
    rep = api.post(f"/repairs/{rep['id']}/return")
    assert rep["status"] == "returned" and rep["total"] == 0
    assert stock_of(api, setup["display"])["count"] == count  # parts went back
    assert balance_of(api, "retailers", setup["retailer"]) == 1500 * R  # no charge


def test_damaged_parts_and_loss_report(api, setup):
    d = stock_of(api, setup["display"])
    loss = api.post("/damaged", {"stock_id": d["id"], "qty": 1, "reason": "Cracked while fitting", "state": "loss"})
    wait = api.post("/damaged", {"stock_id": d["id"], "qty": 1, "state": "waiting", "supplier_id": setup["supplier"]["id"]})
    assert stock_of(api, setup["display"])["count"] == d["count"] - 2  # both leave stock at once
    report = api.get("/reports/loss")
    assert report["total_qty"] == 1 and report["total_amount"] == loss["cost"]  # waiting is not a loss yet
    assert report["rows"][0]["mark"] == "Mercury" and len(report["waiting"]) == 1
    api.post(f"/damaged/{wait['id']}/replaced")
    assert stock_of(api, setup["display"])["count"] == d["count"] - 1
    api.post(f"/damaged/{wait['id']}/loss", expect=400)


def test_expenses_money_summary_and_reports(api, setup):
    api.post("/payments/expense", {"category": "Electricity", "amount": 1200 * R, "mode": "cash", "note": "Bill"})
    api.post("/payments/expense", expect=400, json={"category": "Party", "amount": 1, "mode": "cash"})
    exp = api.get("/reports/expenses")
    assert exp["categories"] == {"Electricity": 1200 * R}
    summary = api.get("/payments/summary")
    for mode in ("cash", "gpay"):
        m = summary["modes"][mode]
        assert m["balance"] == m["opening"] + m["in"] - m["out"]
    home = api.get("/reports/home")
    assert home["to_collect"]["total"] == 1500 * R and home["money"] == {
        "cash": summary["modes"]["cash"]["balance"], "gpay": summary["modes"]["gpay"]["balance"]}
    out = api.get("/reports/outstanding")
    assert out["retailers_total"] == 1500 * R and out["suppliers_total"] == 1600 * R
    value = api.get("/reports/stock-value")
    assert value["total"] == sum(r["total_cost"] for r in api.get("/catalog/stock"))
    assert value["part_types"][0]["marks"][0]["mark"] in ("Mercury", "Ticon")


def test_history_explains_every_count(api, setup, mongo):
    for row in api.get("/catalog/stock"):
        lines = list(mongo.stock_history.find({"stock_id": row["id"]}))
        assert sum(h["qty"] for h in lines) == row["count"]
        assert sum(h["cost"] for h in lines) == row["total_cost"] or row["count"] == 0


def test_csv_import_checks_every_row(api, mongo):
    sample = api.get("/data/sample/stock").content.decode("utf-8-sig")
    assert sample.startswith("category,company,model,mark,quality,count,cost_price")
    bad = "category,company,model,mark,quality,count,cost_price\nDisplay,Redmi,12,Mercury,OLED,2,1100\nSpeaker,Redmi,12,,,1,50\n"
    res = api.post("/data/import/stock", files={"file": ("s.csv", bad, "text/csv")})
    assert res["saved"] == 0 and "Speaker" in res["errors"][0]
    assert mongo.phone_models.count_documents({"key": "redmi 12"}) == 0  # nothing saved
    good = "category,company,model,mark,quality,count,cost_price\nDisplay,Redmi,12,Mercury,OLED,2,1100.50\nMiddle,Redmi,12,x,y,3,40\n"
    assert api.post("/data/import/stock", files={"file": ("s.csv", good, "text/csv")})["saved"] == 2
    port = next(r for r in api.get("/catalog/stock?q=redmi middle"))
    assert port["mark"] == "" and port["count"] == 3 and port["total_cost"] == 120 * R
    again = api.post("/data/import/stock", files={"file": ("s.csv", good, "text/csv")})   # same file twice
    assert again["saved"] == 0 and "already in stock" in again["errors"][0]
    assert next(r for r in api.get("/catalog/stock?q=redmi middle"))["count"] == 3
    retailers = "shop_name,mobile,address,opening_balance\nOm Telecom,9123456780,Station Road,250.75\n"
    assert api.post("/data/import/retailers", files={"file": ("r.csv", retailers, "text/csv")})["saved"] == 1
    om = next(r for r in api.get("/retailers?q=om tel"))
    assert om["balance"] == 25075
    dup = api.post("/data/import/retailers", files={"file": ("r.csv", retailers, "text/csv")})
    assert dup["saved"] == 0 and "already exists" in dup["errors"][0]


def test_export_and_shop_profile(api):
    profile = api.put("/shop/profile", {"shop_name": "Real Mobile Care", "upi_id": "shop@upi", "owner_name": "Owner"})
    assert profile["upi_id"] == "shop@upi"
    api.put("/shop/profile", expect=400, json={"shop_name": "X", "logo": "javascript:alert(1)"})
    z = zipfile.ZipFile(io.BytesIO(api.get("/data/export").content))
    assert {"retailers.csv", "ledgers.csv", "stock.csv", "expenses.csv", "cash_gpay_flow.csv"} <= set(z.namelist())
    assert "Electricity" in z.read("expenses.csv").decode("utf-8-sig")


def test_screen_endpoints(api, setup):
    meta = api.get("/catalog/meta")
    assert [p["key"] for p in meta["part_types"]][:2] == ["display", "battery"] and "Mercury" in meta["marks"]
    assert "School fee" in meta["expense_categories"]
    row = api.get(f"/catalog/stock/{setup['display']['id']}")
    assert row["label"] == setup["display"]["label"]
    price = api.get(f"/catalog/stock/{setup['display']['id']}/price?customer_type=retailer")
    assert price == {"total": 900 * R, "part": 700 * R}
    assert api.get(f"/catalog/stock/{setup['battery']['id']}/price")["total"] is None  # no price for battery yet
    assert api.get(f"/catalog/stock/{setup['display']['id']}/history")[0]["count_after"] == row["count"]
    assert api.get("/catalog/models?q=y200")[0]["name"] == "Vivo Y200"
    assert "Vivo" in meta["companies"]
    assert all(r["company"] == "Vivo" for r in api.get("/catalog/stock", params={"company": "vivo"}))
    opening = api.get("/payments/opening")
    assert (opening["cash"], opening["gpay"]) == (5000 * R, 2000 * R)
    counts = {s: len(api.get(f"/repairs?status={s}")) for s in ("received", "in_repair", "ready", "delivered", "returned")}
    assert counts["delivered"] >= 2 and counts["returned"] == 1
    assert len(api.get("/repairs?status=open")) == counts["received"] + counts["in_repair"] + counts["ready"]
    assert api.get("/repairs?q=Ravi")[0]["customer_name"] == "Ravi"
    assert isinstance(api.get("/reports/low-stock"), list)
    assert api.get(f"/sales?retailer_id={setup['retailer']['id']}")[0]["status"] == "cancelled"
    assert api.get("/purchases")[0]["supplier_name"] == "Mercury Parts"
    bill = api.get(f"/documents/sale/{setup['sale']['id']}")
    assert bill.content[:4] == b"%PDF"
    assert api.post("/auth/change-password", expect=400, json={"current_password": "wrong", "new_password": "x"})


def test_categories_can_be_added_renamed_and_deleted(api, setup):
    cats = api.get("/catalog/categories")
    assert [c["key"] for c in cats][:3] == ["display", "battery", "middle"]
    assert next(c for c in cats if c["key"] == "display")["in_use"]
    spk = api.post("/catalog/categories", {"label": "Speaker", "has_mark": True})
    api.post("/catalog/categories", expect=400, json={"label": "speaker"})  # duplicate
    row = api.post("/catalog/stock", {"company": "Oppo", "model_name": "A78", "part_type": spk["key"], "mark": "Ticon",
                                      "quality": "dropped"})
    assert row["label"] == "Oppo A78 Speaker Ticon" and row["quality"] == ""
    api.put(f"/catalog/categories/{spk['key']}", expect=400, json={"has_quality": True})  # in use
    api.put(f"/catalog/categories/{spk['key']}", {"label": "Loud speaker"})
    assert api.get(f"/catalog/stock/{row['id']}")["label"] == "Oppo A78 Loud speaker Ticon"
    api.delete(f"/catalog/categories/{spk['key']}", expect=400)  # in use
    tmp = api.post("/catalog/categories", {"label": "Camera glass"})
    api.delete(f"/catalog/categories/{tmp['key']}")
    assert tmp["key"] not in [c["key"] for c in api.get("/catalog/categories")]


def test_owner_money_and_transfer(api, setup):
    before = api.get("/payments/balances")
    api.post("/payments/owner", {"direction": "in", "mode": "cash", "amount": 1000 * R, "note": "From home"})
    t = api.post("/payments/transfer", {"from_mode": "cash", "amount": 400 * R})
    after = api.get("/payments/balances")
    assert after == {"cash": before["cash"] + 600 * R, "gpay": before["gpay"] + 400 * R}
    api.post(f"/payments/{t['id']}/cancel")  # both sides of the transfer are undone
    assert api.get("/payments/balances") == {"cash": before["cash"] + 1000 * R, "gpay": before["gpay"]}
    api.post("/payments/owner", expect=400, json={"direction": "sideways", "mode": "cash", "amount": 1})


def test_price_lookup_for_add_part_and_stock_item(api, setup):
    found = api.get("/catalog/prices/lookup", params={"company": "vivo", "model_name": "y200", "part_type": "display", "quality": "aaa"})
    assert found["retailer"] == {"part": 700 * R, "fitting": 200 * R}
    assert api.get("/catalog/prices/lookup", params={"company": "Vivo", "model_name": "Y200", "part_type": "display", "quality": "OLED"}) is None
    assert api.get("/catalog/prices/lookup", params={"company": "", "model_name": "Y200", "part_type": "display"}) is None
    assert api.get(f"/catalog/stock/{setup['display']['id']}/price-entry")["direct"]["part"] == 900 * R
    assert api.get(f"/catalog/stock/{setup['battery']['id']}/price-entry") is None


def test_retried_save_is_not_saved_twice(api, setup, mongo):
    body = {"category": "Others", "amount": 77 * R, "mode": "cash", "note": "retry-test"}
    api.post("/payments/expense", body, headers={"X-Request-Id": "retry-1"})
    again = api.post("/payments/expense", expect=409, json=body, headers={"X-Request-Id": "retry-1"})
    assert again["code"] == "already_saved"
    assert mongo.payments.count_documents({"note": "retry-test"}) == 1
    api.post("/payments/expense", body, headers={"X-Request-Id": "retry-2"})  # a new save
    assert mongo.payments.count_documents({"note": "retry-test"}) == 2
    # A save refused half-way changes nothing and does not use up its id.
    part = api.post("/catalog/stock", {"company": "Oppo", "model_name": "F1", "part_type": "middle"})
    buy = api.post("/purchases", {"supplier_id": setup["supplier"]["id"], "lines": [{"stock_id": part["id"], "qty": 1, "cost": 50 * R}]})
    api.post("/sales", {"retailer_id": setup["retailer"]["id"], "lines": [{"stock_id": part["id"], "qty": 1, "rate": 80 * R}]})
    api.post(f"/purchases/{buy['id']}/cancel", expect=400, headers={"X-Request-Id": "retry-3"})  # the piece is sold
    assert api.get(f"/purchases/{buy['id']}")["status"] != "cancelled"
    api.post("/payments/expense", body, headers={"X-Request-Id": "retry-3"})


def test_close_and_cancel_happen_only_once(api, setup):
    sale = api.post("/sales", {"retailer_id": setup["retailer"]["id"], "lines": [{"stock_id": setup["display"]["id"], "qty": 1, "rate": 900 * R}]})
    api.post(f"/sales/{sale['id']}/cancel")
    api.post(f"/sales/{sale['id']}/cancel", expect=400)
    repair = api.post("/repairs", {"customer_type": "direct", "customer_name": "Once", "phone_model": "Y200", "problem": "x"})
    api.post(f"/repairs/{repair['id']}/return")
    api.post(f"/repairs/{repair['id']}/deliver", expect=400, json={"paid_now": 0})
    pay = api.post("/payments/receive", {"party_id": setup["retailer"]["id"], "amount": 10 * R, "mode": "cash"})
    api.post(f"/payments/{pay['payment']['id']}/cancel")
    api.post(f"/payments/{pay['payment']['id']}/cancel", expect=400)


def test_bills_list_search(api, setup):
    sale = api.post("/sales", {"retailer_id": setup["retailer"]["id"], "lines": [{"stock_id": setup["display"]["id"], "qty": 1, "rate": 950 * R}]})
    assert any(b["id"] == sale["id"] for b in api.get("/sales", params={"q": str(sale["bill_no"])}))
    assert any(b["id"] == sale["id"] for b in api.get("/sales", params={"q": "shree"}))
    assert not api.get("/sales", params={"q": "nobody-like-this"})
    assert all(b["status"] != "cancelled" for b in api.get("/sales", params={"status": "active"}))
    assert not api.get("/sales", params={"date_to": "2001-01-01"})


def test_party_opening_fix_and_inactive(api):
    party = api.post("/retailers", {"name": "Fix Me Mobile", "opening_balance": 500 * R})
    fixed = api.put(f"/retailers/{party['id']}/opening", {"opening_balance": 300 * R})
    assert fixed["opening_balance"] == 300 * R and fixed["balance"] == 300 * R
    lines = api.get(f"/retailers/{party['id']}/ledger")["lines"]
    assert [ln["kind"] for ln in lines] == ["opening_fix", "opening"]  # newest first; the old line stays
    api.put(f"/retailers/{party['id']}/active", expect=400, json={"active": False})  # balance not zero
    api.put(f"/retailers/{party['id']}/opening", {"opening_balance": 0})
    api.put(f"/retailers/{party['id']}/active", {"active": False})
    assert party["id"] not in [p["id"] for p in api.get("/retailers")]
    assert party["id"] in [p["id"] for p in api.get("/retailers", params={"inactive": True})]


def test_opening_cash_is_corrected_not_rewritten(api, setup, mongo):
    opening = api.get("/payments/opening")
    assert opening["locked"]  # real entries exist by now
    before = api.get("/payments/balances")
    api.put("/payments/opening", {"cash": opening["cash"] + 250 * R, "gpay": opening["gpay"]})
    assert api.get("/payments/opening")["cash"] == opening["cash"] + 250 * R
    assert api.get("/payments/balances")["cash"] == before["cash"] + 250 * R
    assert mongo.payments.find_one({"id": "opening-cash"})["amount"] == 5000 * R  # first entry untouched


def test_damaged_has_company_and_backup_export(api, setup):
    part = api.post("/catalog/stock", {"company": "Realme", "model_name": "C55", "part_type": "battery", "mark": "Ticon",
                                       "count": 1, "unit_cost": 100 * R})
    dmg = api.post("/damaged", {"stock_id": part["id"], "qty": 1, "reason": "swollen"})
    assert dmg["company"] == "Realme" and dmg["model_name"] == "C55"
    assert all("company" in d for d in api.get("/damaged"))
    before = api.get("/data/backup-status")
    z = zipfile.ZipFile(io.BytesIO(api.get("/data/export").content))
    names = z.namelist()
    assert "backup/repairs.json" in names and "backup/users.json" not in names and "stock.csv" in names
    after = api.get("/data/backup-status")
    assert after["days"] == 0 and after["last_at"] and after["last_at"] != before["last_at"]


def test_part_name_can_be_fixed(api, setup):
    part = api.post("/catalog/stock", {"company": "Oppo", "model_name": "A7", "part_type": "display", "mark": "Ticn",
                                       "quality": "AAA", "count": 2, "unit_cost": 300 * R})
    api.put("/catalog/prices", {"company": "Oppo", "model_name": "A7", "part_type": "display", "quality": "AAA",
                                "retailer": {"part": 500 * R, "fitting": 100 * R}, "direct": {"part": 700 * R, "fitting": 100 * R}})
    fixed = api.put(f"/catalog/stock/{part['id']}/details", {"company": "Oppo", "model_name": "A78", "mark": "Ticon", "quality": "AAA"})
    assert fixed["label"] == "Oppo A78 Display Ticon AAA" and fixed["count"] == 2 and fixed["avg_cost"] == 300 * R
    assert api.get(f"/catalog/stock/{part['id']}/price")["total"] == 600 * R  # price follows the new name
    names = [p["label"] for p in api.get("/catalog/prices", params={"q": "oppo"})]
    assert names.count("Oppo A78 Display AAA") == 1 and "Oppo A7 Display AAA" not in names  # moved, not duplicated
    other = api.post("/catalog/stock", {"company": "Oppo", "model_name": "A78", "part_type": "display", "mark": "Mercury", "quality": "AAA"})
    clash = api.put(f"/catalog/stock/{other['id']}/details", {"company": "Oppo", "model_name": "A78", "mark": "Ticon", "quality": "AAA"}, expect=400)
    assert "already exists" in clash["detail"]


def test_rename_keeps_price_for_other_marks(api, setup):
    """Two marks share one price. Renaming one copies the price, so the
    other mark keeps its price under the old name."""
    a = api.post("/catalog/stock", {"company": "Realme", "model_name": "C5", "part_type": "display", "mark": "Ticon", "quality": "AAA"})
    b = api.post("/catalog/stock", {"company": "Realme", "model_name": "C5", "part_type": "display", "mark": "Mercury", "quality": "AAA"})
    api.put("/catalog/prices", {"company": "Realme", "model_name": "C5", "part_type": "display", "quality": "AAA",
                                "retailer": {"part": 400 * R, "fitting": 100 * R}, "direct": {"part": 600 * R, "fitting": 100 * R}})
    api.put(f"/catalog/stock/{a['id']}/details", {"company": "Realme", "model_name": "C55", "mark": "Ticon", "quality": "AAA"})
    names = [p["label"] for p in api.get("/catalog/prices", params={"q": "realme"})]
    assert sorted(names) == ["Realme C5 Display AAA", "Realme C55 Display AAA"]
    assert api.get(f"/catalog/stock/{b['id']}/price")["total"] == 500 * R
    assert api.get(f"/catalog/stock/{a['id']}/price")["total"] == 500 * R


def test_bill_keeps_the_balance_of_its_own_day(api, setup):
    part = api.post("/catalog/stock", {"company": "Oppo", "model_name": "F3", "part_type": "middle"})
    api.post("/purchases", {"supplier_id": setup["supplier"]["id"], "lines": [{"stock_id": part["id"], "qty": 2, "cost": 50 * R}]})
    retailer = setup["retailer"]["id"]
    first = api.post("/sales", {"retailer_id": retailer, "lines": [{"stock_id": part["id"], "qty": 1, "rate": 80 * R}]})
    then = api.get(f"/retailers/{retailer}")["balance"]
    api.post("/sales", {"retailer_id": retailer, "lines": [{"stock_id": part["id"], "qty": 1, "rate": 80 * R}]})
    assert api.get(f"/sales/{first['id']}")["balance_after"] == then          # not today's bigger balance
    assert api.get(f"/retailers/{retailer}")["balance"] == then + 80 * R


def test_undo_delivery_reverses_bill_and_money(api, setup):
    retailer = setup["retailer"]["id"]
    before = api.get(f"/retailers/{retailer}")["balance"]
    rep = api.post("/repairs", {"customer_type": "retailer", "retailer_id": retailer, "phone_model": "A5", "problem": "x"})
    api.post(f"/repairs/{rep['id']}/deliver", {"final_amount": 500 * R, "paid_now": 200 * R, "mode": "cash"})
    assert api.get(f"/retailers/{retailer}")["balance"] == before + 300 * R
    back = api.post(f"/repairs/{rep['id']}/undo-delivery")
    assert back["status"] == "ready" and back["total"] == 0 and back["history"][-1]["text"] == "Delivery undone"
    assert api.get(f"/retailers/{retailer}")["balance"] == before
    api.post(f"/repairs/{rep['id']}/undo-delivery", expect=400)           # only once
    api.post(f"/repairs/{rep['id']}/deliver", {"final_amount": 450 * R, "paid_now": 0})   # deliver again, right amount
    assert api.get(f"/retailers/{retailer}")["balance"] == before + 450 * R
    free = api.post("/repairs", {"customer_type": "direct", "customer_name": "Zero", "phone_model": "A5", "problem": "x"})
    api.post(f"/repairs/{free['id']}/deliver", {"final_amount": 0, "paid_now": 0})
    assert api.post(f"/repairs/{free['id']}/undo-delivery")["status"] == "ready"   # nothing to reverse is fine


def test_totals_come_from_the_server_not_the_loaded_page(api, setup):
    retailer = setup["retailer"]["id"]
    sales = api.get(f"/sales?retailer_id={retailer}&limit=1000")
    active = [s for s in sales if s["status"] != "cancelled"]
    totals = api.get(f"/sales/totals?retailer_id={retailer}")
    assert totals == {"count": len(active), "total": sum(s["total"] for s in active)}
    assert api.get(f"/sales/totals?retailer_id={retailer}&status=cancelled") == {"count": 0, "total": 0}
    assert len(api.get(f"/sales?retailer_id={retailer}&limit=1")) == 1
    first = api.get(f"/retailers/{retailer}/ledger?limit=1")
    lines = api.get(f"/retailers/{retailer}/ledger?limit=2000")["lines"]
    live = [l for l in lines if not l.get("reversal") and not l.get("reversed")]
    kinds = first["summary"]["kinds"]
    assert kinds["sale"]["count"] == len([l for l in live if l["kind"] == "sale"])
    assert len(first["lines"]) == 1 and "summary" not in api.get(f"/retailers/{retailer}/ledger?skip=1&limit=1")
    summary = api.get("/payments/summary")
    pays = api.get(f"/payments?date_from={summary['date_from']}&date_to={summary['date_to']}&limit=2000")
    went = sum(p["amount"] for p in pays if p["direction"] == "out" and not p.get("reversed") and not p.get("reversal_of")
               and p["purpose"] not in ("transfer", "opening", "opening_fix"))
    assert sum(o["amount"] for o in summary["out_by"]) == went


def test_low_audit_checks(api, client, setup, mongo):
    # L1: a bad date is a clear message, not a server crash
    api.get("/payments/summary?date_from=abc", expect=400)
    # L2: amounts and quantities too big to store are refused
    api.post("/payments/expense", expect=422, json={"category": "Others", "amount": 10**20, "mode": "cash"})
    api.post("/sales", expect=422, json={"retailer_id": setup["retailer"]["id"], "lines": [{"stock_id": setup["display"]["id"], "qty": 10**9, "rate": 1}]})
    # L3: no new bills or repairs for an inactive retailer
    gone = api.post("/retailers", {"name": "Closed Shop"})
    api.put(f"/retailers/{gone['id']}/active", {"active": False})
    api.post("/sales", expect=400, json={"retailer_id": gone["id"], "lines": [{"stock_id": setup["display"]["id"], "qty": 1, "rate": 1}]})
    api.post("/repairs", expect=400, json={"customer_type": "retailer", "retailer_id": gone["id"], "phone_model": "x", "problem": "x"})
    # L4: API documentation pages are off
    assert client.get("/docs").status_code == 404 and client.get("/api/v1/openapi.json").status_code == 404
    # L6: found pieces of a part at 0 stock are valued at the last cost paid
    part = api.post("/catalog/stock", {"company": "Oppo", "model_name": "A9", "part_type": "middle", "count": 1, "unit_cost": 40 * R})
    api.post(f"/catalog/stock/{part['id']}/adjust", {"qty": -1})
    found = api.post(f"/catalog/stock/{part['id']}/adjust", {"qty": 2})
    assert found["count"] == 2 and found["total_cost"] == 80 * R
    never = api.post("/catalog/stock", {"company": "Oppo", "model_name": "A9", "part_type": "battery"})
    api.post(f"/catalog/stock/{never['id']}/adjust", expect=400, json={"qty": 1})
    assert api.post(f"/catalog/stock/{never['id']}/adjust", {"qty": 1, "unit_cost": 30 * R})["total_cost"] == 30 * R
    # L9: the database itself refuses a second retailer with the same name
    assert any(ix.get("unique") and "name_key" in ix["key"] for ix in mongo.retailers.list_indexes())


def test_adding_an_existing_part_again_does_not_double_its_count(api):
    first = api.post("/catalog/stock", {"company": "Moto", "model_name": "G5", "part_type": "display", "count": 3, "unit_cost": 500 * R})
    again = api.post("/catalog/stock", expect=400, json={"company": "moto", "model_name": "g5", "part_type": "display", "count": 3, "unit_cost": 500 * R})
    assert "already in stock" in again["detail"]
    picked = api.post("/catalog/stock", {"company": "Moto", "model_name": "G5", "part_type": "display"})   # no pieces: just picks it
    assert picked["id"] == first["id"] and picked["count"] == 3
