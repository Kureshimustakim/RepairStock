const LAYOUT_KEY = 'dashboard_layout';

/**
 * Reads the stored per-device widget order/visibility. Any widget id in
 * defaultIds that isn't in the stored layout yet (e.g. a new widget added in
 * a later app update) is appended as visible, so it shows up automatically
 * instead of silently staying hidden for existing users.
 */
export function getDashboardLayout(defaultIds) {
    try {
        const stored = JSON.parse(localStorage.getItem(LAYOUT_KEY));
        if (!Array.isArray(stored)) throw new Error('not an array');

        const known = new Set(defaultIds);
        const layout = stored.filter((w) => w && known.has(w.id));
        const present = new Set(layout.map((w) => w.id));
        defaultIds.forEach((id) => {
            if (!present.has(id)) layout.push({ id, visible: true });
        });
        return layout;
    } catch {
        return defaultIds.map((id) => ({ id, visible: true }));
    }
}

export function setDashboardLayout(layout) {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
}
