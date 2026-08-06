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
import RetailerLayout from './components/layouts/RetailerLayout';
import PublicLayout from './components/layouts/PublicLayout';

// Dashboard & Main Pages
import Dashboard from './features/dashboard/Dashboard';
import Products from './features/products/Products';
import Customers from './features/customers/Customers';
import Suppliers from './features/suppliers/Suppliers';
import Sales from './features/sales/Sales';
import Purchases from './features/purchases/Purchases';
import Payments from './features/payments/Payments';
import Reports from './pages/Reports';
import Users from './pages/Users';
import RetailerDashboard from './pages/RetailerDashboard';
import RetailerProducts from './pages/RetailerProducts';
import RetailerOrders from './pages/RetailerOrders';
import RetailerLedger from './pages/RetailerLedger';
import RetailerInvoices from './pages/RetailerInvoices';
import RetailerAccount from './pages/RetailerAccount';
import RetailerRepairs from './pages/RetailerRepairs';
import Repairs from './features/repairs/Repairs';
import RMAs from './pages/RMAs';
import PartyLedger from './pages/PartyLedger';

// Public Pages
import PublicRepairTracking from './pages/PublicRepairTracking';
import ServiceBooking from './features/service/ServiceBooking';
import ServicesPage from './pages/ServicesPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';

// UI Components
import { Toaster } from './components/ui/sonner';
import { getSecureToken, removeToken, checkSessionTimeout } from './utils/security';
import './App.css';

// Create a client
const queryClient = new QueryClient();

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

export const axiosInstance = axios.create({
  baseURL: API,
  timeout: 10000,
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

axiosInstance.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.code === 'ECONNABORTED' || error.message === 'Network Error' || !error.response) {
      console.error('❌ Backend connection failed. Please ensure the backend server is running on', BACKEND_URL);
      console.error('Error details:', error.message);
    } else if (error.response?.status === 401 || error.response?.status === 423) {
      // Don't redirect on auth endpoints (login/register) — let the component handle the error
      const requestUrl = error.config?.url || '';
      const isAuthEndpoint = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');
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
    } else {
      setLoading(false);
    }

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
    <div className="App light">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            {/* ============================================= */}
            {/* PUBLIC PAGES (No Authentication Required) */}
            {/* ============================================= */}
            <Route
              path="/"
              element={
                <PublicLayout>
                  <div className="max-w-5xl mx-auto px-4 py-20 text-center space-y-8">
                    <div className="space-y-4">
                      <h1 className="text-5xl font-bold text-neutral-900">Welcome to <span className="text-primary-600">RepairStock</span></h1>
                      <p className="text-xl text-neutral-500 max-w-2xl mx-auto">Your trusted mobile repair shop — fast repairs, genuine parts, and professional service.</p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-4 justify-center">
                      <a href="/track" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '0.75rem 2rem', background: '#1d4ed8', color: '#ffffff', fontWeight: 600, borderRadius: 12, textDecoration: 'none', fontSize: '1rem' }}>
                        Track Your Repair
                      </a>
                      <a href="/book-appointment" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '0.75rem 2rem', border: '2px solid #1d4ed8', color: '#1d4ed8', fontWeight: 600, borderRadius: 12, textDecoration: 'none', fontSize: '1rem', background: 'transparent' }}>
                        Book Appointment
                      </a>
                    </div>
                    <div className="grid sm:grid-cols-3 gap-6 pt-8">
                      <div className="bg-white rounded-2xl p-6 shadow-sm border border-neutral-100 text-left">
                        <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center mb-3">
                          <span className="text-primary-600 font-bold text-lg">⚡</span>
                        </div>
                        <h3 className="font-bold text-neutral-900 mb-1">Fast Turnaround</h3>
                        <p className="text-sm text-neutral-500">Most repairs done within 24–48 hours</p>
                      </div>
                      <div className="bg-white rounded-2xl p-6 shadow-sm border border-neutral-100 text-left">
                        <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center mb-3">
                          <span className="text-green-600 font-bold text-lg">✓</span>
                        </div>
                        <h3 className="font-bold text-neutral-900 mb-1">Genuine Parts</h3>
                        <p className="text-sm text-neutral-500">Only quality-certified components used</p>
                      </div>
                      <div className="bg-white rounded-2xl p-6 shadow-sm border border-neutral-100 text-left">
                        <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center mb-3">
                          <span className="text-indigo-600 font-bold text-lg">🔒</span>
                        </div>
                        <h3 className="font-bold text-neutral-900 mb-1">2-Year Warranty</h3>
                        <p className="text-sm text-neutral-500">All repairs backed by our warranty</p>
                      </div>
                    </div>
                    <div className="pt-4 border-t border-neutral-100">
                      <p className="text-sm text-neutral-400">Shop staff? <a href="/login" className="text-primary-600 font-semibold hover:underline">Staff login →</a> &nbsp;·&nbsp; Retailer? <a href="/retailer/login" className="text-indigo-600 font-semibold hover:underline">Retailer portal →</a></p>
                    </div>
                  </div>
                </PublicLayout>
              }
            />
            <Route
              path="/track-repair"
              element={
                <PublicLayout>
                  <PublicRepairTracking />
                </PublicLayout>
              }
            />
            <Route
              path="/track"
              element={
                <PublicLayout>
                  <PublicRepairTracking />
                </PublicLayout>
              }
            />
            <Route
              path="/services"
              element={
                <PublicLayout>
                  <ServicesPage />
                </PublicLayout>
              }
            />
            <Route
              path="/about"
              element={
                <PublicLayout>
                  <AboutPage />
                </PublicLayout>
              }
            />
            <Route
              path="/contact"
              element={
                <PublicLayout>
                  <ContactPage />
                </PublicLayout>
              }
            />
            <Route
              path="/book-appointment"
              element={
                <PublicLayout>
                  <ServiceBooking />
                </PublicLayout>
              }
            />
            <Route
              path="/service-booking"
              element={
                <PublicLayout>
                  <ServiceBooking />
                </PublicLayout>
              }
            />

            {/* ============================================= */}
            {/* AUTHENTICATION ROUTES */}
            {/* ============================================= */}
            <Route
              path="/login"
              element={!user ? <Login setUser={setUser} portalType="staff" /> : <Navigate to="/staff/dashboard" />}
            />
            <Route
              path="/retailer/login"
              element={!user ? <Login setUser={setUser} portalType="retailer" /> : <Navigate to="/retailer/dashboard" />}
            />
            <Route
              path="/signup"
              element={!user ? <Signup setUser={setUser} /> : <Navigate to="/staff/dashboard" />}
            />
            <Route
              path="/forgot-password"
              element={!user ? <ForgotPassword /> : <Navigate to="/staff/dashboard" />}
            />
            <Route
              path="/reset-password"
              element={!user ? <ResetPassword /> : <Navigate to="/staff/dashboard" />}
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
                  path="/staff/inventory"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('products') ? <Products /> : <Navigate to="/staff/dashboard" />}
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/customers"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('customers') ? <Customers /> : <Navigate to="/staff/dashboard" />}
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/suppliers"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('suppliers') ? <Suppliers /> : <Navigate to="/staff/dashboard" />}
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/sales"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('sales') ? <Sales /> : <Navigate to="/staff/dashboard" />}
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/purchases"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('purchases') ? <Purchases /> : <Navigate to="/staff/dashboard" />}
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/payments"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('payments') ? <Payments /> : <Navigate to="/staff/dashboard" />}
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/reports"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('reports') ? <Reports /> : <Navigate to="/staff/dashboard" />}
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/ledger"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      {hasPermission('reports') ? <PartyLedger /> : <Navigate to="/staff/dashboard" />}
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/rmas"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      <RMAs user={user} />
                    </StaffLayout>
                  }
                />
                <Route
                  path="/staff/orders"
                  element={
                    <StaffLayout user={user} onLogout={handleLogout}>
                      <RetailerOrders user={user} />
                    </StaffLayout>
                  }
                />
              </>
            )}

            {/* Admin-only routes */}
            {user && user.role === 'admin' && (
              <Route
                path="/staff/settings"
                element={
                  <StaffLayout user={user} onLogout={handleLogout}>
                    <Users />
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
                  path="/retailer/dashboard"
                  element={
                    <RetailerLayout user={user} onLogout={handleLogout}>
                      <RetailerDashboard user={user} />
                    </RetailerLayout>
                  }
                />
                <Route
                  path="/retailer/products"
                  element={
                    <RetailerLayout user={user} onLogout={handleLogout}>
                      <RetailerProducts />
                    </RetailerLayout>
                  }
                />
                <Route
                  path="/retailer/orders"
                  element={
                    <RetailerLayout user={user} onLogout={handleLogout}>
                      <RetailerOrders user={user} />
                    </RetailerLayout>
                  }
                />
                <Route
                  path="/retailer/repairs"
                  element={
                    <RetailerLayout user={user} onLogout={handleLogout}>
                      <RetailerRepairs />
                    </RetailerLayout>
                  }
                />
                <Route
                  path="/retailer/invoices"
                  element={
                    <RetailerLayout user={user} onLogout={handleLogout}>
                      <RetailerInvoices />
                    </RetailerLayout>
                  }
                />
                <Route
                  path="/retailer/account"
                  element={
                    <RetailerLayout user={user} onLogout={handleLogout}>
                      <RetailerAccount />
                    </RetailerLayout>
                  }
                />
                <Route
                  path="/retailer/ledger"
                  element={
                    <RetailerLayout user={user} onLogout={handleLogout}>
                      <RetailerLedger />
                    </RetailerLayout>
                  }
                />
              </>
            )}

            {/* ============================================= */}
            {/* LEGACY ROUTES (For Backward Compatibility) */}
            {/* ============================================= */}
            {user && (user.role === 'admin' || user.role === 'staff') && (
              <>
                <Route path="/products" element={<Navigate to="/staff/inventory" />} />
                <Route path="/customers" element={<Navigate to="/staff/customers" />} />
                <Route path="/suppliers" element={<Navigate to="/staff/suppliers" />} />
                <Route path="/sales" element={<Navigate to="/staff/sales" />} />
                <Route path="/purchases" element={<Navigate to="/staff/purchases" />} />
                <Route path="/payments" element={<Navigate to="/staff/payments" />} />
                <Route path="/reports" element={<Navigate to="/staff/reports" />} />
                <Route path="/users" element={<Navigate to="/staff/settings" />} />
                <Route path="/repair-jobs" element={<Navigate to="/staff/repairs" />} />
                <Route path="/rmas" element={<Navigate to="/staff/rmas" />} />
              </>
            )}

            {user && user.role === 'retailer' && (
              <>
                <Route path="/retailer/rmas" element={<Navigate to="/retailer/orders" />} />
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
                    <Navigate to="/retailer/dashboard" />
                  ) : (
                    <Navigate to="/staff/dashboard" />
                  )
                ) : (
                  <Navigate to="/login" />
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