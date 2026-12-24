import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

import Login from '@/features/auth/Login';
import AppLayout from '@/app/AppLayout';
import Home from '@/features/home/Home';
import EditHome from '@/features/home/EditHome';
import QuickAdd from '@/app/QuickAdd';
import NewRepair from '@/features/repairs/NewRepair';
import { BillsPage, PartiesPage, RepairsPage } from '@/app/SplitPages';
import ReceivePayment from '@/features/money/ReceivePayment';
import AddExpense from '@/features/money/AddExpense';
import Money from '@/features/money/Money';
import NewSale from '@/features/bills/NewSale';
import NewPurchase from '@/features/bills/NewPurchase';
import Stock from '@/features/stock/Stock';
import Prices from '@/features/stock/Prices';
import Reports from '@/features/reports/Reports';
import Settings from '@/features/settings/Settings';
import ShopDetails from '@/features/settings/ShopDetails';
import { Toaster } from '@/shared/ui/sonner';
import WhatsAppChooser from '@/shared/components/WhatsAppChooser';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import WakingBanner from '@/shared/components/WakingBanner';
import TopLoader from '@/shared/components/TopLoader';
import { useAndroidBack } from '@/shared/native/backNav';
import { getErrorMessage } from '@/shared/lib/errors';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { axiosInstance, wakeServer } from '@/shared/api/client';
import { checkSessionTimeout, getSecureToken, removeToken } from '@/shared/api/session';

// A list or page that fails to load says so once (same message = one toast),
// instead of quietly showing "nothing here". Saves show their own errors (useSave).
const queryClient = new QueryClient({
    queryCache: new QueryCache({
        onError: (error) => {
            if (error?.response?.status === 401) return; // handled: back to login
            const message = getErrorMessage(error, 'Could not load. Please try again.');
            toast.error(message, { id: `load-${message}` });
        },
    }),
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
            {/* Last safety net; each page also has its own (AppLayout) */}
            <ErrorBoundary>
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
                        <Route path="/home/edit" element={page(<EditHome />)} />
                        <Route path="/quick-add" element={page(<QuickAdd />)} />
                        {/* List + details side by side on a computer (app/SplitPages.jsx) */}
                        <Route path="/repairs/new" element={page(<NewRepair />)} />
                        <Route path="/repairs/:id?" element={page(<RepairsPage />)} />
                        <Route path="/retailers/:id?" element={page(<PartiesPage type="retailer" />)} />
                        <Route path="/suppliers/:id?" element={page(<PartiesPage type="supplier" />)} />
                        <Route path="/bills" element={page(<BillsPage />)} />
                        <Route path="/sales/new" element={page(<NewSale />)} />
                        <Route path="/sales/:id" element={page(<BillsPage kind="sale" />)} />
                        <Route path="/purchases/new" element={page(<NewPurchase />)} />
                        <Route path="/purchases/:id" element={page(<BillsPage kind="purchase" />)} />
                        <Route path="/payments/receive" element={page(<ReceivePayment type="retailer" />)} />
                        <Route path="/payments/pay-supplier" element={page(<ReceivePayment type="supplier" />)} />
                        <Route path="/expenses/new" element={page(<AddExpense />)} />
                        <Route path="/money" element={page(<Money />)} />
                        <Route path="/stock" element={page(<Stock />)} />
                        <Route path="/prices" element={page(<Prices />)} />
                        <Route path="/reports" element={page(<Reports />)} />
                        <Route path="/settings" element={page(<Settings onLogout={logout} />)} />
                        <Route path="/shop" element={page(<ShopDetails />)} />
                        <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
                    </Routes>
                </BrowserRouter>
                <Toaster position="top-center" richColors />
            </QueryClientProvider>
            </ErrorBoundary>
        </div>
    );
}
