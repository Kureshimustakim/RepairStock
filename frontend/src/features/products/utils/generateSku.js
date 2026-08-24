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
    // Splits into letters-before-the-first-digit-run / digit-run /
    // letters-right-after-it, so model variants that only differ by a
    // trailing word (S24 vs S24 Plus vs S24 Ultra) don't all collapse to
    // the same code -- the first 2 letters of that trailing word are kept.
    const stripped = (name || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const match = stripped.match(/^([A-Z]*)(\d+)?([A-Z]*)/);
    if (!match) return '';
    const [, prefixLetters, digits, suffixLetters] = match;
    const prefix = prefixLetters.slice(0, 3);
    const suffix = digits ? suffixLetters.slice(0, 2) : '';
    return `${prefix}${digits || ''}${suffix}`;
}

export function generateSku({ category, name, quality }) {
    const catCode = categoryCode(category);
    const nmCode = nameCode(name);
    if (!catCode || !nmCode) return '';

    const qualCode = quality && quality !== 'none' ? QUALITY_CODES[quality] : null;
    return [catCode, nmCode, qualCode].filter(Boolean).join('-');
}
