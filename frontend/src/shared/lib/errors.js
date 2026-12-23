/**
 * Turns any failed request into one short message the owner can read.
 * Always show errors through this (never err.response.data.detail directly):
 * FastAPI sends `detail` as a string for most errors but as a list of field
 * problems for 422s, and rendering that list would crash the screen.
 */

/** One check that failed on the server, in plain words where we can. */
function friendly(item) {
    if (item?.type === 'less_than_equal') return 'This amount or quantity is too big';
    return item?.msg;
}

export const NETWORK_MESSAGE = 'No internet, or the server is not answering. Please try again.';

export function getErrorMessage(error, fallback = 'Something went wrong') {
    // No answer at all: offline, timed out, or the server is down
    if (error?.isAxiosError && !error.response) return NETWORK_MESSAGE;

    const detail = error?.response?.data?.detail;
    if (!detail) return error?.response?.status >= 500 ? 'Something went wrong on the server. Please try again.' : fallback;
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
