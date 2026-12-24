/**
 * Which Home cards show, and in what order. Saved on this phone only
 * (localStorage), never sent to the server.
 */
export const HOME_CARDS = [
    ['collect', 'To collect'],
    ['quick', 'Quick actions'],
    ['low', 'Low stock'],
    ['phones', 'Phones'],
    ['cash', 'Cash'],
    ['gpay', 'GPay'],
];

const KEY = 'rs-home-cards';
const IDS = HOME_CARDS.map(([id]) => id);
export const DEFAULT_LAYOUT = { order: IDS, hidden: [] };

/** Read the saved layout; anything unknown or missing falls back to the default. */
export function readHomeLayout() {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY));
        if (!saved || !Array.isArray(saved.order)) return DEFAULT_LAYOUT;
        const order = [...new Set(saved.order.filter((id) => IDS.includes(id)))];
        IDS.forEach((id) => { if (!order.includes(id)) order.push(id); }); // cards added in a later version
        const hidden = Array.isArray(saved.hidden) ? saved.hidden.filter((id) => IDS.includes(id)) : [];
        return { order, hidden };
    } catch {
        return DEFAULT_LAYOUT;
    }
}

export function saveHomeLayout(layout) {
    try { localStorage.setItem(KEY, JSON.stringify(layout)); } catch { /* private mode: keep it for this visit only */ }
}
