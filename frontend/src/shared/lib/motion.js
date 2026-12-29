/* When things may move. How they move is in index.css. */

/** The phone's or computer's own "reduce motion" setting. */
export const lessMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Numbers count up, and bars and rings draw in, only while the app is opening:
// from the start until a few seconds after the first screen. The free server can
// take a minute to wake up, so the time runs from the screen, not from the start.
let until = Infinity;
export function firstScreenShown() {
    if (until === Infinity) until = performance.now() + 4000;
}
export const appOpening = () => !lessMotion() && performance.now() < until;
