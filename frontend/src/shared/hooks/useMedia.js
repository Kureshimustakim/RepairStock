import { useEffect, useState } from 'react';

const DESKTOP = '(min-width: 1024px)'; // Tailwind "lg": the computer layout

/** True while the screen matches the media query (updates on resize). */
export function useMedia(query) {
    const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
    useEffect(() => {
        const mq = window.matchMedia(query);
        const update = () => setMatch(mq.matches);
        update();
        mq.addEventListener('change', update);
        return () => mq.removeEventListener('change', update);
    }, [query]);
    return match;
}

/** True on a laptop / desktop sized screen. */
export const useIsDesktop = () => useMedia(DESKTOP);

/** Same check without a hook, for first values (e.g. a default view). */
export const isDesktopNow = () => typeof window !== 'undefined' && window.matchMedia(DESKTOP).matches;
