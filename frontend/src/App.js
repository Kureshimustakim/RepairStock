import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from 'axios';

// Auth Components
import Login from './features/auth/Login';
import Signup from './features/auth/Signup';
import ForgotPassword from './features/auth/ForgotPassword';
import ResetPassword from './features/auth/ResetPassword';

// Layouts
import StaffLayout from './components/layouts/StaffLayout';

// Dashboard & Main Pages
import Dashboard from './features/dashboard/Dashboard';
import Products from './features/products/Products';
import Parties from './pages/Parties';
import Sales from './features/sales/Sales';
import Purchases from './features/purchases/Purchases';
import Payments from './features/payments/Payments';
import Reports from './pages/Reports';
import Users from './pages/Users';
import ShopProfile from './pages/ShopProfile';
import Preferences from './pages/Preferences';
import RetailerComingSoon from './pages/RetailerComingSoon';
import Repairs from './features/repairs/Repairs';
import RepairDetail from './features/repairs/RepairDetail';

// UI Components
import { Toaster } from './components/ui/sonner';
import { getSecureToken, removeToken, checkSessionTimeout, isRememberedSession } from './utils/security';
import { isBiometricEnabled, verifyBiometric } from './utils/biometric';
import { initOfflineCache, isOfflineCacheReady, cacheResponse, getCachedResponse, enqueueOperation } from './utils/offlineCache';
import { initSyncEngine, mapRequestToOperation } from './utils/syncEngine';
import './App.css';

// Create a client. Data fetched within the last minute is treated as fresh
// (avoids refetching on every screen visit — the app was hitting the network
// on every mount with no caching at all); a single retry means a slow/cold
// backend fails visibly instead of quietly retrying for several seconds.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
});

// Helper to get local IP address (for LAN testing)
function getLocalIPBackendURL() {
  const urlParams = new URLSearchParams(window.location.search);
  const queryBackend = urlParams.get('api');
  if (queryBackend) {
    localStorage.setItem('dynamic_backend_url', queryBackend);
    window.history.replaceState({}, document.title, window.location.pathname);
    return queryBackend;
  }

  const storedBackend = localStorage.getItem('dynamic_backend_url');
  if (storedBackend) {
    return storedBackend;
  }

  if (process.env.REACT_APP_BACKEND_URL) {
    return process.env.REACT_APP_BACKEND_URL;
  }

  const hostname = window.location.hostname;
  const protocol = window.location.protocol;
  const BACKEND_URL = `${protocol}//${hostname}:8000`;

  return BACKEND_URL;
}

export const BACKEND_URL = getLocalIPBackendURL();
export const buildBackendAssetUrl = (assetPath) => {
  if (!assetPath) return '';
  if (/^https?:\/\//i.test(assetPath)) return assetPath;
  return `${BACKEND_URL}${assetPath.startsWith('/') ? assetPath : `/${assetPath}`}`;
};

export const API = `${BACKEND_URL}/api/v1`;

if (process.env.NODE_ENV === 'development') {
  console.log('🚀 Frontend Configuration:');
  console.log('📍 Frontend URL:', window.location.href);
  console.log('🔌 Backend URL:', BACKEND_URL);
  console.log('📡 API Base URL:', API);
  console.log('💡 TIP: To use a different backend, add ?api=http://192.168.x.x:8000 to the URL');
}

// Render's free tier spins the backend down after ~15 min idle; a cold start
// can take 30-50s to respond. 10s was cutting that off mid-wake, which is why
// the first request after a while would fail and only the retry succeeded.
export const axiosInstance = axios.create({
  baseURL: API,
  timeout: 45000,
  withCredentials: false,
});

axiosInstance.interceptors.request.use(
  (config) => {
    const token = getSecureToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

function generateClientId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

axiosInstance.interceptors.response.use(
  (response) => {
    if (response.config?.method === 'get') {
      // getUri() bakes the serialized query string (skip/limit/search/...)
      // into the key -- config.url alone is just the path, so two
      // differently-paginated/filtered requests to the same endpoint would
      // otherwise overwrite each other's cached response.
      cacheResponse(axios.getUri(response.config), response.data);
    }
    return response;
  },
  async (error) => {
    const config = error.config || {};
    const method = (config.method || 'get').toLowerCase();
    const requestUrl = config.url || '';
    const cacheKey = axios.getUri(config);
    const isAuthEndpoint = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');
    const isConnectivityFailure = !isAuthEndpoint && (
      error.code === 'ECONNABORTED' || error.message === 'Network Error' || !error.response ||
      [502, 503, 504].includes(error.response?.status)
    );

    // Fall back to cache/queue only on genuine connectivity failures — never
    // on auth failures or on validation errors the backend actually answered.
    if (isConnectivityFailure && isOfflineCacheReady()) {
      if (method === 'get') {
        const cached = await getCachedResponse(cacheKey);
        if (cached !== null) {
          console.warn('Serving cached response for', cacheKey);
          return { data: cached, status: 200, statusText: 'OK (cached)', headers: {}, config };
        }
      } else if (['post', 'put', 'delete'].includes(method)) {
        let payload = {};
        try { payload = typeof config.data === 'string' ? JSON.parse(config.data) : (config.data || {}); } catch { payload = {}; }
        const op = mapRequestToOperation(method, requestUrl, payload);
        if (op) {
          const opId = generateClientId();
          if (op.action === 'create') {
            payload = { ...payload, id: payload.id || generateClientId() };
            op.payload = payload;
          }
          const queued = await enqueueOperation({ op_id: opId, ...op });
          if (queued) {
            console.warn('Queued offline operation:', op.entity, op.action);
            return { data: { queued: true, op_id: opId, ...payload }, status: 202, statusText: 'Accepted (queued offline)', headers: {}, config };
          }
        }
      }
    }

    if (error.code === 'ECONNABORTED' || error.message === 'Network Error' || !error.response) {
      console.error('❌ Backend connection failed. Please ensure the backend server is running on', BACKEND_URL);
      console.error('Error details:', error.message);
    } else if (error.response?.status === 401 || error.response?.status === 423) {
      // Don't redirect on auth endpoints (login/register) — let the component handle the error
      if (!isAuthEndpoint) {
        console.warn('Authentication failed - removing token');
        removeToken();
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    } else {
      console.error('API Error:', error.response?.status, error.response?.data);
    }
    return Promise.reject(error);
  }
);

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Helper function to check if user has permission
  const hasPermission = (permissionName) => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    if (!user.permissions) return false;
    return user.permissions[permissionName] === true;
  };

  // Logout handler
  const handleLogout = () => {
    removeToken();
    setUser(null);
    window.location.href = '/login';
  };

  useEffect(() => {
    (async () => {
      // Awaited so the very first axiosInstance calls below (auto-login's
      // /auth/me in particular) never race SQLite still opening/creating
      // tables -- until this resolves, isOfflineCacheReady() is false and a
      // connectivity failure on those early requests can't fall back to the
      // cache/queue at all.
      await initOfflineCache();

      if (checkSessionTimeout()) {
        removeToken();
        setLoading(false);
        return;
      }

      axios
        .get(`${BACKEND_URL}/health`, { timeout: 5000 })
        .then(() => {
          console.log('✅ Backend connection successful at', BACKEND_URL);
        })
        .catch((error) => {
          console.error('❌ Backend connection failed:', error.message);
          console.error('Please ensure the backend server is running on', BACKEND_URL);
          console.error('Start backend with: cd backend && python -m uvicorn app.main:app --reload');
        });

      const token = getSecureToken();
      if (token) {
        const proceedWithAutoLogin = () => {
          axiosInstance
            .get('/auth/me')
            .then((res) => {
              setUser(res.data);
            })
            .catch(() => {
              removeToken();
            })
            .finally(() => {
              setLoading(false);
            });
        };

        if (isRememberedSession() && isBiometricEnabled()) {
          verifyBiometric('Unlock RepairStock').then((verified) => {
            if (verified) {
              proceedWithAutoLogin();
            } else {
              setLoading(false);
            }
          });
        } else {
          proceedWithAutoLogin();
        }
      } else {
        setLoading(false);
      }
    })();

    const sessionCheckInterval = setInterval(() => {
      if (checkSessionTimeout()) {
        removeToken();
        setUser(null);
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }, 60000);

    return () => clearInterval(sessionCheckInterval);
  }, []);

  // Runs once per authenticated session (full page reloads on logout reset
  // this, so there's no risk of piling up duplicate network listeners).
  useEffect(() => {
    if (user) {
      initSyncEngine(axiosInstance, queryClient);
    }
  }, [user]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-neutral-50 via-primary-50 to-secondary-50">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-primary-500 border-t-transparent mb-4"></div>
          <p className="text-lg font-semibold text-primary-900">Loading RepairStock...</p>
          <p className="text-sm text-neutral-500 mt-2">Real Mobile Care</p>
        </div>
      </div>
    );
  }

  return (
    <div className="App">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            <Route
              path="/"
              element={!user ? <Login setUser={setUser} portalType="staff" /> : <Navigate to="/staff/dashboard" replace />}
            />

            {/* ============================================= */}
            {/* AUTHENTICATION ROUTES */}
            {/* ============================================= */}
            <Route
              path="/login"
              element={!user ? <Login setUser={setUser} portalType="staff" /> : <Navigate to="/staff/dashboard" replace />}
            />
            <Route
              path="/retailer/login"
              element={!user ? <Login setUser={setUser} portalType="retailer" /> : <Navigate to="/retailer/dashboard" replace />}
            />
            <Route
              path="/signup"
              element={!user ? <Signup setUser={setUser} /> : <Navigate to="/staff/dashboard" replace />}
            />
            <Route
              path="/forgot-password"
              element={!user ? <ForgotPassword /> : <Navigate to="/staff/dashboard" replace />}
            />
            <Route
              path="/reset-password"
              element={!user ? <ResetPassword /> : <Navigate to="/staff/dashboard" replace />}
            />

            {/* ============================================= */}
            {/* STAFF/ADMIN ROUTES (Protected) */}
            {/* ============================================= */}
            {user && (user.role === 'admin' || user.role === 'staff') && (
              <>
                <Route
                  path="/staff/dashboard"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      <Dashboard user={user} />
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/repairs"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      <Repairs />
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/repairs/:jobId"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      <RepairDetail />
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/inventory"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('products') ? <Products /> : <Navigate to="/staff/dashboard" replace />}
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/customers"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('customers') || hasPermission('suppliers') ? (
                        <Parties canViewCustomers={hasPermission('customers')} canViewSuppliers={hasPermission('suppliers')} />
                      ) : (
                        <Navigate to="/staff/dashboard" replace />
                      )}
                    </StaffLayout>
                  }
                />
                <Route path="/staff/suppliers" element={<Navigate to="/staff/customers?tab=suppliers" replace />} />
                <Route
                  path="/staff/sales"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('sales') ? <Sales /> : <Navigate to="/staff/dashboard" replace />}
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/purchases"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('purchases') ? <Purchases /> : <Navigate to="/staff/dashboard" replace />}
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/payments"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('payments') ? <Payments /> : <Navigate to="/staff/dashboard" replace />}
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/reports"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('reports') ? <Reports user={user} /> : <Navigate to="/staff/dashboard" replace />}
                    </StaffLayout>
                  }
                />
              </>
            )}

            {/* Admin-only routes */}
            {user && user.role === 'admin' && (
              <>
                <Route
                  path="/staff/settings"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      <Users />
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/shop-profile"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      <ShopProfile />
                    </StaffLayout>
                  }
                />
              </>
            )}

            {/* Personal device preferences — available to any staff/admin user */}
            {user && (user.role === 'admin' || user.role === 'staff') && (
              <Route
                path="/staff/preferences"
                element={
                  <StaffLayout user={user} onLogout={handleLogout}>
                    <Preferences />
                  </StaffLayout>
                }
              />
            )}

            {/* ============================================= */}
            {/* RETAILER ROUTES (Protected) */}
            {/* ============================================= */}
            {user && user.role === 'retailer' && (
              <>
                <Route
                  path="/retailer/*"
                  element={<RetailerComingSoon user={user} onLogout={handleLogout} />}
                />
              </>
            )}

            {/* ============================================= */}
            {/* LEGACY ROUTES (For Backward Compatibility) */}
            {/* ============================================= */}
            {user && (user.role === 'admin' || user.role === 'staff') && (
              <>
                <Route path="/products" element={<Navigate to="/staff/inventory" replace />} />
                <Route path="/customers" element={<Navigate to="/staff/customers" replace />} />
                <Route path="/suppliers" element={<Navigate to="/staff/suppliers" replace />} />
                <Route path="/sales" element={<Navigate to="/staff/sales" replace />} />
                <Route path="/purchases" element={<Navigate to="/staff/purchases" replace />} />
                <Route path="/payments" element={<Navigate to="/staff/payments" replace />} />
                <Route path="/reports" element={<Navigate to="/staff/reports" replace />} />
                <Route path="/users" element={<Navigate to="/staff/settings" replace />} />
                <Route path="/repair-jobs" element={<Navigate to="/staff/repairs" replace />} />
              </>
            )}


            {/* ============================================= */}
            {/* FALLBACK ROUTES */}
            {/* ============================================= */}
            <Route
              path="*"
              element={
                user ? (
                  user.role === 'retailer' ? (
                    <Navigate to="/retailer/dashboard" replace />
                  ) : (
                    <Navigate to="/staff/dashboard" replace />
                  )
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
          </Routes>
        </BrowserRouter>
        <Toaster position="top-right" richColors />
      </QueryClientProvider>
    </div>
  );
}

export default App;