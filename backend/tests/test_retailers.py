"""Retailer owner name: saved, changed, shown in the list and found by search."""


def test_owner_name_saved_edited_and_searchable(api):
    shop = api.post("/retailers", {"name": "Krishna Mobile Point", "owner_name": "  Mahesh   Shah ", "mobile": "9811122233"})
    assert shop["owner_name"] == "Mahesh Shah"  # extra spaces tidied

    # Without an owner name it still saves (the field is optional).
    plain = api.post("/retailers", {"name": "Plain Telecom"})
    assert plain["owner_name"] == ""

    # Search finds a retailer by shop name, owner name (any case, part of it) or mobile.
    def found(q):
        return [r["name"] for r in api.get("/retailers", params={"q": q})]
    assert "Krishna Mobile Point" in found("krishna")
    assert "Krishna Mobile Point" in found("mahesh")
    assert "Krishna Mobile Point" in found("SHAH")
    assert "Krishna Mobile Point" in found("98111")
    assert "Krishna Mobile Point" not in found("nobody-like-this")

    # Editing changes the owner name; the list shows it.
    api.put(f"/retailers/{shop['id']}", {"name": "Krishna Mobile Point", "owner_name": "Suresh Shah", "mobile": "9811122233"})
    row = next(r for r in api.get("/retailers") if r["id"] == shop["id"])
    assert row["owner_name"] == "Suresh Shah"
    assert "Krishna Mobile Point" in found("suresh")
    assert "Krishna Mobile Point" not in found("mahesh")

    # The same shop name is still not allowed twice, even with another owner.
    api.post("/retailers", {"name": "Krishna Mobile Point", "owner_name": "Someone Else"}, expect=400)
