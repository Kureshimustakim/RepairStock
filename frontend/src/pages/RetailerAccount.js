import { useState, useEffect } from 'react';
import { axiosInstance } from '../App';
import { Card } from '../components/ui/card';
import { toast } from 'sonner';
import { User, Mail, Phone, Building2, ShieldCheck, Calendar } from 'lucide-react';

export default function RetailerAccount() {
  const [profile, setProfile] = useState(null);
  const [creditBalance, setCreditBalance] = useState(null);

  useEffect(() => {
    fetchProfile();
    fetchBalance();
  }, []);

  const fetchProfile = async () => {
    try {
      const res = await axiosInstance.get('/auth/me');
      setProfile(res.data);
    } catch {
      toast.error('Failed to load account details');
    }
  };

  const fetchBalance = async () => {
    try {
      const res = await axiosInstance.get('/retailer/credit-balance');
      setCreditBalance(res.data);
    } catch {
      // non-critical
    }
  };

  const InfoRow = ({ icon: Icon, label, value }) => (
    <div className="flex items-start gap-4 py-4 border-b border-neutral-100 last:border-0">
      <div className="w-9 h-9 bg-indigo-50 rounded-lg flex items-center justify-center flex-shrink-0">
        <Icon className="w-4 h-4 text-indigo-600" />
      </div>
      <div>
        <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-0.5">{label}</p>
        <p className="text-sm font-medium text-neutral-900">{value || '—'}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-fadeIn max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold text-neutral-900 mb-1">My Account</h1>
        <p className="text-neutral-500 text-sm">Your retailer profile and account details</p>
      </div>

      {/* Avatar + name header */}
      <Card className="p-6 flex items-center gap-5">
        <div className="w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center text-white text-2xl font-bold flex-shrink-0">
          {profile?.username?.charAt(0).toUpperCase() ?? '?'}
        </div>
        <div>
          <p className="text-xl font-bold text-neutral-900">{profile?.full_name || profile?.username}</p>
          <p className="text-sm text-neutral-500">Retailer Portal Account</p>
          <span className="inline-flex items-center gap-1 mt-1 text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
            <ShieldCheck className="w-3 h-3" /> Verified Retailer
          </span>
        </div>
      </Card>

      {/* Profile details */}
      <Card className="p-6">
        <h2 className="text-base font-semibold text-neutral-700 mb-2">Account Details</h2>
        <InfoRow icon={User} label="Username" value={profile?.username} />
        <InfoRow icon={User} label="Full Name" value={profile?.full_name} />
        <InfoRow icon={Mail} label="Email" value={profile?.email} />
        <InfoRow
          icon={Calendar}
          label="Account Type"
          value="Retailer / Wholesale"
        />
      </Card>

      {/* Credit summary */}
      {creditBalance && (
        <Card className="p-6">
          <h2 className="text-base font-semibold text-neutral-700 mb-4">Credit Summary</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-neutral-50 rounded-xl p-4">
              <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1">Outstanding Balance</p>
              <p className="text-2xl font-bold text-red-600">₹{creditBalance.total_outstanding?.toFixed(2) ?? '0.00'}</p>
            </div>
            <div className="bg-neutral-50 rounded-xl p-4">
              <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1">Total Orders</p>
              <p className="text-2xl font-bold text-indigo-600">{creditBalance.order_count ?? 0}</p>
            </div>
          </div>
        </Card>
      )}

      <p className="text-xs text-neutral-400 text-center pb-4">
        To update your account details, please contact the shop admin.
      </p>
    </div>
  );
}
