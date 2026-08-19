// Presentational-only keyword match on the free-text device_model field, used
// as a colored fallback block when a repair job has no intake photo yet.
export function getDeviceBrandStyle(deviceModel) {
    const m = (deviceModel || '').toLowerCase();
    if (/iphone|ipad|macbook|apple/.test(m)) return { className: 'bg-slate-800 text-white' };
    if (/samsung|galaxy/.test(m)) return { className: 'bg-blue-100 text-blue-700' };
    if (/redmi|xiaomi|poco|\bmi\b/.test(m)) return { className: 'bg-orange-100 text-orange-600' };
    if (/oneplus/.test(m)) return { className: 'bg-red-100 text-red-600' };
    return { className: 'bg-slate-100 text-slate-500' };
}
