"""Minimal audit trail for logins and settings/permission changes -- product
stock already has an equivalent (inventory_audit); this covers the other
gap: nothing recorded who logged in or who changed a user's permissions or
the shop profile."""
import uuid
from datetime import datetime, timezone
from app.db.session import db_manager


async def log_audit_event(action: str, actor: str, details: str = "") -> None:
    if db_manager.db is None:
        return
    try:
        await db_manager.db.audit_log.insert_one({
            "id": str(uuid.uuid4()),
            "action": action,
            "actor": actor,
            "details": details,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
    except Exception:
        # Audit logging is best-effort -- never let a logging failure break
        # the actual login/settings-change request it's attached to.
        pass
