import { Network } from '@capacitor/network';
import {
    isOfflineCacheReady,
    getPendingOperations,
    removePendingOperation,
    flagPendingOperation,
    cacheResponse,
} from './offlineCache';

const LAST_PULL_KEY = 'sync_last_pull_at';

// Maps an HTTP method + relative URL to the {entity, action, entity_id}
// shape Phase 1's /api/v1/sync/push expects. Only combinations the backend
// actually supports (see backend/app/api/v1/endpoints/sync.py) are included
// — anything else returns null and the caller falls back to a normal error
// instead of queueing something that would just be rejected later.
const ENTITY_ROUTES = [
    { regex: /^\/products\/?$/, entity: 'product' },
    { regex: /^\/products\/([^/]+)$/, entity: 'product' },
    { regex: /^\/customers\/?$/, entity: 'customer' },
    { regex: /^\/customers\/([^/]+)$/, entity: 'customer' },
    { regex: /^\/suppliers\/?$/, entity: 'supplier' },
    { regex: /^\/suppliers\/([^/]+)$/, entity: 'supplier' },
    { regex: /^\/sales\/?$/, entity: 'sale' },
    { regex: /^\/purchases\/?$/, entity: 'purchase' },
    { regex: /^\/purchases\/([^/]+)$/, entity: 'purchase' },
    { regex: /^\/payments\/?$/, entity: 'payment' },
    { regex: /^\/repair-jobs\/?$/, entity: 'repair' },
    { regex: /^\/repair-jobs\/([^/]+)$/, entity: 'repair' },
];

const METHOD_ACTION = { post: 'create', put: 'update', delete: 'delete' };

// entity -> set of actions the backend's sync/push actually applies
const SUPPORTED_ACTIONS = {
    product: ['create', 'update', 'delete'],
    customer: ['create', 'update', 'delete'],
    supplier: ['create', 'update', 'delete'],
    sale: ['create', 'delete'],
    purchase: ['create', 'update', 'delete'],
    payment: ['create', 'delete'],
    repair: ['create', 'update'],
};

export function mapRequestToOperation(method, url, payload) {
    const action = METHOD_ACTION[String(method).toLowerCase()];
    if (!action) return null;

    for (const route of ENTITY_ROUTES) {
        const match = url.match(route.regex);
        if (!match) continue;
        if (!SUPPORTED_ACTIONS[route.entity]?.includes(action)) return null;
        return {
            entity: route.entity,
            action,
            entity_id: match[1] || undefined,
            payload: payload || {},
        };
    }
    return null;
}

async function pushPendingOperations(axiosInstance) {
    if (!isOfflineCacheReady()) return;
    const ops = await getPendingOperations();
    if (ops.length === 0) return;

    try {
        const res = await axiosInstance.post('/sync/push', {
            operations: ops.map((op) => ({
                op_id: op.op_id,
                entity: op.entity,
                action: op.action,
                entity_id: op.entity_id,
                payload: op.payload,
            })),
        });
        for (const result of res.data.results) {
            if (result.status === 'applied') {
                await removePendingOperation(result.op_id);
            } else {
                await flagPendingOperation(result.op_id, result.reason);
            }
        }
    } catch (error) {
        // Still offline/backend unreachable — leave the queue as-is, retry next time
        console.error('Sync push failed, will retry later:', error.message);
    }
}

async function pullChanges(axiosInstance, queryClient) {
    if (!isOfflineCacheReady()) return;
    const since = localStorage.getItem(LAST_PULL_KEY) || new Date(0).toISOString();

    try {
        const res = await axiosInstance.get('/sync/pull', { params: { since } });
        const { collections, server_time } = res.data;

        const URL_BY_COLLECTION = {
            products: '/products',
            customers: '/customers',
            suppliers: '/suppliers',
            sales: '/sales',
            purchases: '/purchases',
            payments: '/payments',
            repairs: '/repair-jobs',
        };
        for (const [name, url] of Object.entries(URL_BY_COLLECTION)) {
            if (collections[name]?.length) {
                await cacheResponse(url, collections[name]);
            }
        }

        localStorage.setItem(LAST_PULL_KEY, server_time);
        queryClient.invalidateQueries();
    } catch (error) {
        console.error('Sync pull failed, will retry later:', error.message);
    }
}

async function runSyncCycle(axiosInstance, queryClient) {
    await pushPendingOperations(axiosInstance);
    await pullChanges(axiosInstance, queryClient);
}

/**
 * Call once at startup. Runs a sync pass immediately (a no-op if there's
 * nothing pending and the cache isn't ready, e.g. on plain web) and again
 * whenever the device regains connectivity.
 */
export function initSyncEngine(axiosInstance, queryClient) {
    runSyncCycle(axiosInstance, queryClient);

    Network.addListener('networkStatusChange', (status) => {
        if (status.connected) {
            runSyncCycle(axiosInstance, queryClient);
        }
    });
}

/**
 * Manually kick off a sync pass, e.g. from a "Sync now" / "Retry" button
 * after the user has reset a conflicted operation back to pending.
 */
export function triggerSync(axiosInstance, queryClient) {
    return runSyncCycle(axiosInstance, queryClient);
}
