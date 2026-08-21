import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { axiosInstance } from '../App';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Label } from '../components/ui/label';
import DatePicker from '../components/DatePicker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { toast } from 'sonner';
import { FileText, Download, Calendar, TrendingUp, TrendingDown, IndianRupee, Users, Truck, ArrowDownLeft, ArrowUpRight, Wrench, Share2, Wallet, Package } from 'lucide-react';

export default function Reports({ user }) {
  const [searchParams] = useSearchParams();
  const [dateRange, setDateRange] = useState({
    start_date: '',
    end_date: '',
  });
  const [salesReport, setSalesReport] = useState(null);
  const [profitLossReport, setProfitLossReport] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const initialTab = searchParams.get('tab') === 'ledger' || (searchParams.get('party') && searchParams.get('id'))
    ? 'ledger'
    : (searchParams.get('tab') || 'sales');

  useEffect(() => {
    fetchCustomers();
    fetchSuppliers();
  }, []);

  const fetchCustomers = async () => {
    try {
      const res = await axiosInstance.get('/customers');
      setCustomers(res.data);
    } catch (error) {
      console.error('Failed to load customers');
    }
  };

  const fetchSuppliers = async () => {
    try {
      const res = await axiosInstance.get('/suppliers');
      setSuppliers(res.data);
    } catch (error) {
      console.error('Failed to load suppliers');
    }
  };

  const generateSalesReport = async () => {
    try {
      const params = dateRange.start_date && dateRange.end_date ? dateRange : {};
      const res = await axiosInstance.get('/reports/sales', { params });
      setSalesReport(res.data);
      toast.success('Sales report generated');
    } catch (error) {
      toast.error('Failed to generate sales report');
    }
  };

  const generateProfitLossReport = async () => {
    try {
      const params = dateRange.start_date && dateRange.end_date ? dateRange : {};
      const res = await axiosInstance.get('/reports/profit-loss', { params });
      setProfitLossReport(res.data);
      toast.success('Profit/Loss report generated');
    } catch (error) {
      toast.error('Failed to generate profit/loss report');
    }
  };

  const downloadSalesPDF = async () => {
    try {
      const params = dateRange.start_date && dateRange.end_date ? dateRange : {};
      const res = await axiosInstance.get('/reports/sales/pdf', {
        params,
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'sales_report.pdf');
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('PDF downloaded successfully');
    } catch (error) {
      toast.error('Failed to download PDF');
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn" data-testid="reports-page">
      {/* Premium Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Reports
        </h1>
        <p className="text-muted-foreground text-base font-medium">Generate detailed business reports</p>
      </div>

      <Tabs defaultValue={initialTab} className="space-y-6">
        <TabsList className="w-full bg-card border border-border shadow-premium p-1 rounded-xl">
          <TabsTrigger value="sales" data-testid="sales-report-tab" className="rounded-lg font-semibold">Sales Report</TabsTrigger>
          <TabsTrigger value="profit" data-testid="profit-loss-tab" className="rounded-lg font-semibold">Profit/Loss</TabsTrigger>
          <TabsTrigger value="ledger" data-testid="ledger-tab" className="rounded-lg font-semibold">Ledger</TabsTrigger>
          <TabsTrigger value="outstanding" className="rounded-lg font-semibold">Outstanding</TabsTrigger>
          <TabsTrigger value="business" className="rounded-lg font-semibold">Business</TabsTrigger>
        </TabsList>

        {/* Sales Report */}
        <TabsContent value="sales" className="space-y-6">
          <Card className="card-premium p-6 premium-surface">
            <div className="space-y-5">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl gradient-primary shadow-glow flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-xl font-bold text-foreground">Date Range (Optional)</h3>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start_date" className="text-foreground font-bold">Start Date</Label>
                  <DatePicker
                    id="start_date"
                    data-testid="sales-start-date-input"
                    value={dateRange.start_date}
                    onChange={(val) => setDateRange({ ...dateRange, start_date: val })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end_date" className="text-foreground font-bold">End Date</Label>
                  <DatePicker
                    id="end_date"
                    data-testid="sales-end-date-input"
                    value={dateRange.end_date}
                    onChange={(val) => setDateRange({ ...dateRange, end_date: val })}
                  />
                </div>
              </div>
              <div className="flex space-x-3">
                <Button onClick={generateSalesReport} data-testid="generate-sales-report-button" className="btn-premium h-11 px-6">
                  <FileText className="w-4 h-4 mr-2" />
                  Generate Report
                </Button>
                {salesReport && (
                  <Button onClick={downloadSalesPDF} variant="outline" data-testid="download-sales-pdf-button" className="h-11 px-6">
                    <Download className="w-4 h-4 mr-2" />
                    Download PDF
                  </Button>
                )}
              </div>
            </div>
          </Card>

          {salesReport && (
            <Card className="card-premium p-6 premium-surface">
              <div className="space-y-6">
                <h3 className="text-2xl font-bold text-foreground">Sales Summary</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  <Card className="card-premium p-6 premium-surface hover-lift">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Total Sales</p>
                        <p className="text-3xl font-bold text-gradient-success truncate">
                          ₹{salesReport.summary.total_sales.toFixed(2)}
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-xl gradient-success shadow-glow flex items-center justify-center shrink-0">
                        <TrendingUp className="w-7 h-7 text-white" />
                      </div>
                    </div>
                  </Card>
                  <Card className="card-premium p-6 premium-surface hover-lift">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Total Paid</p>
                        <p className="text-3xl font-bold text-gradient-primary truncate">
                          ₹{salesReport.summary.total_paid.toFixed(2)}
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-xl gradient-primary shadow-glow flex items-center justify-center shrink-0">
                        <IndianRupee className="w-7 h-7 text-white" />
                      </div>
                    </div>
                  </Card>
                  <Card className="card-premium p-6 premium-surface hover-lift">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Total Due</p>
                        <p className="text-3xl font-bold text-gradient-danger truncate">
                          ₹{salesReport.summary.total_due.toFixed(2)}
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-xl gradient-danger shadow-glow flex items-center justify-center shrink-0">
                        <TrendingDown className="w-7 h-7 text-white" />
                      </div>
                    </div>
                  </Card>
                  <Card className="card-premium p-6 premium-surface hover-lift">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Repair Revenue</p>
                        <p className="text-3xl font-bold text-cyan-600 truncate">
                          ₹{(salesReport.summary.total_repair_revenue || 0).toFixed(2)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">{salesReport.summary.repair_count || 0} repairs</p>
                      </div>
                      <div className="w-14 h-14 rounded-xl gradient-cool shadow-glow flex items-center justify-center shrink-0">
                        <Wrench className="w-7 h-7 text-white" />
                      </div>
                    </div>
                  </Card>
                </div>
                <div className="text-sm text-muted-foreground font-medium pt-4 border-t border-border">
                  Total Transactions: <span className="font-bold text-foreground">{salesReport.summary.count}</span>
                </div>
              </div>
            </Card>
          )}
        </TabsContent>

        {/* Profit/Loss Report */}
        <TabsContent value="profit" className="space-y-6">
          <Card className="card-premium p-6 premium-surface">
            <div className="space-y-5">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl gradient-primary shadow-glow flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-xl font-bold text-foreground">Date Range (Optional)</h3>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="pl_start_date" className="text-foreground font-bold">Start Date</Label>
                  <DatePicker
                    id="pl_start_date"
                    data-testid="profit-start-date-input"
                    value={dateRange.start_date}
                    onChange={(val) => setDateRange({ ...dateRange, start_date: val })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pl_end_date" className="text-foreground font-bold">End Date</Label>
                  <DatePicker
                    id="pl_end_date"
                    data-testid="profit-end-date-input"
                    value={dateRange.end_date}
                    onChange={(val) => setDateRange({ ...dateRange, end_date: val })}
                  />
                </div>
              </div>
              <Button onClick={generateProfitLossReport} data-testid="generate-profit-loss-button" className="btn-premium h-11 px-6">
                <FileText className="w-4 h-4 mr-2" />
                Generate Report
              </Button>
            </div>
          </Card>

          {profitLossReport && (
            <Card className="card-premium p-6 premium-surface">
              <div className="space-y-6">
                <h3 className="text-2xl font-bold text-foreground">Profit & Loss Summary</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  <Card className="card-premium p-6 premium-surface hover-lift">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Total Revenue</p>
                        <p className="text-3xl font-bold text-gradient-success truncate">
                          ₹{profitLossReport.total_revenue.toFixed(2)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {profitLossReport.sales_count} sales
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-xl gradient-success shadow-glow flex items-center justify-center shrink-0">
                        <TrendingUp className="w-7 h-7 text-white" />
                      </div>
                    </div>
                  </Card>
                  <Card className="card-premium p-6 premium-surface hover-lift">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Repair Revenue</p>
                        <p className="text-3xl font-bold text-cyan-600 truncate">
                          ₹{(profitLossReport.repair_revenue || 0).toFixed(2)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {profitLossReport.repairs_count || 0} repairs
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-xl gradient-cool shadow-glow flex items-center justify-center shrink-0">
                        <Wrench className="w-7 h-7 text-white" />
                      </div>
                    </div>
                  </Card>
                  <Card className="card-premium p-6 premium-surface hover-lift">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Total Cost</p>
                        <p className="text-3xl font-bold text-gradient-danger truncate">
                          ₹{profitLossReport.total_cost.toFixed(2)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {profitLossReport.purchases_count} purchases
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-xl gradient-danger shadow-glow flex items-center justify-center shrink-0">
                        <TrendingDown className="w-7 h-7 text-white" />
                      </div>
                    </div>
                  </Card>
                  <Card className={`card-premium p-6 premium-surface hover-lift ${profitLossReport.profit >= 0 ? 'border-green-200' : 'border-orange-200'
                    }`}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">
                          {profitLossReport.profit >= 0 ? 'Profit' : 'Loss'}
                        </p>
                        <p className={`text-3xl font-bold truncate ${profitLossReport.profit >= 0 ? 'text-gradient-success' : 'text-gradient-warning'
                          }`}>
                          ₹{Math.abs(profitLossReport.profit).toFixed(2)}
                        </p>
                      </div>
                      <div className={`w-14 h-14 rounded-xl shadow-glow flex items-center justify-center shrink-0 ${profitLossReport.profit >= 0 ? 'gradient-success' : 'gradient-warning'
                        }`}>
                        {profitLossReport.profit >= 0 ? (
                          <TrendingUp className="w-7 h-7 text-white" />
                        ) : (
                          <TrendingDown className="w-7 h-7 text-white" />
                        )}
                      </div>
                    </div>
                  </Card>
                </div>
              </div>
            </Card>
          )}
        </TabsContent>

        {/* Ledger */}
        <TabsContent value="ledger" className="space-y-6">
          <LedgerReport customers={customers} suppliers={suppliers} />
        </TabsContent>

        {/* Outstanding Report */}
        <TabsContent value="outstanding" className="space-y-6">
          <OutstandingReport user={user} />
        </TabsContent>

        {/* Business Analytics */}
        <TabsContent value="business" className="space-y-6">
          <BusinessAnalytics />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function BusinessAnalytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchSummary = async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get('/dashboard/day-summary');
      setData(res.data);
    } catch (error) {
      toast.error('Failed to load business summary');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN')}`;

  if (loading) return <p className="text-center py-8 text-muted-foreground">Loading...</p>;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <Card className="card-premium p-6 premium-surface hover-lift">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Cash in Hand</p>
              <p className={`text-3xl font-bold truncate ${data.cash_in_hand_estimate >= 0 ? 'text-gradient-success' : 'text-gradient-danger'}`}>
                {fmt(data.cash_in_hand_estimate)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">Today's net cash movement</p>
            </div>
            <div className="w-14 h-14 rounded-xl gradient-success shadow-glow flex items-center justify-center shrink-0">
              <Wallet className="w-7 h-7 text-white" />
            </div>
          </div>
        </Card>
        <Card className="card-premium p-6 premium-surface hover-lift">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Stock in Hand</p>
              <p className="text-3xl font-bold text-gradient-primary truncate">{fmt(data.stock_in_hand)}</p>
              <p className="text-xs text-muted-foreground mt-1">Inventory value, at cost price</p>
            </div>
            <div className="w-14 h-14 rounded-xl gradient-primary shadow-glow flex items-center justify-center shrink-0">
              <Package className="w-7 h-7 text-white" />
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h3 className="font-bold text-lg mb-4">Today's Movement — {data.date}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-sm">
          <div className="flex justify-between py-1.5 border-b">
            <span className="text-muted-foreground">Sales ({data.sales.count})</span>
            <span className="font-semibold">{fmt(data.sales.total)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b">
            <span className="text-muted-foreground">Credit given today</span>
            <span className="font-semibold text-red-600">{fmt(data.sales.credit_given)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b">
            <span className="text-muted-foreground">Received from customers</span>
            <span className="font-semibold text-green-600">{fmt(data.collections.from_customers)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b">
            <span className="text-muted-foreground">Paid to suppliers</span>
            <span className="font-semibold text-red-600">{fmt(data.collections.to_suppliers)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b">
            <span className="text-muted-foreground">Business expenses</span>
            <span className="font-semibold text-red-600">{fmt(data.collections.expenses)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b">
            <span className="text-muted-foreground">Purchases ({data.purchases.count})</span>
            <span className="font-semibold">{fmt(data.purchases.total)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b">
            <span className="text-muted-foreground">New repair jobs</span>
            <span className="font-semibold">{data.repairs.new}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b">
            <span className="text-muted-foreground">Repairs completed</span>
            <span className="font-semibold">{data.repairs.completed}</span>
          </div>
        </div>
      </Card>
    </div>
  );
}

function OutstandingReport({ user }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sendingReminders, setSendingReminders] = useState(false);

  const fetchOutstanding = async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get('/reports/outstanding');
      setData(res.data);
    } catch (error) {
      toast.error('Failed to load outstanding report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOutstanding();
  }, []);

  const sendReminders = async () => {
    setSendingReminders(true);
    try {
      const res = await axiosInstance.post('/notifications/overdue-reminders', { days_overdue: 7 });
      const totalSent = (res.data.sent || 0) + (res.data.retailer_sent || 0);
      const totalFailed = (res.data.failed || 0) + (res.data.retailer_failed || 0);
      if (totalSent === 0 && totalFailed === 0) {
        toast.info('No customers are overdue by 7+ days since their last purchase.');
      } else {
        toast.success(`Reminders sent: ${totalSent}${totalFailed > 0 ? ` (${totalFailed} failed)` : ''}`);
      }
    } catch (error) {
      toast.error('Failed to send reminders');
    } finally {
      setSendingReminders(false);
    }
  };

  if (loading) return <p className="text-center py-8 text-muted-foreground">Loading...</p>;
  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="card-premium p-6 premium-surface">
          <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Total Receivable</p>
          <p className="text-3xl font-bold text-green-600">₹{(data.receivable.total || 0).toLocaleString('en-IN')}</p>
          <p className="text-xs text-muted-foreground mt-1">{data.receivable.count} parties</p>
        </Card>
        <Card className="card-premium p-6 premium-surface">
          <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Total Payable</p>
          <p className="text-3xl font-bold text-red-600">₹{(data.payable.total || 0).toLocaleString('en-IN')}</p>
          <p className="text-xs text-muted-foreground mt-1">{data.payable.count} parties</p>
        </Card>
        <Card className="card-premium p-6 premium-surface">
          <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Net Position</p>
          <p className={`text-3xl font-bold ${data.net_position >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            ₹{Math.abs(data.net_position || 0).toLocaleString('en-IN')}
            <span className="text-sm font-normal ml-2">{data.net_position >= 0 ? '(You are owed)' : '(You owe)'}</span>
          </p>
        </Card>
      </div>

      {/* Parties Lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="card-premium p-6 premium-surface">
          <div className="flex items-center justify-between mb-4 gap-2">
            <h3 className="font-bold text-lg text-green-700">
              <Users className="w-5 h-5 inline mr-2" />
              Customers Who Owe You
            </h3>
            {user?.role === 'admin' && data.receivable.parties.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={sendReminders}
                disabled={sendingReminders}
                title="Sends an SMS/WhatsApp reminder to customers overdue 7+ days since their last purchase"
              >
                {sendingReminders ? 'Sending...' : 'Send Reminders'}
              </Button>
            )}
          </div>
          {data.receivable.parties.length === 0 ? (
            <p className="text-muted-foreground text-sm">No outstanding receivables</p>
          ) : (
            <div className="space-y-2">
              {data.receivable.parties.map((party) => (
                <div key={party.id} className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-100">
                  <div>
                    <p className="font-semibold text-sm">{party.name}</p>
                    <p className="text-xs text-muted-foreground">{party.phone}</p>
                  </div>
                  <p className="font-bold text-green-700">₹{(party.outstanding_balance || 0).toLocaleString('en-IN')}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="card-premium p-6 premium-surface">
          <h3 className="font-bold text-lg mb-4 text-red-700">
            <Truck className="w-5 h-5 inline mr-2" />
            Suppliers You Owe
          </h3>
          {data.payable.parties.length === 0 ? (
            <p className="text-muted-foreground text-sm">No outstanding payables</p>
          ) : (
            <div className="space-y-2">
              {data.payable.parties.map((party) => (
                <div key={party.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-100">
                  <div>
                    <p className="font-semibold text-sm">{party.name}</p>
                    <p className="text-xs text-muted-foreground">{party.phone}</p>
                  </div>
                  <p className="font-bold text-red-700">₹{(party.outstanding_balance || 0).toLocaleString('en-IN')}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function LedgerReport({ customers, suppliers }) {
  const [searchParams] = useSearchParams();
  const [partyType, setPartyType] = useState(searchParams.get('party') || 'customer');
  const [selectedParty, setSelectedParty] = useState(searchParams.get('id') || '');
  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(false);

  // Retailers are still customers on the backend (same collection, same
  // /reports/ledger/customer endpoint) — just filtered to customer_type
  // === 'retailer' here, matching how Customers/Retailers are now split
  // into separate tabs elsewhere in the app.
  const isCustomerLedger = partyType !== 'supplier';
  const parties = partyType === 'supplier'
    ? suppliers
    : customers.filter(c => (c.customer_type === 'retailer') === (partyType === 'retailer'));

  const fetchLedger = async () => {
    if (!selectedParty) return toast.error('Select a party first');
    setLoading(true);
    try {
      const endpoint = isCustomerLedger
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

  // Only auto-loads for the "View Ledger" deep-link from Customers/Suppliers
  // (arrives with ?id= already set) -- manual dropdown selection on this page
  // should always require the View Ledger button, not fetch on every change.
  useEffect(() => {
    if (searchParams.get('id')) {
      fetchLedger();
    }
  }, []);

  const fmt = (val) => `₹${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  const handleShare = async () => {
    if (!ledger) return;
    const name = isCustomerLedger ? ledger.customer?.name : ledger.supplier?.name;
    const phone = isCustomerLedger ? ledger.customer?.phone : ledger.supplier?.phone;
    const balanceLine = ledger.closing_balance === 0
      ? 'Settled — no balance due.'
      : isCustomerLedger
        ? `Balance Due: ${fmt(Math.abs(ledger.closing_balance))} (you owe us)`
        : `Balance Due: ${fmt(Math.abs(ledger.closing_balance))} (we owe you)`;

    const lines = [
      `*Ledger — ${name}*`,
      phone || '',
      '',
      balanceLine,
      '',
      `${isCustomerLedger ? 'Total Sales' : 'Total Purchases'}: ${fmt(ledger.total_debit)}`,
      `${isCustomerLedger ? 'Total Received' : 'Total Paid'}: ${fmt(ledger.total_credit)}`,
      '',
      'Transactions:',
      ...ledger.entries.map((e) => {
        const date = new Date(e.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
        const amt = e.debit > 0 ? `-${fmt(e.debit)}` : `+${fmt(e.credit)}`;
        return `${date}  ${e.description}  ${amt}  (Bal: ${fmt(e.balance)})`;
      }),
    ];
    const text = lines.join('\n');

    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({ title: `Ledger — ${name}`, text, dialogTitle: 'Share Ledger' });
      } else if (navigator.share) {
        await navigator.share({ title: `Ledger — ${name}`, text });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success('Ledger copied to clipboard');
      }
    } catch (err) {
      // User cancelling the native share sheet also lands here -- don't
      // show an error toast for that, only for a real failure.
      if (err?.message && !/cancel/i.test(err.message)) {
        toast.error('Failed to share ledger');
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <Card className="p-5">
        <div className="flex flex-col md:flex-row gap-4 md:items-end">
          <div className="flex-1 space-y-1.5">
            <label className="text-sm font-medium text-foreground">Party Type</label>
            <Select value={partyType} onValueChange={(v) => { setPartyType(v); setSelectedParty(''); setLedger(null); }}>
              <SelectTrigger className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="customer">Customer</SelectItem>
                <SelectItem value="retailer">Retailer</SelectItem>
                <SelectItem value="supplier">Supplier</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex-[2] space-y-1.5">
            <label className="text-sm font-medium text-foreground capitalize">Select {partyType}</label>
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
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${isCustomerLedger ? 'bg-blue-100 text-blue-600' : 'bg-amber-100 text-amber-600'}`}>
                  {isCustomerLedger ? <Users size={22} /> : <Truck size={22} />}
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl font-bold text-foreground truncate">
                    {isCustomerLedger ? ledger.customer?.name : ledger.supplier?.name}
                  </h2>
                  <p className="text-sm text-muted-foreground truncate">
                    {isCustomerLedger ? ledger.customer?.phone : ledger.supplier?.phone}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-muted-foreground uppercase font-semibold">Closing Balance</p>
                <p className={`text-2xl font-bold ${ledger.closing_balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  {fmt(Math.abs(ledger.closing_balance))}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isCustomerLedger
                    ? (ledger.closing_balance > 0 ? 'They owe you' : 'Settled')
                    : (ledger.closing_balance > 0 ? 'You owe them' : 'Settled')
                  }
                </p>
              </div>
              <Button variant="outline" size="sm" className="gap-1.5 shrink-0" onClick={handleShare}>
                <Share2 className="w-3.5 h-3.5" /> Share
              </Button>
            </div>
          </Card>

          {/* Debit/Credit Summary */}
          <div className="grid grid-cols-2 gap-4">
            <Card className="p-4 border-l-4 border-l-red-400">
              <p className="text-xs text-muted-foreground font-semibold uppercase">
                {isCustomerLedger ? 'Total Sales (You Gave)' : 'Total Purchases (You Got)'}
              </p>
              <p className="text-xl font-bold text-red-600">{fmt(ledger.total_debit)}</p>
            </Card>
            <Card className="p-4 border-l-4 border-l-green-400">
              <p className="text-xs text-muted-foreground font-semibold uppercase">
                {isCustomerLedger ? 'Total Received (You Got)' : 'Total Paid (You Gave)'}
              </p>
              <p className="text-xl font-bold text-green-600">{fmt(ledger.total_credit)}</p>
            </Card>
          </div>

          {/* Transaction Table */}
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted border-b">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Date</th>
                    <th className="text-left px-4 py-3 font-semibold text-muted-foreground">Description</th>
                    <th className="text-right px-4 py-3 font-semibold text-red-600">
                      {isCustomerLedger ? 'You Gave' : 'You Got'}
                    </th>
                    <th className="text-right px-4 py-3 font-semibold text-green-600">
                      {isCustomerLedger ? 'You Got' : 'You Gave'}
                    </th>
                    <th className="text-right px-4 py-3 font-semibold text-muted-foreground">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {ledger.entries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-muted-foreground">No transactions found</td>
                    </tr>
                  ) : ledger.entries.map((entry, idx) => (
                    <tr key={idx} className="hover:bg-muted">
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {new Date(entry.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {entry.type === 'payment' ? (
                            <ArrowDownLeft size={14} className="text-green-500" />
                          ) : (
                            <ArrowUpRight size={14} className="text-red-500" />
                          )}
                          <span className="text-foreground">{entry.description}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-red-600">
                        {entry.debit > 0 ? fmt(entry.debit) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-green-600">
                        {entry.credit > 0 ? fmt(entry.credit) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-foreground">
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
