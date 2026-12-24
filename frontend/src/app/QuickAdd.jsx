import { Link } from 'react-router-dom';
import { ArrowLeftRight, IndianRupee, PackagePlus, ReceiptIndianRupee, ShoppingCart, Truck, Wallet, Wrench } from 'lucide-react';
import { PageHeader } from '@/shared/components';

// Everything the + button can start, grouped like the shop thinks about it.
// `state.open` asks Money / Stock to open one of their own dialogs.
const GROUPS = [
    ['Phones and sales', [
        { label: 'New repair', to: '/repairs/new', Icon: Wrench },
        { label: 'New sale', to: '/sales/new', Icon: ShoppingCart },
    ]],
    ['Money', [
        { label: 'Receive payment', to: '/payments/receive', Icon: IndianRupee },
        { label: 'Add expense', to: '/expenses/new', Icon: ReceiptIndianRupee },
        { label: 'Pay supplier', to: '/payments/pay-supplier', Icon: Truck },
        { label: 'Owner money', to: '/money', state: { open: 'owner' }, Icon: Wallet },
        { label: 'Cash ↔ GPay', to: '/money', state: { open: 'transfer' }, Icon: ArrowLeftRight },
    ]],
    ['Stock', [
        { label: 'New purchase', to: '/purchases/new', Icon: Truck },
        { label: 'Add part', to: '/stock', state: { open: 'part' }, Icon: PackagePlus },
    ]],
];

/** Phone: the page the + button opens. */
export default function QuickAdd() {
    return (
        <div className="space-y-2">
            <PageHeader title="Quick add" back />
            {GROUPS.map(([group, items], g) => (
                <section key={group} aria-labelledby={`qa-${g}`} className="item-in" style={{ animationDelay: `${g * 40}ms` }}>
                    <h2 id={`qa-${g}`} className="mt-2 mb-2 px-4 text-[13px] font-medium text-muted-foreground">{group}</h2>
                    <div className="bg-card rounded-3xl p-1.5 grid grid-cols-2">
                        {items.map(({ label, to, state, Icon }) => (
                            <Link key={label} to={to} state={state} replace
                                className="pressable flex items-center gap-3 h-[60px] px-3 rounded-[20px] text-[15px] leading-tight hover:bg-muted">
                                <span className="w-9 h-9 rounded-full bg-[#E9EAED] text-ink-2 flex items-center justify-center flex-shrink-0"><Icon size={18} aria-hidden="true" /></span>
                                <span className="min-w-0">{label}</span>
                            </Link>
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
}
