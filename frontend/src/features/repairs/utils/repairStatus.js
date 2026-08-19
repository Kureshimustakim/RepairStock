import { Inbox, Search, Clock3, PackageSearch, Wrench, CheckCircle2, PartyPopper, XCircle, AlertTriangle, Undo2 } from 'lucide-react';

// Linear happy-path progression -- order matters, it drives the filled/gray
// split on the detail page's tappable status pills.
export const ACTIVE_STATUSES = [
    { id: 'Received', label: 'Received', icon: Inbox, color: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' },
    { id: 'Checking', label: 'Checking', icon: Search, color: 'text-blue-600', bg: 'bg-blue-100', border: 'border-blue-200' },
    { id: 'Awaiting Approval', label: 'Awaiting Approval', icon: Clock3, color: 'text-amber-600', bg: 'bg-amber-100', border: 'border-amber-200' },
    { id: 'Awaiting Parts', label: 'Awaiting Parts', icon: PackageSearch, color: 'text-amber-600', bg: 'bg-amber-100', border: 'border-amber-200' },
    { id: 'In Repair', label: 'In Repair', icon: Wrench, color: 'text-indigo-600', bg: 'bg-indigo-100', border: 'border-indigo-200' },
    { id: 'Ready for Delivery', label: 'Ready for Delivery', icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-100', border: 'border-green-200' },
    { id: 'Delivered', label: 'Delivered', icon: PartyPopper, color: 'text-green-700', bg: 'bg-green-100', border: 'border-green-200' },
];

// Exception/terminal branches -- not part of the linear flow, not shown as
// list filter pills.
export const TERMINAL_STATUSES = [
    { id: 'Cancelled', label: 'Cancelled', icon: XCircle },
    { id: 'Unrepairable', label: 'Unrepairable', icon: AlertTriangle },
    { id: 'Returned Without Repair', label: 'Returned Without Repair', icon: Undo2 },
];

const ACTIVE_IDS = ACTIVE_STATUSES.map((s) => s.id);
const TERMINAL_IDS = TERMINAL_STATUSES.map((s) => s.id);

export function isTerminalStatus(status) {
    return TERMINAL_IDS.includes(status);
}

export function isDelivered(status) {
    return status === 'Delivered';
}

// "Active repairs" stat: not yet delivered, not a terminal/exception job.
export function isInProgress(status) {
    return !isDelivered(status) && !isTerminalStatus(status);
}

export function getActiveStatusIndex(status) {
    return ACTIVE_IDS.indexOf(status);
}

export function isOverdue(job) {
    if (!job.expected_delivery) return false;
    if (isDelivered(job.status) || isTerminalStatus(job.status)) return false;
    const due = new Date(job.expected_delivery);
    return due < new Date().setHours(0, 0, 0, 0);
}

// Centralizes the "Overdue" red-override so the list row and detail header
// pill can never drift out of sync with each other.
export function getStatusPillProps(job) {
    if (isOverdue(job)) {
        return { label: 'Overdue', color: 'text-red-700', bg: 'bg-red-100', border: 'border-red-200' };
    }
    if (isTerminalStatus(job.status)) {
        const t = TERMINAL_STATUSES.find((s) => s.id === job.status);
        return { label: t?.label || job.status, color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200' };
    }
    const a = ACTIVE_STATUSES.find((s) => s.id === job.status);
    if (a) return { label: a.label, color: a.color, bg: a.bg, border: a.border };
    return { label: job.status || 'Unknown', color: 'text-slate-500', bg: 'bg-slate-100', border: 'border-slate-200' };
}
