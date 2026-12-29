import { useRef } from 'react';
import { usePresence } from '@/shared/lib/motion';

/** Content that folds open and shut under its button. What was in it stays
 * readable while it closes, also when the page has already let go of it. */
export function Fold({ open, children, className }) {
    const { here, ref } = usePresence(open, 220);
    const kept = useRef(null);
    if (open) kept.current = children;
    if (!here) return null;
    return <div ref={ref} className="fold"><div><div className={className}>{open ? children : kept.current}</div></div></div>;
}
