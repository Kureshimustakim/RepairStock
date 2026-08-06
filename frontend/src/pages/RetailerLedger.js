import { useState, useEffect } from 'react';
import { axiosInstance } from '../App';
import { Card } from '../components/ui/card';
import { toast } from 'sonner';

export default function RetailerLedger() {
  const [ledger, setLedger] = useState([]);
  const [balance, setBalance] = useState(null);

  useEffect(() => {
    fetchLedger();
    fetchBalance();
  }, []);

  const fetchLedger = async () => {
    try {
      const res = await axiosInstance.get('/retailer/ledger');
      setLedger(res.data);
    } catch (error) {
      toast.error('Failed to load ledger');
    }
  };

  const fetchBalance = async () => {
    try {
      const res = await axiosInstance.get('/retailer/credit-balance');
      setBalance(res.data);
    } catch (error) {
      console.error('Failed to load balance');
    }
  };



  return (
    <div className="space-y-8 animate-fadeIn" data-testid="retailer-ledger-page">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">Ledger & Transactions</h1>
        <p className="text-gray-600 text-base font-medium">
          View orders and payment history tied to your account
        </p>
      </div>

      {balance && (
        <Card className="card-premium p-6 premium-surface hover-lift">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">
                Outstanding Balance
              </p>
              <p className="text-3xl font-bold text-gradient-danger">
                ₹{(balance.total_outstanding ?? 0).toFixed(2)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-600">Total Orders: {balance.order_count}</p>
            </div>
          </div>
        </Card>
      )}

      <Card className="card-premium p-6 premium-surface">
        <h2 className="text-xl font-semibold mb-4">Payment Details</h2>
        <p className="text-sm text-gray-500 mb-4">Use the details below to make a payment. Your balance will be updated by the shop after confirmation.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">UPI ID</p>
            <p className="text-lg font-bold text-gray-900">realmobilecare@upi</p>
            <p className="text-xs text-gray-400 mt-1">Pay via Google Pay, PhonePe, Paytm</p>
          </div>
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1">Bank Transfer</p>
            <p className="text-sm font-medium text-gray-900">A/C: XXXX XXXX XXXX</p>
            <p className="text-sm text-gray-600">IFSC: XXXXXXX</p>
            <p className="text-xs text-gray-400 mt-1">Real Mobile Care</p>
          </div>
        </div>
        <p className="text-xs text-gray-400 mt-4 italic">After payment, inform the shop. Your outstanding balance will be updated within 24 hours.</p>
      </Card>

      <Card className="card-premium p-6 premium-surface">
        <h2 className="text-xl font-semibold mb-4">Transaction History</h2>
        {ledger.length === 0 ? (
          <p className="text-gray-600">No entries found</p>
        ) : (
          <div className="space-y-3">
            {ledger.map((entry, idx) => {
              if (entry.entry_type === 'order') {
                return (
                  <div key={entry.order_id || entry.id || `order-${idx}`} className="flex justify-between p-3 bg-gray-50 rounded">
                    <div>
                      <span className="font-semibold">Order {entry.order_id}</span>
                      <div className="text-sm text-gray-600">
                        {entry.status} | {entry.payment_status}
                      </div>
                    </div>
                    <div>
                      <span className="font-semibold">
                        ₹{((entry.total ?? 0) - (entry.paid_amount || 0)).toFixed(2)} due
                      </span>
                    </div>
                  </div>
                );
              }
              // payment entry
              return (
                <div key={entry.id || `payment-${idx}`} className="flex justify-between p-3 bg-green-50 rounded">
                  <div>
                    <span className="font-semibold">Payment</span>
                    <div className="text-sm text-gray-600">{entry.payment_method}</div>
                  </div>
                  <div>
                    <span className="font-semibold">₹{(entry.amount ?? 0).toFixed(2)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
