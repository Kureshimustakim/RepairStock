import { useState, useEffect } from 'react';
import { axiosInstance } from '../App';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { toast } from 'sonner';
import { FileText, Download, Calendar, TrendingUp, TrendingDown, IndianRupee, Users, Truck, ShoppingBag } from 'lucide-react';

export default function Reports() {
  const [dateRange, setDateRange] = useState({
    start_date: '',
    end_date: '',
  });
  const [salesReport, setSalesReport] = useState(null);
  const [profitLossReport, setProfitLossReport] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [customerStatement, setCustomerStatement] = useState(null);
  const [supplierStatement, setSupplierStatement] = useState(null);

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

  const generateCustomerStatement = async () => {
    if (!selectedCustomer) {
      toast.error('Please select a customer');
      return;
    }
    try {
      const res = await axiosInstance.get(`/reports/customer/${selectedCustomer}`);
      setCustomerStatement(res.data);
      toast.success('Customer statement generated');
    } catch (error) {
      toast.error('Failed to generate customer statement');
    }
  };

  const generateSupplierStatement = async () => {
    if (!selectedSupplier) {
      toast.error('Please select a supplier');
      return;
    }
    try {
      const res = await axiosInstance.get(`/reports/supplier/${selectedSupplier}`);
      setSupplierStatement(res.data);
      toast.success('Supplier statement generated');
    } catch (error) {
      toast.error('Failed to generate supplier statement');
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
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">
          Reports
        </h1>
        <p className="text-gray-600 text-base font-medium">Generate detailed business reports</p>
      </div>

      <Tabs defaultValue="sales" className="space-y-6">
        <TabsList className="bg-white border border-gray-200 shadow-premium p-1 rounded-xl">
          <TabsTrigger value="sales" data-testid="sales-report-tab" className="rounded-lg font-semibold">Sales Report</TabsTrigger>
          <TabsTrigger value="profit" data-testid="profit-loss-tab" className="rounded-lg font-semibold">Profit/Loss</TabsTrigger>
          <TabsTrigger value="customer" data-testid="customer-statement-tab" className="rounded-lg font-semibold">Customer Statement</TabsTrigger>
          <TabsTrigger value="supplier" data-testid="supplier-statement-tab" className="rounded-lg font-semibold">Supplier Statement</TabsTrigger>
          <TabsTrigger value="outstanding" className="rounded-lg font-semibold">Outstanding</TabsTrigger>
        </TabsList>

        {/* Sales Report */}
        <TabsContent value="sales" className="space-y-6">
          <Card className="card-premium p-6 premium-surface">
            <div className="space-y-5">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl gradient-primary shadow-glow flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-xl font-bold text-gray-900">Date Range (Optional)</h3>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start_date" className="text-gray-700 font-bold">Start Date</Label>
                  <Input
                    id="start_date"
                    data-testid="sales-start-date-input"
                    type="date"
                    value={dateRange.start_date}
                    onChange={(e) => setDateRange({ ...dateRange, start_date: e.target.value })}
                    className="input-premium h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end_date" className="text-gray-700 font-bold">End Date</Label>
                  <Input
                    id="end_date"
                    data-testid="sales-end-date-input"
                    type="date"
                    value={dateRange.end_date}
                    onChange={(e) => setDateRange({ ...dateRange, end_date: e.target.value })}
                    className="input-premium h-11"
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
                <h3 className="text-2xl font-bold text-gray-900">Sales Summary</h3>
                <div className="grid grid-cols-3 gap-6">
                  <Card className="card-premium p-6 premium-surface hover-lift">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">Total Sales</p>
                        <p className="text-3xl font-bold text-gradient-success">
                          ₹{salesReport.summary.total_sales.toFixed(2)}
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-xl gradient-success shadow-glow flex items-center justify-center">
                        <TrendingUp className="w-7 h-7 text-white" />
                      </div>
                    </div>
                  </Card>
                  <Card className="card-premium p-6 premium-surface hover-lift">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">Total Paid</p>
                        <p className="text-3xl font-bold text-gradient-primary">
                          ₹{salesReport.summary.total_paid.toFixed(2)}
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-xl gradient-primary shadow-glow flex items-center justify-center">
                        <IndianRupee className="w-7 h-7 text-white" />
                      </div>
                    </div>
                  </Card>
                  <Card className="card-premium p-6 premium-surface hover-lift">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">Total Due</p>
                        <p className="text-3xl font-bold text-gradient-danger">
                          ₹{salesReport.summary.total_due.toFixed(2)}
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-xl gradient-danger shadow-glow flex items-center justify-center">
                        <TrendingDown className="w-7 h-7 text-white" />
                      </div>
                    </div>
                  </Card>
                </div>
                <div className="text-sm text-gray-600 font-medium pt-4 border-t border-gray-200">
                  Total Transactions: <span className="font-bold text-gray-900">{salesReport.summary.count}</span>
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
                <h3 className="text-xl font-bold text-gray-900">Date Range (Optional)</h3>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="pl_start_date" className="text-gray-700 font-bold">Start Date</Label>
                  <Input
                    id="pl_start_date"
                    data-testid="profit-start-date-input"
                    type="date"
                    value={dateRange.start_date}
                    onChange={(e) => setDateRange({ ...dateRange, start_date: e.target.value })}
                    className="input-premium h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pl_end_date" className="text-gray-700 font-bold">End Date</Label>
                  <Input
                    id="pl_end_date"
                    data-testid="profit-end-date-input"
                    type="date"
                    value={dateRange.end_date}
                    onChange={(e) => setDateRange({ ...dateRange, end_date: e.target.value })}
                    className="input-premium h-11"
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
                <h3 className="text-2xl font-bold text-gray-900">Profit & Loss Summary</h3>
                <div className="grid grid-cols-3 gap-6">
                  <Card className="card-premium p-6 premium-surface hover-lift">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">Total Revenue</p>
                        <p className="text-3xl font-bold text-gradient-success">
                          ₹{profitLossReport.total_revenue.toFixed(2)}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {profitLossReport.sales_count} sales
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-xl gradient-success shadow-glow flex items-center justify-center">
                        <TrendingUp className="w-7 h-7 text-white" />
                      </div>
                    </div>
                  </Card>
                  <Card className="card-premium p-6 premium-surface hover-lift">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">Total Cost</p>
                        <p className="text-3xl font-bold text-gradient-danger">
                          ₹{profitLossReport.total_cost.toFixed(2)}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {profitLossReport.purchases_count} purchases
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-xl gradient-danger shadow-glow flex items-center justify-center">
                        <TrendingDown className="w-7 h-7 text-white" />
                      </div>
                    </div>
                  </Card>
                  <Card className={`card-premium p-6 premium-surface hover-lift ${profitLossReport.profit >= 0 ? 'border-green-200' : 'border-orange-200'
                    }`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">
                          {profitLossReport.profit >= 0 ? 'Profit' : 'Loss'}
                        </p>
                        <p className={`text-3xl font-bold ${profitLossReport.profit >= 0 ? 'text-gradient-success' : 'text-gradient-warning'
                          }`}>
                          ₹{Math.abs(profitLossReport.profit).toFixed(2)}
                        </p>
                      </div>
                      <div className={`w-14 h-14 rounded-xl shadow-glow flex items-center justify-center ${profitLossReport.profit >= 0 ? 'gradient-success' : 'gradient-warning'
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

        {/* Customer Statement */}
        <TabsContent value="customer" className="space-y-6">
          <Card className="card-premium p-6 premium-surface">
            <div className="space-y-5">
              <h3 className="text-xl font-bold text-gray-900">Select Customer</h3>
              <div className="flex space-x-3">
                <select
                  value={selectedCustomer}
                  onChange={(e) => setSelectedCustomer(e.target.value)}
                  data-testid="customer-select"
                  className="input-premium flex-1 h-11"
                >
                  <option value="">Select Customer</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name}
                    </option>
                  ))}
                </select>
                <Button onClick={generateCustomerStatement} data-testid="generate-customer-statement-button" className="btn-premium h-11 px-6">
                  <FileText className="w-4 h-4 mr-2" />
                  Generate
                </Button>
              </div>
            </div>
          </Card>

          {customerStatement && (
            <Card className="card-premium p-6 premium-surface">
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900">{customerStatement.customer.name}</h3>
                    <p className="text-sm text-gray-600 font-medium mt-1">{customerStatement.customer.phone}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-1">Outstanding Balance</p>
                    <p className="text-3xl font-bold text-gradient-danger">
                      ₹{customerStatement.customer.outstanding_balance.toFixed(2)}
                    </p>
                  </div>
                </div>
                <div className="pt-4">
                  <h4 className="font-bold text-gray-900 mb-4 text-lg">Recent Transactions</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <Card className="card-premium p-4 premium-surface">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl gradient-success shadow-glow flex items-center justify-center">
                          <TrendingUp className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 font-medium">Total Sales</p>
                          <p className="text-xl font-bold text-gray-900">
                            {customerStatement.sales.length} (₹{customerStatement.sales.reduce((sum, s) => sum + s.total, 0).toFixed(2)})
                          </p>
                        </div>
                      </div>
                    </Card>
                    <Card className="card-premium p-4 premium-surface">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl gradient-primary shadow-glow flex items-center justify-center">
                          <IndianRupee className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 font-medium">Total Payments</p>
                          <p className="text-xl font-bold text-gray-900">
                            {customerStatement.payments.length} (₹{customerStatement.payments.reduce((sum, p) => sum + p.amount, 0).toFixed(2)})
                          </p>
                        </div>
                      </div>
                    </Card>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </TabsContent>

        {/* Supplier Statement */}
        <TabsContent value="supplier" className="space-y-6">
          <Card className="card-premium p-6 premium-surface">
            <div className="space-y-5">
              <h3 className="text-xl font-bold text-gray-900">Select Supplier</h3>
              <div className="flex space-x-3">
                <select
                  value={selectedSupplier}
                  onChange={(e) => setSelectedSupplier(e.target.value)}
                  data-testid="supplier-select"
                  className="input-premium flex-1 h-11"
                >
                  <option value="">Select Supplier</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
                <Button onClick={generateSupplierStatement} data-testid="generate-supplier-statement-button" className="btn-premium h-11 px-6">
                  <FileText className="w-4 h-4 mr-2" />
                  Generate
                </Button>
              </div>
            </div>
          </Card>

          {supplierStatement && (
            <Card className="card-premium p-6 premium-surface">
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900">{supplierStatement.supplier.name}</h3>
                    <p className="text-sm text-gray-600 font-medium mt-1">{supplierStatement.supplier.phone}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-1">Outstanding Balance</p>
                    <p className="text-3xl font-bold text-gradient-danger">
                      ₹{supplierStatement.supplier.outstanding_balance.toFixed(2)}
                    </p>
                  </div>
                </div>
                <div className="pt-4">
                  <h4 className="font-bold text-gray-900 mb-4 text-lg">Recent Transactions</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <Card className="card-premium p-4 premium-surface">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl gradient-warm shadow-glow flex items-center justify-center">
                          <ShoppingBag className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 font-medium">Total Purchases</p>
                          <p className="text-xl font-bold text-gray-900">
                            {supplierStatement.purchases.length} (₹{supplierStatement.purchases.reduce((sum, p) => sum + p.total, 0).toFixed(2)})
                          </p>
                        </div>
                      </div>
                    </Card>
                    <Card className="card-premium p-4 premium-surface">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl gradient-primary shadow-glow flex items-center justify-center">
                          <IndianRupee className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 font-medium">Total Payments</p>
                          <p className="text-xl font-bold text-gray-900">
                            {supplierStatement.payments.length} (₹{supplierStatement.payments.reduce((sum, p) => sum + p.amount, 0).toFixed(2)})
                          </p>
                        </div>
                      </div>
                    </Card>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </TabsContent>

        {/* Outstanding Report */}
        <TabsContent value="outstanding" className="space-y-6">
          <OutstandingReport />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function OutstandingReport() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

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

  if (loading) return <p className="text-center py-8 text-gray-500">Loading...</p>;
  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="card-premium p-6 premium-surface">
          <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">Total Receivable</p>
          <p className="text-3xl font-bold text-green-600">₹{(data.receivable.total || 0).toLocaleString('en-IN')}</p>
          <p className="text-xs text-gray-500 mt-1">{data.receivable.count} parties</p>
        </Card>
        <Card className="card-premium p-6 premium-surface">
          <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">Total Payable</p>
          <p className="text-3xl font-bold text-red-600">₹{(data.payable.total || 0).toLocaleString('en-IN')}</p>
          <p className="text-xs text-gray-500 mt-1">{data.payable.count} parties</p>
        </Card>
        <Card className="card-premium p-6 premium-surface">
          <p className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-2">Net Position</p>
          <p className={`text-3xl font-bold ${data.net_position >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            ₹{Math.abs(data.net_position || 0).toLocaleString('en-IN')}
            <span className="text-sm font-normal ml-2">{data.net_position >= 0 ? '(You are owed)' : '(You owe)'}</span>
          </p>
        </Card>
      </div>

      {/* Parties Lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="card-premium p-6 premium-surface">
          <h3 className="font-bold text-lg mb-4 text-green-700">
            <Users className="w-5 h-5 inline mr-2" />
            Customers Who Owe You
          </h3>
          {data.receivable.parties.length === 0 ? (
            <p className="text-gray-500 text-sm">No outstanding receivables</p>
          ) : (
            <div className="space-y-2">
              {data.receivable.parties.map((party) => (
                <div key={party.id} className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-100">
                  <div>
                    <p className="font-semibold text-sm">{party.name}</p>
                    <p className="text-xs text-gray-500">{party.phone}</p>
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
            <p className="text-gray-500 text-sm">No outstanding payables</p>
          ) : (
            <div className="space-y-2">
              {data.payable.parties.map((party) => (
                <div key={party.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-100">
                  <div>
                    <p className="font-semibold text-sm">{party.name}</p>
                    <p className="text-xs text-gray-500">{party.phone}</p>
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
