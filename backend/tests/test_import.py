"""Import from CSV: what it saves for each row and what it answers. The checks of
every row are in test_flows.py."""


def send_file(api, kind, raw, **kw):
    return api.post(f"/data/import/{kind}", files={"file": ("f.csv", raw, "text/csv")}, **kw)


def test_csv_import_says_what_came_in(api, mongo):
    head = "category,company,model,mark,quality,count,cost_price,low_limit\n"
    rows = [f"Display,Importco,Model {i // 2},{'Mercury' if i % 2 else 'Ticon'},AAA,{i % 4},650.50,1" for i in range(300)]
    before = {"models": mongo.phone_models.count_documents({}), "lines": mongo.stock_history.count_documents({})}
    res = send_file(api, "stock", head + "\n".join(rows))
    pieces = sum(i % 4 for i in range(300))
    assert res == {"saved": 300, "errors": [], "pieces": pieces, "value": pieces * 65050}
    assert mongo.phone_models.count_documents({}) == before["models"] + 150  # two marks, one model
    assert mongo.stock_history.count_documents({}) == before["lines"] + 225  # none for a part without pieces
    part = mongo.stock.find_one({"label": "Importco Model 1 Display Mercury AAA"})
    line = mongo.stock_history.find_one({"stock_id": part["id"]})
    assert (part["count"], part["total_cost"], part["low_limit"]) == (3, 3 * 65050, 1)
    assert (line["qty"], line["cost"], line["count_after"], line["reason"]) == (3, 3 * 65050, 3, "import")
    again = send_file(api, "stock", head + "\n".join(rows))
    assert again["saved"] == 0 and len(again["errors"]) == 50 and again["error_count"] == 300


def test_csv_import_opening_balances(api, mongo):
    res = send_file(api, "suppliers", "name,mobile,address,opening_balance\nImport One,98,Surat,1200.50\nImport Two,,,0\n")
    assert res == {"saved": 2, "errors": []}
    one = mongo.suppliers.find_one({"name": "Import One"})
    lines = list(mongo.ledger_lines.find({"party_id": one["id"]}))
    assert one["balance"] == one["opening_balance"] == 120050
    assert [(line["kind"], line["amount"], line["balance_after"]) for line in lines] == [("opening", 120050, 120050)]
    assert mongo.ledger_lines.count_documents({"party_name": "Import Two"}) == 0
    twice = send_file(api, "suppliers", "name,mobile,address,opening_balance\nImport Three,,,1\nimport  three,,,1\n")
    assert twice["saved"] == 0 and twice["errors"] == ["Row 3: import three already exists"]


def test_excel_file_is_explained(api):
    for start in (b"PK\x03\x04rest", b"\xd0\xcf\x11\xe0rest"):
        assert "Excel file" in send_file(api, "stock", start, expect=400)["detail"]
