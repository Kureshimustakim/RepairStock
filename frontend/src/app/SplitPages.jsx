/** List + details side by side on a computer (one route per area, so the
 * list keeps its search and scroll while items change on the right). On a
 * phone each shows the list or the item, as before. */
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useIsDesktop } from '@/shared/hooks/useMedia';
import { SplitView } from '@/shared/components';
import Repairs from '@/features/repairs/Repairs';
import RepairDetail from '@/features/repairs/RepairDetail';
import Parties from '@/features/parties/Parties';
import PartyLedger from '@/features/parties/PartyLedger';
import Bills from '@/features/bills/Bills';
import BillView from '@/features/bills/BillView';

export function RepairsPage() {
    const { id } = useParams();
    const desktop = useIsDesktop();
    // Computer: List or Board, remembered on this computer
    const [view, setView] = useState(() => localStorage.getItem('repairs-view') || 'list');
    const pick = (v) => { localStorage.setItem('repairs-view', v); setView(v); };
    if (desktop && view === 'board' && !id) return <Repairs board onView={pick} />;
    return <SplitView list={<Repairs selectedId={id} inSplit onView={desktop ? pick : undefined} />} detail={id && <RepairDetail key={id} />} emptyText="Choose a repair" />;
}

export function PartiesPage({ type }) {
    const { id } = useParams();
    return (
        <SplitView list={<Parties type={type} selectedId={id} inSplit />} detail={id && <PartyLedger key={id} type={type} />}
            emptyText={type === 'retailer' ? 'Choose a retailer' : 'Choose a supplier'} />
    );
}

/** kind: 'sale' or 'purchase' on a bill's own address, nothing on /bills. */
export function BillsPage({ kind }) {
    const { id } = useParams();
    return (
        // Nothing chosen: the full-width bills table. A bill chosen: simple list beside it.
        <SplitView fullWidthWhenEmpty list={<Bills selectedId={id} inSplit={!!id} tabFromRoute={kind === 'purchase' ? 'purchases' : kind === 'sale' ? 'sales' : null} />}
            detail={id && <BillView key={id} kind={kind} />} emptyText="Choose a bill" />
    );
}
