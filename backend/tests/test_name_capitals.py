"""oppo, Oppo and OPPO are one name: typed in any way when a part is added, and
put right everywhere when only the capitals are changed in Edit name."""
import io

R = 100  # one rupee in paise


def add(api, company, model, mark="", quality="", count=0, cost=0, part_type="display"):
    return api.post("/catalog/stock", {"company": company, "model_name": model, "part_type": part_type, "mark": mark,
                                       "quality": quality, "count": count, "unit_cost": cost * R})


def rename(api, part, **changes):
    now = {"company": part["company"], "model_name": part["model_name"], "mark": part["mark"], "quality": part["quality"]}
    return api.put(f"/catalog/stock/{part['id']}/details", {**now, **changes})


def set_price(api, company, model, quality, amount):
    side = {"part": amount * R, "fitting": 0}
    return api.put("/catalog/prices", {"company": company, "model_name": model, "part_type": "display", "quality": quality,
                                       "retailer": side, "direct": side})


def labels(api, q):
    return [r["label"] for r in api.get("/catalog/stock", params={"q": q})]


def spellings(api, field, word):
    return [n for n in api.get("/catalog/meta")[field] if n.lower() == word]


def test_a_known_name_keeps_its_spelling(api):
    add(api, "Lava", "Blaze 1", "Kingston", "Incell")
    assert add(api, "LAVA", "Blaze 2", "kingston", "incell")["label"] == "Lava Blaze 2 Display Kingston Incell"
    many = api.post("/catalog/stock/many", {"company": "lava", "model_name": "Blaze 3", "part_type": "display",
                                            "lines": [{"mark": "KINGSTON", "quality": "INCELL"}, {"mark": "Zed", "quality": "incell"},
                                                      {"mark": "zed", "quality": "Soft"}]})
    assert [r["label"] for r in many] == ["Lava Blaze 3 Display Kingston Incell", "Lava Blaze 3 Display Zed Incell", "Lava Blaze 3 Display Zed Soft"]
    assert set_price(api, "lava", "blaze 1", "INCELL", 900)["label"] == "Lava Blaze 1 Display Incell"
    assert spellings(api, "companies", "lava") == ["Lava"]
    assert spellings(api, "marks", "kingston") == ["Kingston"]
    assert spellings(api, "qualities", "incell") == ["Incell"]


def test_csv_import_too(api):
    text = "category,company,model,mark,quality,count,cost_price,low_limit\ndisplay,LAVA,Blaze 9,kingston,incell,2,100,0\n"
    done = api.post("/data/import/stock", files={"file": ("s.csv", io.BytesIO(text.encode()), "text/csv")})
    assert done["saved"] == 1
    assert labels(api, "blaze 9") == ["Lava Blaze 9 Display Kingston Incell"]


def test_capitals_of_a_company_and_model_are_really_saved(api):
    a = add(api, "itel", "a70", "Mk1", "Q1", count=3, cost=500)
    b = add(api, "itel", "a70", "Mk2", "Q1")
    other = add(api, "itel", "p55", "Mk1", "Q1")
    set_price(api, "itel", "a70", "Q1", 800)
    fixed = rename(api, a, company="Itel", model_name="A70")
    assert fixed["label"] == "Itel A70 Display Mk1 Q1" and fixed["id"] == a["id"]
    assert fixed["count"] == 3 and fixed["avg_cost"] == 500 * R
    assert labels(api, "itel") == ["Itel A70 Display Mk1 Q1", "Itel A70 Display Mk2 Q1", "Itel p55 Display Mk1 Q1"]
    assert [p["label"] for p in api.get("/catalog/prices", params={"q": "itel"})] == ["Itel A70 Display Q1"]
    assert api.get(f"/catalog/stock/{b['id']}/price")["total"] == 800 * R
    assert [m["name"] for m in api.get("/catalog/models", params={"company": "itel"})] == ["Itel A70", "Itel p55"]
    assert spellings(api, "companies", "itel") == ["Itel"]
    assert api.get(f"/catalog/stock/{other['id']}")["company"] == "Itel"


def test_capitals_of_a_mark_and_quality_are_put_right_on_every_part(api):
    a = add(api, "Nokia", "G1", "wonder", "gold x")
    add(api, "Nokia", "G2", "wonder", "gold x")
    add(api, "Nokia", "G3", "wonder", part_type="battery")
    add(api, "Nokia", "G4", "wonderful", "gold xl")  # another word, stays
    set_price(api, "Nokia", "G2", "gold x", 700)
    rename(api, a, mark="Wonder", quality="Gold X")
    assert labels(api, "nokia") == ["Nokia G1 Display Wonder Gold X", "Nokia G2 Display Wonder Gold X", "Nokia G3 Battery Wonder",
                                    "Nokia G4 Display wonderful gold xl"]
    assert [p["label"] for p in api.get("/catalog/prices", params={"q": "nokia"})] == ["Nokia G2 Display Gold X"]


def test_old_mixed_spellings_are_joined(api, mongo):
    """Parts saved before this rule can have both spellings."""
    a = add(api, "Honor", "X1", "Spark", "Q9")
    b = add(api, "Honor", "X2", "Spark", "Q9")
    mongo.stock.update_one({"id": a["id"]}, {"$set": {"mark": "spark", "label": "Honor X1 Display spark Q9"}})
    assert spellings(api, "marks", "spark") == ["spark"]  # offered once
    # another change on a part never turns its own good spelling round
    assert rename(api, b, quality="Q10")["label"] == "Honor X2 Display Spark Q10"
    a = api.get(f"/catalog/stock/{a['id']}")
    rename(api, a, mark="Spark")
    assert labels(api, "honor") == ["Honor X1 Display Spark Q9", "Honor X2 Display Spark Q10"]


def test_capitals_and_a_new_name_in_one_save(api):
    a = add(api, "zte", "blade 1", "Mk1", "Q1", count=1, cost=100)
    b = add(api, "zte", "blade 1", "Mk2", "Q1")
    moved = rename(api, a, company="ZTE", model_name="Blade 2")
    assert moved["label"] == "ZTE Blade 2 Display Mk1 Q1" and moved["count"] == 1
    assert api.get(f"/catalog/stock/{b['id']}")["label"] == "ZTE blade 1 Display Mk2 Q1"
    # to another company: the model it leaves keeps its own capitals
    c = rename(api, moved, company="Meizu", model_name="BLADE 2")
    assert c["label"] == "Meizu BLADE 2 Display Mk1 Q1"
    # refused when the part is there already, and then no capitals change either
    d = add(api, "ZTE", "blade 1", "Mk3", "Q1")
    api.put(f"/catalog/stock/{d['id']}/details", {"company": "Zte", "model_name": "BLADE 1", "mark": "mk2", "quality": "Q1"}, expect=400)
    assert api.get(f"/catalog/stock/{b['id']}")["label"] == "ZTE blade 1 Display Mk2 Q1"


def test_lists_sort_without_looking_at_capitals(api):
    for company, model in (("sortB", "2"), ("SortA", "1"), ("SORTC", "3")):
        add(api, company, model, part_type="middle")
    assert labels(api, "sort") == ["SortA 1 Middle", "sortB 2 Middle", "SORTC 3 Middle"]


def test_a_report_has_one_line_for_a_mark(api, mongo):
    a = add(api, "Honor", "X5", "Rep", count=1, cost=100, part_type="battery")
    add(api, "Honor", "X6", "Rep", count=2, cost=100, part_type="battery")
    mongo.stock.update_one({"id": a["id"]}, {"$set": {"mark": "rep"}})
    battery = next(p for p in api.get("/reports/stock-value")["part_types"] if p["part_type"] == "battery")
    assert [(m["count"], m["value"]) for m in battery["marks"] if m["mark"].lower() == "rep"] == [(3, 300 * R)]
