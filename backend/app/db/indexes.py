"""Every MongoDB index the app needs. Created at startup (see session.py)."""

# (collection, keys, options). Every collection uses a UUID `id` field as its
# primary key, so each gets a unique index on it.
INDEXES = [
    ("users", "id", {"unique": True}),
    ("users", "username", {"unique": True}),
    # Saves already done, by the app's request id (kept 2 days): stops a retried save being saved twice.
    ("request_ids", "at", {"expireAfterSeconds": 2 * 24 * 3600}),
    # Wrong passwords per account + device; removed when the lock ends.
    ("login_failures", "expires_at", {"expireAfterSeconds": 0}),
    ("categories", "key", {"unique": True}),
    ("phone_models", "id", {"unique": True}),
    ("phone_models", "key", {"unique": True}),
    ("stock", "id", {"unique": True}),
    ("stock", "key", {"unique": True}),  # model + part type + mark + quality
    ("stock", [("model_key", 1), ("part_type", 1)], {}),
    ("stock", [("company_key", 1)], {}),
    ("prices", "id", {"unique": True}),
    ("prices", "key", {"unique": True}),  # model + part type + quality
    ("retailers", "id", {"unique": True}),
    ("suppliers", "id", {"unique": True}),
    # One name per retailer / supplier, even if two saves arrive at the same moment.
    ("retailers", "name_key", {"unique": True}),
    ("suppliers", "name_key", {"unique": True}),
    ("ledger_lines", "id", {"unique": True}),
    ("ledger_lines", [("party_id", 1), ("created_at", 1)], {}),
    ("ledger_lines", [("ref_type", 1), ("ref_id", 1)], {}),
    ("payments", "id", {"unique": True}),
    ("payments", [("date", 1), ("mode", 1)], {}),
    ("payments", [("ref_type", 1), ("ref_id", 1)], {}),
    ("stock_history", "id", {"unique": True}),
    ("stock_history", [("stock_id", 1), ("created_at", 1)], {}),
    ("stock_history", [("ref_type", 1), ("ref_id", 1)], {}),
    ("repairs", "id", {"unique": True}),
    ("repairs", "token", {"unique": True}),
    ("repairs", [("status", 1), ("created_at", -1)], {}),
    ("sales", "id", {"unique": True}),
    ("sales", [("retailer_id", 1), ("created_at", -1)], {}),
    ("purchases", "id", {"unique": True}),
    ("purchases", [("supplier_id", 1), ("created_at", -1)], {}),
    ("damaged_parts", "id", {"unique": True}),
    ("damaged_parts", [("state", 1), ("created_at", -1)], {}),
]
