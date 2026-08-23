import { Capacitor } from '@capacitor/core';
import { saveToDownloads } from './saveFile';
import { toast } from 'sonner';

const csvEscape = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

// Shared with Products.jsx's export -- a plain <a download> click is a
// silent no-op in Android's WebView, so native builds save straight into
// Downloads via the SaveFile plugin instead of triggering a browser download.
export async function exportCsv(headers, rows, filenamePrefix) {
    const csvContent = [headers, ...rows]
        .map((row) => row.map(csvEscape).join(','))
        .join('\n');

    if (Capacitor.isNativePlatform()) {
        try {
            const fileName = `${filenamePrefix}_${Date.now()}.csv`;
            const path = await saveToDownloads(fileName, csvContent, 'text/csv');
            toast.success(`Saved to ${path}`);
        } catch (err) {
            toast.error('Failed to save CSV');
        }
        return;
    }

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenamePrefix}.csv`;
    a.click();
    toast.success('Exported successfully');
}
