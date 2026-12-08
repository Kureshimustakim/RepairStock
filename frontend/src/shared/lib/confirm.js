let openConfirm = null;

export function registerConfirm(fn) {
    openConfirm = fn;
    return () => { if (openConfirm === fn) openConfirm = null; };
}

/**
 * Ask "Are you sure?" in the app's own dialog. Resolves true or false.
 * options: { title, message, confirmText, cancelText, danger }
 */
export function askConfirm(options) {
    if (!openConfirm) return Promise.resolve(window.confirm([options.title, options.message].filter(Boolean).join('\n\n')));
    return openConfirm(options);
}
