import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Chip, Empty, Loading, PageHeader, SearchBox, useDebounced } from '../../components/common';
import { get } from '../../lib/api';
import { rupee } from '../../lib/format';
import PartyForm from './PartyForm';

export default function Parties({ type }) {
    const navigate = useNavigate();
    const [q, setQ] = useState('');
    const [onlyDue, setOnlyDue] = useState(false);
    const [adding, setAdding] = useState(false);
    const dq = useDebounced(q);
    const path = type === 'retailer' ? '/retailers' : '/suppliers';
    const { data = [], isLoading } = useQuery({ queryKey: [path, dq, onlyDue], queryFn: () => get(path, { q: dq, with_balance: onlyDue }) });
    const total = data.reduce((sum, p) => sum + p.balance, 0);
    const title = type === 'retailer' ? 'Retailers' : 'Suppliers';

    return (
        <div>
            <PageHeader title={title} subtitle={`${type === 'retailer' ? 'To collect' : 'To pay'}: ${rupee(total)}`}
                actions={<Button onClick={() => setAdding(true)}><Plus className="w-4 h-4 mr-1" /> Add</Button>} />
            <div className="space-y-3 mb-4">
                <SearchBox value={q} onChange={setQ} placeholder={`Search ${title.toLowerCase()}`} />
                <div className="flex gap-1.5">
                    <Chip active={!onlyDue} onClick={() => setOnlyDue(false)}>All</Chip>
                    <Chip active={onlyDue} onClick={() => setOnlyDue(true)}>With balance</Chip>
                </div>
            </div>
            {isLoading ? <Loading /> : data.length === 0 ? <Empty text={`No ${title.toLowerCase()} yet.`} /> : (
                <div className="bg-card border border-border rounded-2xl divide-y divide-border">
                    {data.map((p) => (
                        <button key={p.id} onClick={() => navigate(`${path}/${p.id}`)} className="w-full flex items-center justify-between gap-3 p-4 text-left hover:bg-muted/50">
                            <span className="min-w-0">
                                <span className="block font-semibold truncate">{p.name}</span>
                                <span className="text-xs text-muted-foreground">{p.mobile}</span>
                            </span>
                            <span className={`font-bold tabular-nums ${p.balance > 0 ? 'text-red-600 dark:text-red-400' : p.balance < 0 ? 'text-green-600' : 'text-muted-foreground'}`}>{rupee(p.balance)}</span>
                        </button>
                    ))}
                </div>
            )}
            <PartyForm open={adding} onOpenChange={setAdding} type={type} onSaved={(p) => navigate(`${path}/${p.id}`)} />
        </div>
    );
}
