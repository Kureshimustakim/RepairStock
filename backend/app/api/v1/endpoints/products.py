from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from app.api import deps
from app.db.session import db_manager
from app.core import security
from app.core.config import settings
from app.models.product import Product, ProductCreate
from app.models.user import User
from datetime import datetime, timezone
import io
import os
import re
import uuid
import logging
import pandas as pd

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/", response_model=Product)
async def create_product(
    product_input: ProductCreate, current_user: User = Depends(deps.get_staff_or_admin_user)
):
    existing = await db_manager.db.products.find_one({"sku": product_input.sku}, {"_id": 0, "name": 1})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A product with this SKU already exists ({existing.get('name')})",
        )
    product_data = product_input.model_dump()
    if not product_data.get("id"):
        product_data.pop("id", None)
    product_obj = Product(**product_data)
    doc = product_obj.model_dump()
    await db_manager.db.products.insert_one(doc)
    return product_obj

def _build_product_query(search: Optional[str], category: Optional[str], stock_filter: Optional[str]) -> dict:
    query = {}
    if search:
        # re.escape so metacharacters in a typed search (e.g. "iPhone 12+")
        # match literally instead of being interpreted as regex syntax.
        pattern = re.escape(security.sanitize_input(search, max_length=200))
        query["$or"] = [
            {"name": {"$regex": pattern, "$options": "i"}},
            {"sku": {"$regex": pattern, "$options": "i"}},
            {"serial_number": {"$regex": pattern, "$options": "i"}},
            {"barcode": {"$regex": pattern, "$options": "i"}},
        ]
    if category and category != "all":
        query["category"] = category
    if stock_filter == "low":
        query["$expr"] = {"$lte": ["$current_stock", "$min_stock_level"]}
    elif stock_filter == "out":
        query["current_stock"] = 0
    return query


@router.get("/", response_model=List[Product])
async def get_products(
    skip: int = 0,
    # Defaults to the same 1000-doc ceiling the unpaginated endpoint always
    # had, so existing full-catalog callers (POS product picker, repair parts
    # picker, purchase item picker) that call this with no params keep
    # getting the whole catalog unchanged. Only the paginated Products page
    # passes an explicit limit=50.
    limit: int = 1000,
    search: Optional[str] = None,
    category: Optional[str] = None,
    stock_filter: Optional[str] = None,
    current_user: User = Depends(deps.get_current_user),
):
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    query = _build_product_query(search, category, stock_filter)
    products = (
        await db_manager.db.products.find(query, {"_id": 0})
        .sort([("name", 1), ("id", 1)])
        .skip(skip)
        .limit(limit)
        .to_list(limit)
    )
    return products


@router.get("/categories")
async def get_product_categories(current_user: User = Depends(deps.get_current_user)):
    """Distinct category list for the filter dropdown -- kept in sync with
    paginated products without needing the full catalog loaded client-side."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    categories = await db_manager.db.products.distinct("category")
    return sorted(c for c in categories if c)

@router.get("/retailer", response_model=List[Product])
async def get_retailer_products(current_user: User = Depends(deps.get_retailer_user)):
    """Retailer-specific product catalog showing wholesale prices"""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )
    
    products = await db_manager.db.products.find({}, {"_id": 0}).to_list(1000)
    
    retailer_products = []
    for product in products:
        if product.get("wholesale_price") or product.get("retail_price"):
            retailer_products.append(product)
    
    return retailer_products

@router.get("/low-stock/alert", response_model=List[Product])
async def get_low_stock_products(current_user: User = Depends(deps.get_current_user)):
    products = await db_manager.db.products.find({}, {"_id": 0}).to_list(1000)
    low_stock = [p for p in products if p["current_stock"] <= p["min_stock_level"]]
    return low_stock

@router.get("/{product_id}", response_model=Product)
async def get_product(product_id: str, current_user: User = Depends(deps.get_current_user)):
    sanitized_id = security.sanitize_input(product_id, max_length=100)
    query = security.sanitize_mongodb_query({"id": sanitized_id})
    product = await db_manager.db.products.find_one(query, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return Product(**product)

_PRICE_FIELDS = ("cost_price", "retail_price", "wholesale_price")


@router.put("/{product_id}", response_model=Product)
async def update_product(
    product_id: str,
    product_input: ProductCreate,
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    existing = await db_manager.db.products.find_one({"id": product_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Product not found")

    doc = product_input.model_dump()
    doc.pop("id", None)
    doc["updated_at"] = datetime.now(timezone.utc).isoformat()

    if any(existing.get(f) != doc.get(f) for f in _PRICE_FIELDS):
        await db_manager.db.product_price_history.insert_one({
            "id": str(uuid.uuid4()),
            "product_id": product_id,
            "product_name": existing.get("name"),
            "old_cost_price": existing.get("cost_price"),
            "new_cost_price": doc.get("cost_price"),
            "old_retail_price": existing.get("retail_price"),
            "new_retail_price": doc.get("retail_price"),
            "old_wholesale_price": existing.get("wholesale_price"),
            "new_wholesale_price": doc.get("wholesale_price"),
            "changed_by": current_user.username,
            "created_at": doc["updated_at"],
        })

    result = await db_manager.db.products.update_one({"id": product_id}, {"$set": doc})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    updated = await db_manager.db.products.find_one({"id": product_id}, {"_id": 0})
    return Product(**updated)

@router.delete("/{product_id}")
async def delete_product(product_id: str, current_user: User = Depends(deps.get_admin_user)):
    result = await db_manager.db.products.delete_one({"id": product_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"message": "Product deleted successfully"}


from pydantic import BaseModel
from typing import Optional as OptionalType

class StockAdjustment(BaseModel):
    quantity: int  # positive = add, negative = remove
    reason: str  # Damaged, Lost, Correction, Opening Stock, Found, Other
    notes: OptionalType[str] = None
    brand: OptionalType[str] = None  # e.g. "Mercury", "FLYCDI" -- only meaningful when adding stock


@router.post("/{product_id}/adjust-stock")
async def adjust_stock(
    product_id: str,
    adjustment: StockAdjustment,
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    """Adjust stock with audit trail. Positive = add, Negative = remove."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    product = await db_manager.db.products.find_one({"id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    new_stock = product.get("current_stock", 0) + adjustment.quantity
    if new_stock < 0:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot reduce stock below 0. Current: {product.get('current_stock', 0)}, Adjustment: {adjustment.quantity}"
        )

    await db_manager.db.products.update_one(
        {"id": product_id},
        {"$set": {"current_stock": new_stock, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )

    # Record in audit trail
    audit_record = {
        "event": "stock_adjustment",
        "product_id": product_id,
        "product_name": product.get("name"),
        "old_stock": product.get("current_stock", 0),
        "new_stock": new_stock,
        "quantity": adjustment.quantity,
        "reason": adjustment.reason,
        "notes": adjustment.notes,
        "brand": adjustment.brand,
        "created_by": current_user.username,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db_manager.db.inventory_audit.insert_one(audit_record)

    return {
        "message": f"Stock adjusted: {product.get('current_stock', 0)} → {new_stock}",
        "product_id": product_id,
        "old_stock": product.get("current_stock", 0),
        "new_stock": new_stock,
        "reason": adjustment.reason,
    }


@router.get("/{product_id}/stock-history")
async def get_stock_history(
    product_id: str,
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    """Get stock movement history for a product."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    history = await db_manager.db.inventory_audit.find(
        {"product_id": product_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)

    return history


@router.get("/{product_id}/price-history")
async def get_price_history(
    product_id: str,
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    """Get price change history for a product."""
    if db_manager.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection not available",
        )

    history = await db_manager.db.product_price_history.find(
        {"product_id": product_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)

    return history


# Maps a normalized (lowercased, trimmed) column header to the Product field
# it fills. "stock"/"min stock level" map to the DB's current_stock/
# min_stock_level names since the spreadsheet uses friendlier labels.
_IMPORT_COLUMNS = {
    "name": "name",
    "sku": "sku",
    "category": "category",
    "quality": "quality",
    "cost price": "cost_price",
    "retail price": "retail_price",
    "wholesale price": "wholesale_price",
    "stock": "current_stock",
    "min stock level": "min_stock_level",
    "supplier name": "supplier_name",
    "description": "description",
}
_NUMERIC_FLOAT_FIELDS = {"cost_price", "retail_price", "wholesale_price"}
_NUMERIC_INT_FIELDS = {"current_stock", "min_stock_level"}

# Mirrors frontend/src/features/products/utils/generateSku.js so a row
# imported without a SKU column gets one formatted the same way as a
# manually-added product's auto-generated SKU.
_QUALITY_CODES = {
    "Original": "ORG",
    "OEM": "OEM",
    "AAA": "AAA",
    "Aftermarket": "AFT",
    "Refurbished": "REF",
}


def _generate_sku(category, name, quality):
    cat_code = re.sub(r"[^A-Z]", "", (category or "").upper())[:3]
    # Splits into letters-before-the-first-digit-run / digit-run / letters
    # right after it, so model variants that only differ by a trailing
    # word (S24 vs S24 Plus vs S24 Ultra) don't all collapse to the same
    # code -- the first 2 letters of that trailing word are kept.
    stripped_name = re.sub(r"[^A-Z0-9]", "", (name or "").upper())
    name_match = re.match(r"^([A-Z]*)(\d+)?([A-Z]*)", stripped_name)
    prefix_letters, digits, suffix_letters = name_match.groups() if name_match else ("", None, "")
    nm_code = (prefix_letters or "")[:3] + (digits or "") + ((suffix_letters or "")[:2] if digits else "")
    if not cat_code or not nm_code:
        return None
    qual_code = _QUALITY_CODES.get(quality) if quality and quality != "none" else None
    return "-".join(p for p in [cat_code, nm_code, qual_code] if p)


def _cell(row, field_by_column, field):
    """Reads one field out of a pandas row via the header->field map, treating
    blank/NaN cells as absent (None) rather than empty strings/zeros."""
    column = next((c for c, f in field_by_column.items() if f == field), None)
    if column is None or column not in row.index:
        return None
    value = row[column]
    if pd.isna(value):
        return None
    if isinstance(value, str):
        value = value.strip()
        return value if value else None
    return value


@router.post("/bulk-import")
async def bulk_import_products(
    file: UploadFile = File(...),
    current_user: User = Depends(deps.get_staff_or_admin_user),
):
    """Create/update products in bulk from an uploaded CSV or Excel file.
    A row whose SKU matches an existing product updates only the columns
    that are actually filled in (blank cells leave existing data alone,
    Stock is a straight replacement); a row with an unrecognized SKU creates
    a new product, requiring name/category/cost price/retail price."""
    if db_manager.db is None:
        raise HTTPException(status_code=503, detail="Database connection not available")

    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in [".csv", ".xlsx"]:
        raise HTTPException(status_code=400, detail="Only .csv and .xlsx files are supported.")

    contents = await file.read()
    max_size_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(contents) > max_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File too large. Max upload size is {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    try:
        if ext == ".csv":
            df = pd.read_csv(io.BytesIO(contents))
        else:
            df = pd.read_excel(io.BytesIO(contents), engine="openpyxl")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read file: {e}")

    field_by_column = {}
    for column in df.columns:
        normalized = str(column).strip().lower()
        if normalized in _IMPORT_COLUMNS:
            field_by_column[column] = _IMPORT_COLUMNS[normalized]

    existing_products = await db_manager.db.products.find({}, {"_id": 0}).to_list(10000)
    sku_index = {p["sku"]: p for p in existing_products if p.get("sku")}
    # Only used as a fallback when a row has no SKU -- lets such a row match
    # an already-existing product by name instead of always generating a
    # fresh SKU and creating a duplicate every time the same product is
    # re-imported without one.
    name_index = {p["name"].strip().lower(): p for p in existing_products if p.get("name") and p.get("sku")}
    supplier_cache: dict = {}

    async def resolve_supplier(name: str):
        key = name.strip().lower()
        if key in supplier_cache:
            return supplier_cache[key]
        doc = await db_manager.db.suppliers.find_one(
            {"name": {"$regex": f"^{re.escape(name.strip())}$", "$options": "i"}}, {"_id": 0}
        )
        supplier_cache[key] = doc["id"] if doc else None
        return supplier_cache[key]

    created, updated = 0, 0
    errors, warnings = [], []
    now = datetime.now(timezone.utc).isoformat()

    for idx, row in df.iterrows():
        row_num = idx + 2  # header is row 1, so first data row is row 2
        sku = _cell(row, field_by_column, "sku")

        try:
            fields = {f: _cell(row, field_by_column, f) for f in set(_IMPORT_COLUMNS.values()) if f != "sku"}
            for f in _NUMERIC_FLOAT_FIELDS:
                if fields.get(f) is not None:
                    fields[f] = float(fields[f])
            for f in _NUMERIC_INT_FIELDS:
                if fields.get(f) is not None:
                    fields[f] = int(fields[f])

            if not sku:
                # No SKU column/value -- first try to match an existing
                # product by name (so re-importing the same product without
                # a SKU updates it instead of creating a duplicate), and
                # only generate a fresh SKU if nothing matches.
                name_key = (fields.get("name") or "").strip().lower()
                existing_by_name = name_index.get(name_key) if name_key else None
                if existing_by_name:
                    sku = existing_by_name["sku"]
                else:
                    generated = _generate_sku(fields.get("category"), fields.get("name"), fields.get("quality"))
                    if not generated:
                        errors.append({"row": row_num, "sku": None, "reason": "SKU is required (or fill in Name and Category so one can be generated)"})
                        continue
                    sku = generated
                    suffix = 2
                    while sku in sku_index:
                        sku = f"{generated}-{suffix}"
                        suffix += 1

            supplier_id = None
            if fields.get("supplier_name"):
                supplier_id = await resolve_supplier(fields["supplier_name"])
                if supplier_id is None:
                    warnings.append({"row": row_num, "sku": sku, "reason": f"Supplier '{fields['supplier_name']}' not found"})
            fields.pop("supplier_name", None)

            if sku in sku_index:
                update_doc = {k: v for k, v in fields.items() if v is not None}
                if supplier_id is not None:
                    update_doc["supplier_id"] = supplier_id
                if update_doc:
                    update_doc["updated_at"] = now
                    await db_manager.db.products.update_one({"sku": sku}, {"$set": update_doc})
                    sku_index[sku].update(update_doc)
                updated += 1
            else:
                missing = [f for f in ("name", "category", "cost_price", "retail_price") if fields.get(f) is None]
                if missing:
                    errors.append({"row": row_num, "sku": sku, "reason": f"Missing required field(s): {', '.join(missing)}"})
                    continue
                new_doc = {
                    "id": str(uuid.uuid4()),
                    "name": fields["name"],
                    "category": fields["category"],
                    "sku": sku,
                    "description": fields.get("description"),
                    "cost_price": fields["cost_price"],
                    "retail_price": fields["retail_price"],
                    "wholesale_price": fields.get("wholesale_price"),
                    "quality": fields.get("quality"),
                    "image_url": None,
                    "current_stock": fields.get("current_stock") or 0,
                    "min_stock_level": fields.get("min_stock_level") or 5,
                    "supplier_id": supplier_id,
                    "created_at": now,
                    "updated_at": now,
                }
                await db_manager.db.products.insert_one(dict(new_doc))
                sku_index[sku] = new_doc
                name_index[new_doc["name"].strip().lower()] = new_doc
                created += 1
        except Exception as e:
            errors.append({"row": row_num, "sku": sku, "reason": str(e)})

    return {"created": created, "updated": updated, "errors": errors, "warnings": warnings}
