import { useState, useEffect } from 'react';
import { axiosInstance } from '../App';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { toast } from 'sonner';

export default function RetailerLedger() {
  const [ledger, setLedger] = useState([]);
  const [balance, setBalance] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [notes, setNotes] = useState('');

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

  const handlePayment = async () => {
    if (!paymentAmount || isNaN(paymentAmount) || Number(paymentAmount) <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    try {
      await axiosInstance.post('/retailer/payments', {
        amount: Number(paymentAmount),
        payment_method: paymentMethod,
        notes,
      });
      toast.success('Payment recorded');
      setPaymentAmount('');
      setNotes('');
      fetchLedger();
      fetchBalance();
    } catch (error) {
      toast.error('Unable to submit payment');
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn" data-testid="retailer-ledger-page">
      <div>
        <h1 className="text-4xl font-bold text-gradient-primary mb-2">Ledger & Transactions</h1>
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
                ₹{balance.total_outstanding.toFixed(2)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-600">Total Orders: {balance.order_count}</p>
            </div>
          </div>
        </Card>
      )}

      <Card className="card-premium p-6 premium-surface">
        <h2 className="text-xl font-semibold mb-4">Record a Payment</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Input
            placeholder="Amount"
            value={paymentAmount}
            onChange={(e) => setPaymentAmount(e.target.value)}
            className="input-premium"
          />
          <Input
            placeholder="Method (Cash/Cheque/Online)"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="input-premium"
          />
          <Input
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-premium"
          />
          <Button onClick={handlePayment} className="btn-premium">
            Submit
          </Button>
        </div>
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
                  <div key={idx} className="flex justify-between p-3 bg-gray-50 rounded">
                    <div>
                      <span className="font-semibold">Order {entry.order_id}</span>
                      <div className="text-sm text-gray-600">
                        {entry.status} | {entry.payment_status}
                      </div>
                    </div>
                    <div>
                      <span className="font-semibold">
                        ₹{(entry.total - (entry.paid_amount || 0)).toFixed(2)} due
                      </span>
                    </div>
                  </div>
                );
              }
              // payment entry
              return (
                <div key={idx} className="flex justify-between p-3 bg-green-50 rounded">
                  <div>
                    <span className="font-semibold">Payment</span>
                    <div className="text-sm text-gray-600">{entry.payment_method}</div>
                  </div>
                  <div>
                    <span className="font-semibold">₹{entry.amount.toFixed(2)}</span>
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
