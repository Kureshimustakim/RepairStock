/**
 * Safely extract a displayable string from an axios error.
 *
 * FastAPI returns `detail` as a plain string for most errors, but as an
 * array of Pydantic validation objects (`{type, loc, msg, input, ctx}`) for
 * 422 request-validation failures. Passing that array straight into a toast
 * (`toast.error(err.response?.data?.detail)`) crashes the app — React
 * refuses to render a raw object as a child ("Objects are not valid as a
 * React child"), which is an uncaught error with no error boundary here, so
 * the whole app unmounts to a blank screen. Always route error display
 * through this instead.
 */
/** One check that failed on the server, in plain words where we can. */
function friendly(item) {
    if (item?.type === 'less_than_equal') return 'This amount or quantity is too big';
    return item?.msg;
}

export function getErrorMessage(error, fallback = 'Something went wrong') {
    const detail = error?.response?.data?.detail;

    if (!detail) return fallback;
    if (typeof detail === 'string') return detail;

    if (Array.isArray(detail)) {
        const messages = detail
            .map((item) => (typeof item === 'string' ? item : friendly(item)))
            .filter(Boolean);
        return messages.length > 0 ? messages.join('; ') : fallback;
    }

    if (typeof detail === 'object' && detail.msg) return detail.msg;

    return fallback;
}
