import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';

const DB_NAME = 'repairstock_cache';
const sqlite = new SQLiteConnection(CapacitorSQLite);
let db = null;

function isNative() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
}

/**
 * Only initializes on native Android — on plain web (yarn start dev server)
 * the cache/queue is simply unavailable and requests behave exactly as they
 * do today (online-only). Offline behavior can only be tested on-device.
 */
export async function initOfflineCache() {
    if (!isNative()) return;
    try {
        db = await sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);
        await db.open();
        await db.execute(`
            CREATE TABLE IF NOT EXISTS http_cache (
                url TEXT PRIMARY KEY,
                response_json TEXT NOT NULL,
                cached_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS pending_ops (
                op_id TEXT PRIMARY KEY,
                entity TEXT NOT NULL,
                action TEXT NOT NULL,
                entity_id TEXT,
                payload_json TEXT,
                created_at TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                conflict_reason TEXT
            );
        `);
    } catch (error) {
        console.error('Failed to init offline cache:', error);
        db = null;
    }
}

export function isOfflineCacheReady() {
    return !!db;
}

export async function cacheResponse(url, data) {
    if (!db) return;
    try {
        await db.run(
            'INSERT OR REPLACE INTO http_cache (url, response_json, cached_at) VALUES (?, ?, ?)',
            [url, JSON.stringify(data), new Date().toISOString()]
        );
    } catch (error) {
        console.error('Failed to cache response:', error);
    }
}

export async function getCachedResponse(url) {
    if (!db) return null;
    try {
        const result = await db.query('SELECT response_json FROM http_cache WHERE url = ?', [url]);
        const row = result.values?.[0];
        return row ? JSON.parse(row.response_json) : null;
    } catch (error) {
        console.error('Failed to read cache:', error);
        return null;
    }
}

export async function enqueueOperation(op) {
    if (!db) return false;
    try {
        await db.run(
            'INSERT INTO pending_ops (op_id, entity, action, entity_id, payload_json, created_at, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [op.op_id, op.entity, op.action, op.entity_id || null, JSON.stringify(op.payload || {}), new Date().toISOString(), 'pending']
        );
        return true;
    } catch (error) {
        console.error('Failed to enqueue operation:', error);
        return false;
    }
}

export async function getPendingOperations() {
    if (!db) return [];
    try {
        const result = await db.query("SELECT * FROM pending_ops WHERE status = 'pending' ORDER BY created_at ASC");
        return (result.values || []).map((row) => ({
            op_id: row.op_id,
            entity: row.entity,
            action: row.action,
            entity_id: row.entity_id,
            payload: row.payload_json ? JSON.parse(row.payload_json) : {},
        }));
    } catch (error) {
        console.error('Failed to read pending operations:', error);
        return [];
    }
}

export async function getConflictOperations() {
    if (!db) return [];
    try {
        const result = await db.query("SELECT * FROM pending_ops WHERE status = 'conflict' ORDER BY created_at ASC");
        return (result.values || []).map((row) => ({
            op_id: row.op_id,
            entity: row.entity,
            action: row.action,
            entity_id: row.entity_id,
            payload: row.payload_json ? JSON.parse(row.payload_json) : {},
            created_at: row.created_at,
            conflict_reason: row.conflict_reason,
        }));
    } catch (error) {
        console.error('Failed to read conflicted operations:', error);
        return [];
    }
}

export async function countConflictOperations() {
    if (!db) return 0;
    try {
        const result = await db.query("SELECT COUNT(*) as count FROM pending_ops WHERE status = 'conflict'");
        return result.values?.[0]?.count || 0;
    } catch (error) {
        return 0;
    }
}

export async function resetToPending(opId) {
    if (!db) return;
    try {
        await db.run(
            "UPDATE pending_ops SET status = 'pending', conflict_reason = NULL WHERE op_id = ?",
            [opId]
        );
    } catch (error) {
        console.error('Failed to reset operation to pending:', error);
    }
}

export async function removePendingOperation(opId) {
    if (!db) return;
    try {
        await db.run('DELETE FROM pending_ops WHERE op_id = ?', [opId]);
    } catch (error) {
        console.error('Failed to remove pending operation:', error);
    }
}

export async function flagPendingOperation(opId, reason) {
    if (!db) return;
    try {
        await db.run(
            "UPDATE pending_ops SET status = 'conflict', conflict_reason = ? WHERE op_id = ?",
            [reason || null, opId]
        );
    } catch (error) {
        console.error('Failed to flag pending operation:', error);
    }
}

export async function countPendingOperations() {
    if (!db) return 0;
    try {
        const result = await db.query("SELECT COUNT(*) as count FROM pending_ops WHERE status = 'pending'");
        return result.values?.[0]?.count || 0;
    } catch (error) {
        return 0;
    }
}
