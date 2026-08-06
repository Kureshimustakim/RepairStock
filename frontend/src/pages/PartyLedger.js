import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { axiosInstance } from '../App';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { toast } from 'sonner';
import { ArrowDownLeft, ArrowUpRight, Users, Truck } from 'lucide-react';

export default function PartyLedger() {
    const [searchParams] = useSearchParams();
    const [partyType, setPartyType] = useState(searchParams.get('party') || 'customer');
    const [parties, setParties] = useState([]);
    const [selectedParty, setSelectedParty] = useState(searchParams.get('id') || '');
    const [ledger, setLedger] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchParties();
    }, [partyType]);

    // Auto-load ledger if URL params provided
    useEffect(() => {
        const urlId = searchParams.get('id');
        const urlParty = searchParams.get('party');
        if (urlId && urlParty) {
            setPartyType(urlParty);
            setSelectedParty(urlId);
        }
    }, [searchParams]);

    const fetchParties = async () => {
        try {
            const endpoint = partyType === 'customer' ? '/customers' : '/suppliers';
            const res = await axiosInstance.get(endpoint);
            setParties(res.data);
            // Don't reset if coming from URL params
            if (!searchParams.get('id')) {
                setSelectedParty('');
                setLedger(null);
            }
        } catch (error) {
            toast.error('Failed to load parties');
        }
    };

    // Auto-fetch ledger when selectedParty changes (from URL or dropdown)
    useEffect(() => {
        if (selectedParty) {
            fetchLedger();
        }
    }, [selectedParty]);

    const fetchLedger = async () => {
        if (!selectedParty) return toast.error('Select a party first');
        setLoading(true);
        try {
            const endpoint = partyType === 'customer'
                ? `/reports/ledger/customer/${selectedParty}`
                : `/reports/ledger/supplier/${selectedParty}`;
            const res = await axiosInstance.get(endpoint);
            setLedger(res.data);
        } catch (error) {
            toast.error('Failed to load ledger');
        } finally {
            setLoading(false);
        }
    };

    const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

    return (
        <div className="space-y-6 animate-in fade-in-50">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-gray-900">Party Ledger</h1>
                <p className="text-muted-foreground">OKCredit-style transaction history per party</p>
            </div>

            {/* Controls */}
            <Card className="p-5">
                <div className="flex flex-col md:flex-row gap-4 items-end">
                    <div className="flex-1 space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Party Type</label>
                        <Select value={partyType} onValueChange={(v) => { setPartyType(v); setLedger(null); }}>
                            <SelectTrigger className="h-11">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="customer">Customer</SelectItem>
                                <SelectItem value="supplier">Supplier</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex-[2] space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Select {partyType === 'customer' ? 'Customer' : 'Supplier'}</label>
                        <Select value={selectedParty} onValueChange={setSelectedParty}>
                            <SelectTrigger className="h-11">
                                <SelectValue placeholder={`Choose a ${partyType}`} />
                            </SelectTrigger>
                            <SelectContent>
                                {parties.map(p => (
                                    <SelectItem key={p.id} value={p.id}>
                                        {p.name} {p.outstanding_balance > 0 ? `(₹${p.outstanding_balance})` : ''}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <Button onClick={fetchLedger} disabled={loading || !selectedParty} className="h-11 px-6">
                        {loading ? 'Loading...' : 'View Ledger'}
                    </Button>
                </div>
            </Card>

            {/* Ledger Display */}
            {ledger && (
                <div className="space-y-4">
                    {/* Summary Header */}
                    <Card className="p-5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${partyType === 'customer' ? 'bg-blue-100 text-blue-600' : 'bg-amber-100 text-amber-600'}`}>
                                    {partyType === 'customer' ? <Users size={22} /> : <Truck size={22} />}
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900">
                                        {partyType === 'customer' ? ledger.customer?.name : ledger.supplier?.name}
                                    </h2>
                                    <p className="text-sm text-gray-500">
                                        {partyType === 'customer' ? ledger.customer?.phone : ledger.supplier?.phone}
                                    </p>
                                </div>
                            </div>
                            <div className="text-right">
                                <p className="text-xs text-gray-500 uppercase font-semibold">Closing Balance</p>
                                <p className={`text-2xl font-bold ${ledger.closing_balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                    {fmt(Math.abs(ledger.closing_balance))}
                                </p>
                                <p className="text-xs text-gray-400">
                                    {partyType === 'customer'
                                        ? (ledger.closing_balance > 0 ? 'They owe you' : 'Settled')
                                        : (ledger.closing_balance > 0 ? 'You owe them' : 'Settled')
                                    }
                                </p>
                            </div>
                        </div>
                    </Card>

                    {/* Debit/Credit Summary */}
                    <div className="grid grid-cols-2 gap-4">
                        <Card className="p-4 border-l-4 border-l-red-400">
                            <p className="text-xs text-gray-500 font-semibold uppercase">
                                {partyType === 'customer' ? 'Total Sales (You Gave)' : 'Total Purchases (You Got)'}
                            </p>
                            <p className="text-xl font-bold text-red-600">{fmt(ledger.total_debit)}</p>
                        </Card>
                        <Card className="p-4 border-l-4 border-l-green-400">
                            <p className="text-xs text-gray-500 font-semibold uppercase">
                                {partyType === 'customer' ? 'Total Received (You Got)' : 'Total Paid (You Gave)'}
                            </p>
                            <p className="text-xl font-bold text-green-600">{fmt(ledger.total_credit)}</p>
                        </Card>
                    </div>

                    {/* Transaction Table */}
                    <Card className="overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 border-b">
                                    <tr>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Date</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Description</th>
                                        <th className="text-right px-4 py-3 font-semibold text-red-600">
                                            {partyType === 'customer' ? 'You Gave' : 'You Got'}
                                        </th>
                                        <th className="text-right px-4 py-3 font-semibold text-green-600">
                                            {partyType === 'customer' ? 'You Got' : 'You Gave'}
                                        </th>
                                        <th className="text-right px-4 py-3 font-semibold text-gray-600">Balance</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {ledger.entries.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="text-center py-8 text-gray-400">No transactions found</td>
                                        </tr>
                                    ) : ledger.entries.map((entry, idx) => (
                                        <tr key={idx} className="hover:bg-gray-50">
                                            <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                                                {new Date(entry.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    {entry.type === 'payment' ? (
                                                        <ArrowDownLeft size={14} className="text-green-500" />
                                                    ) : (
                                                        <ArrowUpRight size={14} className="text-red-500" />
                                                    )}
                                                    <span className="text-gray-800">{entry.description}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right font-medium text-red-600">
                                                {entry.debit > 0 ? fmt(entry.debit) : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-right font-medium text-green-600">
                                                {entry.credit > 0 ? fmt(entry.credit) : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-right font-bold text-gray-900">
                                                {fmt(entry.balance)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
}
