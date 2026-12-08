import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';

import Login from '@/features/auth/Login';
import AppLayout from '@/app/AppLayout';
import Home from '@/features/home/Home';
import Repairs from '@/features/repairs/Repairs';
import NewRepair from '@/features/repairs/NewRepair';
import RepairDetail from '@/features/repairs/RepairDetail';
import Parties from '@/features/parties/Parties';
import PartyLedger from '@/features/parties/PartyLedger';
import ReceivePayment from '@/features/money/ReceivePayment';
import AddExpense from '@/features/money/AddExpense';
import Money from '@/features/money/Money';
import Bills from '@/features/bills/Bills';
import NewSale from '@/features/bills/NewSale';
import NewPurchase from '@/features/bills/NewPurchase';
import BillView from '@/features/bills/BillView';
import Stock from '@/features/stock/Stock';
import Prices from '@/features/stock/Prices';
import Reports from '@/features/reports/Reports';
import Settings from '@/features/settings/Settings';
import { Toaster } from '@/shared/ui/sonner';
import WhatsAppChooser from '@/shared/components/WhatsAppChooser';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import WakingBanner from '@/shared/components/WakingBanner';
import TopLoader from '@/shared/components/TopLoader';
import { useAndroidBack } from '@/shared/lib/backNav';
import { axiosInstance, wakeServer } from '@/shared/api/client';
import { checkSessionTimeout, getSecureToken, removeToken } from '@/shared/lib/security';

const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
});

function BackButton() {
    useAndroidBack();
    return null;
}

function StartingUp({ slow }) {
    return (
        <div className="flex items-center justify-center min-h-dvh bg-background px-6">
            <div className="text-center max-w-xs">
                <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto mb-4" />
                <p className="text-lg font-bold text-foreground">{slow ? 'Starting up...' : 'Loading RepairStock...'}</p>
                {slow && <p className="text-sm text-muted-foreground mt-2">The server was asleep. This can take up to a minute the first time today.</p>}
            </div>
        </div>
    );
}

export default function App() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [slow, setSlow] = useState(false);

    useEffect(() => {
        // Wake the free server as soon as the app opens.
        const slowTimer = setTimeout(() => setSlow(true), 2500);
        (async () => {
            if (checkSessionTimeout()) removeToken();
            await wakeServer();
            if (getSecureToken()) {
                try {
                    setUser((await axiosInstance.get('/auth/me')).data);
                } catch {
                    removeToken();
                }
            }
            clearTimeout(slowTimer);
            setLoading(false);
        })();
        const interval = setInterval(() => {
            if (checkSessionTimeout()) {
                removeToken();
                setUser(null);
            }
        }, 60_000);
        return () => { clearTimeout(slowTimer); clearInterval(interval); };
    }, []);

    const logout = () => {
        removeToken();
        queryClient.clear();
        setUser(null);
    };

    if (loading) return <StartingUp slow={slow} />;

    const page = (el) => (user ? <AppLayout onLogout={logout}>{el}</AppLayout> : <Navigate to="/login" replace />);

    return (
        <div className="App">
            <QueryClientProvider client={queryClient}>
                <BrowserRouter>
                    <BackButton />
                    <WhatsAppChooser />
                    <ConfirmDialog />
                    <TopLoader />
                    <WakingBanner />
                    <Routes>
                        <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login setUser={setUser} />} />

                        <Route path="/" element={page(<Home />)} />
                        <Route path="/repairs" element={page(<Repairs />)} />
                        <Route path="/repairs/new" element={page(<NewRepair />)} />
                        <Route path="/repairs/:id" element={page(<RepairDetail />)} />
                        <Route path="/retailers" element={page(<Parties type="retailer" />)} />
                        <Route path="/retailers/:id" element={page(<PartyLedger type="retailer" />)} />
                        <Route path="/suppliers" element={page(<Parties type="supplier" />)} />
                        <Route path="/suppliers/:id" element={page(<PartyLedger type="supplier" />)} />
                        <Route path="/bills" element={page(<Bills />)} />
                        <Route path="/sales/new" element={page(<NewSale />)} />
                        <Route path="/sales/:id" element={page(<BillView kind="sale" />)} />
                        <Route path="/purchases/new" element={page(<NewPurchase />)} />
                        <Route path="/purchases/:id" element={page(<BillView kind="purchase" />)} />
                        <Route path="/payments/receive" element={page(<ReceivePayment type="retailer" />)} />
                        <Route path="/payments/pay-supplier" element={page(<ReceivePayment type="supplier" />)} />
                        <Route path="/expenses/new" element={page(<AddExpense />)} />
                        <Route path="/money" element={page(<Money />)} />
                        <Route path="/stock" element={page(<Stock />)} />
                        <Route path="/prices" element={page(<Prices />)} />
                        <Route path="/reports" element={page(<Reports />)} />
                        <Route path="/settings" element={page(<Settings onLogout={logout} />)} />
                        <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
                    </Routes>
                </BrowserRouter>
                <Toaster position="top-center" richColors />
            </QueryClientProvider>
        </div>
    );
}
