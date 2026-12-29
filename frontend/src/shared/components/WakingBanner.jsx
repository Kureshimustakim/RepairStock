import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { onSlowRequests } from '@/shared/api/client';
import { usePresence } from '@/shared/lib/motion';

/** Slim bar at the top while a request is slow (the free server waking up). */
export default function WakingBanner() {
    const [slow, setSlow] = useState(false);
    useEffect(() => onSlowRequests(setSlow), []);
    const { here, ref } = usePresence(slow, 220);
    if (!here) return null;
    return (
        <div ref={ref} role="status" aria-live="polite"
            className="drop-down fixed top-0 inset-x-0 z-[100] flex items-center justify-center gap-2 px-3 py-2 bg-warning-soft text-warning text-sm font-medium border-b border-warning/20">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            Server is waking up — this can take up to a minute…
        </div>
    );
}
