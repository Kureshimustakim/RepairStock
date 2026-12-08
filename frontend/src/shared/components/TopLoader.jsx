import { useEffect, useState } from 'react';
import { onBusy } from '@/shared/api/client';

/** Thin moving line at the very top while the app talks to the server. */
export default function TopLoader() {
    const [busy, setBusy] = useState(false);
    useEffect(() => onBusy(setBusy), []);
    return (
        <div aria-hidden="true" className={`fixed top-0 inset-x-0 z-[101] h-0.5 overflow-hidden pointer-events-none transition-opacity duration-300 ${busy ? 'opacity-100' : 'opacity-0'}`}>
            <div className="top-loader h-full w-1/3 rounded-full bg-primary" />
        </div>
    );
}
