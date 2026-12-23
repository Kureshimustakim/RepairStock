import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';
import { axiosInstance } from '@/shared/api/client';
import { shareBinaryFile } from '@/shared/native/shareFile';
import { openFile, saveToDownloads } from '@/shared/native/saveFile';
import { getErrorMessage } from '@/shared/lib/errors';
import { sendFileOnWhatsApp } from '@/shared/native/whatsapp';

async function fetchBinary(path) {
    const res = await axiosInstance.get(path, { responseType: 'arraybuffer' });
    return res.data;
}

function browserDownload(data, fileName, mimeType) {
    const url = URL.createObjectURL(new Blob([data], { type: mimeType }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Share a slip, receipt or bill PDF. With a phone number it opens that
 * customer's WhatsApp chat with the PDF attached; otherwise (or if that is
 * not possible) the normal share list (WhatsApp, Drive...).
 */
export async function sharePdf(path, fileName, title, phone = '') {
    try {
        const data = await fetchBinary(path);
        if (phone) {
            const sent = await sendFileOnWhatsApp(phone, data, fileName);
            if (sent === true || sent === 'cancelled') return;
        }
        await shareBinaryFile(data, fileName, { title, dialogTitle: title });
    } catch (e) {
        if (!String(e?.message || '').toLowerCase().includes('cancel')) toast.error(getErrorMessage(e, 'Could not share'));
    }
}

/** Open the PDF so it can be printed (Android PDF viewer or browser tab). */
export async function printPdf(path, fileName) {
    // Browser: open the tab right on the tap (a tab opened later, after the
    // download, is blocked by most browsers), then show the PDF in it.
    const win = Capacitor.isNativePlatform() ? null : window.open('', '_blank');
    try {
        const data = await fetchBinary(path);
        if (Capacitor.isNativePlatform()) {
            await openFile(data, fileName);
        } else if (win) {
            const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
            win.location.href = url;
            // The blank page's load listener is lost when the tab moves to the
            // PDF, so wait for the PDF page itself, then print (give up after 15 s).
            let tries = 0;
            const timer = setInterval(() => {
                tries += 1;
                try {
                    if (win.closed || tries > 60) { clearInterval(timer); return; }
                    if (win.location.href === url && win.document.readyState === 'complete') { clearInterval(timer); win.print(); }
                } catch { clearInterval(timer); }
            }, 250);
        } else {
            browserDownload(data, fileName, 'application/pdf');
            toast.info('The browser blocked the print tab. The PDF was saved; open it to print.');
        }
    } catch (e) {
        if (win) win.close();
        toast.error(getErrorMessage(e, 'Could not open for printing'));
    }
}

/** Download a CSV sample file. */
export async function downloadCsv(path, fileName) {
    try {
        const data = await fetchBinary(path);
        if (Capacitor.isNativePlatform()) {
            const text = new TextDecoder('utf-8').decode(data);
            await saveToDownloads(fileName, text, 'text/csv');
            toast.success(`Saved ${fileName} to Downloads`);
        } else {
            browserDownload(data, fileName, 'text/csv');
        }
    } catch (e) {
        toast.error(getErrorMessage(e, 'Download failed'));
    }
}

/** Export my data: a zip of CSV files. Returns true once the file was
 * downloaded (website) or handed to an app in the Share sheet (phone);
 * false if it failed or the Share sheet was closed without choosing. */
export async function downloadZip(path, fileName) {
    try {
        const data = await fetchBinary(path);
        if (Capacitor.isNativePlatform()) {
            await shareBinaryFile(data, fileName, { title: 'RepairStock data', dialogTitle: 'Save your data', mimeType: 'application/zip' });
        } else {
            browserDownload(data, fileName, 'application/zip');
        }
        return true;
    } catch (e) {
        if (/cancel/i.test(e?.message || '')) {
            toast.info('Backup not saved');
        } else {
            toast.error(getErrorMessage(e, 'Export failed'));
        }
        return false;
    }
}

/** Save CSV text made in the app (Downloads on the phone). */
export async function saveCsvText(fileName, text) {
    try {
        if (Capacitor.isNativePlatform()) {
            await saveToDownloads(fileName, text, 'text/csv');
            toast.success(`Saved ${fileName} to Downloads`);
        } else {
            browserDownload(new TextEncoder().encode(text), fileName, 'text/csv');
        }
    } catch (e) {
        toast.error(getErrorMessage(e, 'Could not save the file'));
    }
}
