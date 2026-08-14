const QUALITY_CODES = {
    Original: 'ORG',
    OEM: 'OEM',
    AAA: 'AAA',
    Aftermarket: 'AFT',
    Refurbished: 'REF',
};

function categoryCode(category) {
    const letters = (category || '').toUpperCase().replace(/[^A-Z]/g, '');
    return letters.slice(0, 3);
}

function nameCode(name) {
    const upper = (name || '').toUpperCase();
    const letters = upper.replace(/[^A-Z]/g, '').slice(0, 3);
    const digits = upper.replace(/[^0-9]/g, '');
    return `${letters}${digits}`;
}

export function generateSku({ category, name, quality }) {
    const catCode = categoryCode(category);
    const nmCode = nameCode(name);
    if (!catCode || !nmCode) return '';

    const qualCode = quality && quality !== 'none' ? QUALITY_CODES[quality] : null;
    return [catCode, nmCode, qualCode].filter(Boolean).join('-');
}
