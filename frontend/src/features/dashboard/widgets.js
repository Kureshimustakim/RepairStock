// Registry of dashboard widgets. Adding a new widget later is just: add an
// entry here, add one line to Dashboard.jsx's renderer map. The customize
// dialog and localStorage persistence only ever deal with ids, never
// anything widget-specific.
export const WIDGET_DEFINITIONS = [
    { id: 'stat-today-sales', label: "Today's Sales", span: 'col-span-1' },
    { id: 'stat-monthly-sales', label: 'Monthly Sales', span: 'col-span-1' },
    { id: 'stat-customers', label: 'Total Customers', span: 'col-span-1' },
    { id: 'stat-products', label: 'Products', span: 'col-span-1' },
    { id: 'stat-repair-revenue', label: 'Repair Revenue (Month)', span: 'col-span-1' },
    { id: 'repair-status', label: 'Repair Status', span: 'col-span-1 sm:col-span-2' },
    { id: 'recent-sales', label: 'Recent Sales', span: 'col-span-1 sm:col-span-2' },
    { id: 'low-stock', label: 'Low Stock Alerts', span: 'col-span-1 sm:col-span-2' },
    { id: 'retailer-dues', label: 'Retailer Dues', span: 'col-span-1 sm:col-span-2' },
    { id: 'supplier-payable', label: 'Supplier Payable', span: 'col-span-1 sm:col-span-2' },
    { id: 'wholesale-sales-week', label: 'Wholesale Sales (This Week)', span: 'col-span-1' },
    { id: 'quick-actions', label: 'Quick Actions', span: 'col-span-1 sm:col-span-2 md:col-span-4' },
];

export const WIDGET_DEFINITIONS_BY_ID = Object.fromEntries(
    WIDGET_DEFINITIONS.map((w) => [w.id, w])
);
