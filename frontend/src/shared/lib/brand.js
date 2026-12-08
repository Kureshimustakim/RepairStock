// The shop's name and logo, remembered on this phone so the login page can
// show them before anyone is logged in. Saved whenever the shop profile loads.
const KEY = 'rs_brand';
const USER_KEY = 'rs_last_username';
const MAX_LOGO = 200_000; // characters; the Settings logo is a small 256px image

export function saveBrand(shop) {
    if (!shop) return;
    try {
        const brand = { name: shop.shop_name || '', logo: shop.logo && shop.logo.length <= MAX_LOGO ? shop.logo : '' };
        localStorage.setItem(KEY, JSON.stringify(brand));
    } catch {
        // Storage full or blocked: the login page simply shows RepairStock.
    }
}

export function loadBrand() {
    try {
        return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
        return {};
    }
}

export const lastUsername = () => localStorage.getItem(USER_KEY) || '';
export const saveUsername = (name) => localStorage.setItem(USER_KEY, name);
