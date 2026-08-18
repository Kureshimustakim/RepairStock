import { useRef, useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';

const THRESHOLD = 70;
const MAX_PULL = 100;

/**
 * Wraps page content in the nearest ".overflow-y-auto" ancestor (StaffLayout's
 * <main> scroll container) and turns a downward drag from the very top of
 * that scroller into a refresh trigger.
 */
export default function PullToRefresh({ onRefresh, children }) {
    const containerRef = useRef(null);
    const pulling = useRef(false);
    const startY = useRef(0);
    const pullDistanceRef = useRef(0);
    const [pullDistance, setPullDistance] = useState(0);
    const [refreshing, setRefreshing] = useState(false);
    const refreshingRef = useRef(false);

    useEffect(() => { refreshingRef.current = refreshing; }, [refreshing]);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const scrollEl = el.closest('.overflow-y-auto') || el;

        const setPull = (value) => {
            pullDistanceRef.current = value;
            setPullDistance(value);
        };

        const onTouchStart = (e) => {
            if (refreshingRef.current || scrollEl.scrollTop > 0) {
                pulling.current = false;
                return;
            }
            pulling.current = true;
            startY.current = e.touches[0].clientY;
        };

        const onTouchMove = (e) => {
            if (!pulling.current) return;
            const delta = e.touches[0].clientY - startY.current;
            if (delta <= 0) {
                setPull(0);
                return;
            }
            e.preventDefault();
            setPull(Math.min(delta * 0.5, MAX_PULL));
        };

        const onTouchEnd = async () => {
            if (!pulling.current) return;
            pulling.current = false;
            if (pullDistanceRef.current >= THRESHOLD) {
                setRefreshing(true);
                setPull(THRESHOLD);
                try {
                    await onRefresh?.();
                } finally {
                    setRefreshing(false);
                    setPull(0);
                }
            } else {
                setPull(0);
            }
        };

        el.addEventListener('touchstart', onTouchStart, { passive: true });
        el.addEventListener('touchmove', onTouchMove, { passive: false });
        el.addEventListener('touchend', onTouchEnd, { passive: true });
        return () => {
            el.removeEventListener('touchstart', onTouchStart);
            el.removeEventListener('touchmove', onTouchMove);
            el.removeEventListener('touchend', onTouchEnd);
        };
    }, [onRefresh]);

    return (
        <div ref={containerRef}>
            <div
                className="flex items-center justify-center overflow-hidden transition-[height] duration-200 ease-out"
                style={{ height: pullDistance }}
            >
                <RefreshCw
                    className={`w-5 h-5 text-muted-foreground ${refreshing ? 'animate-spin' : ''}`}
                    style={!refreshing ? { transform: `rotate(${(pullDistance / THRESHOLD) * 360}deg)` } : undefined}
                />
            </div>
            {children}
        </div>
    );
}
