// Presentational-only keyword match on the device_brand field, used as a
// colored fallback block when a repair job has no intake photo yet.
export function getDeviceBrandStyle(deviceBrand) {
    const m = (deviceBrand || '').toLowerCase();
    if (/apple|iphone|ipad|macbook/.test(m)) return { className: 'bg-slate-800 text-white' };
    if (/samsung|galaxy/.test(m)) return { className: 'bg-blue-100 text-blue-700' };
    if (/redmi|xiaomi|poco|\bmi\b/.test(m)) return { className: 'bg-orange-100 text-orange-600' };
    if (/oneplus/.test(m)) return { className: 'bg-red-100 text-red-600' };
    return { className: 'bg-slate-100 text-slate-500' };
}
