import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Navigate, Route, Routes } from 'react-router-dom';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';

import Login from '@/features/auth/Login';
import AppLayout from '@/app/AppLayout';
import PageRouter from '@/app/PageRouter';
import Home from '@/features/home/Home';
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
import { Toaster } from '@/shared/ui/sonner';
import WhatsAppChooser from '@/shared/components/WhatsAppChooser';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import WakingBanner from '@/shared/components/WakingBanner';
import TopLoader from '@/shared/components/TopLoader';
import { BrandMark } from '@/shared/components';
import { useAndroidBack } from '@/shared/native/backNav';
import { NETWORK_MESSAGE, getErrorMessage } from '@/shared/lib/errors';
import { meltInto } from '@/shared/lib/motion';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { axiosInstance, wakeServer } from '@/shared/api/client';
import { checkSessionTimeout, getSecureToken, removeToken } from '@/shared/api/session';

// A list or page that fails to load says so once (same message = one toast),
// instead of quietly showing "nothing here". Saves show their own errors (useSave).
const queryClient = new QueryClient({
    queryCache: new QueryCache({
        onError: (error, query) => {
            if (error?.response?.status === 401) return; // handled: back to login
            if (query.meta?.quiet) return; // a check in the background, nothing the page is waiting for
            const message = getErrorMessage(error, 'Could not load. Please try again.');
            const say = () => toast.error(message, { id: `load-${message}` });
            // No internet: a page that stands there with "Couldn't load" and Retry says it already
            if (message === NETWORK_MESSAGE) setTimeout(() => document.querySelector('[data-load-error]') || say(), 100);
            else say();
        },
    }),
    defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
});

function BackButton() {
    useAndroidBack();
    return null;
}

/** Goes on with the picture of public/index.html: the mark, at the same place. The login
 * comes out of this picture and goes into it (features/auth/phoneMove.js).
 * When it takes longer: a moving line, then the reason. */
function StartingUp({ slow }) {
    return (
        <div className="fixed inset-0 flex items-center justify-center">
            <BrandMark className="w-16 h-16" />
            <div role="status" className="loading-late absolute inset-x-0 top-[calc(50%+3.25rem)] px-6 text-center">
                <span aria-hidden="true" className="block w-24 h-1 mx-auto rounded-full bg-primary-soft overflow-hidden">
                    <span className="top-loader block h-full w-1/3 rounded-full bg-brand" />
                </span>
                {slow ? (
                    <div className="fade-in mt-5 max-w-xs mx-auto">
                        <p className="font-semibold">Starting up…</p>
                        <p className="mt-1 text-sm text-muted-foreground">The server was asleep. This can take up to a minute the first time today.</p>
                    </div>
                ) : <span className="sr-only">Loading RepairStock…</span>}
                <span aria-hidden="true" className="absolute opacity-0">₹</span>{/* loads the font file with the rupee sign early */}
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
        const leave = () => flushSync(() => {
            queryClient.clear();
            setUser(null);
        });
        if (!meltInto(leave, 'page')) leave();
    };

    if (loading) return <StartingUp slow={slow} />;

    const page = (el) => (user ? <AppLayout onLogout={logout}>{el}</AppLayout> : <Navigate to="/login" replace />);

    return (
        <div className="App">
            {/* Last safety net; each page also has its own (AppLayout) */}
            <ErrorBoundary>
            <QueryClientProvider client={queryClient}>
                <PageRouter>
                    <BackButton />
                    <WhatsAppChooser />
                    <ConfirmDialog />
                    <TopLoader />
                    <WakingBanner />
                    <Routes>
                        <Route path="/login" element={user && <Navigate to="/" replace />} />{/* the login itself: below */}

                        <Route path="/" element={page(<Home />)} />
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
                        <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
                    </Routes>
                </PageRouter>
                <Login user={user} onSignedIn={setUser} />
                <Toaster position="top-center" />
            </QueryClientProvider>
            </ErrorBoundary>
        </div>
    );
}
