import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

function arrayBufferToBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
}

// Shares a binary file (e.g. a PDF fetched as an arraybuffer) via the native
// Share sheet (WhatsApp, Drive, Bluetooth, ...) -- writes it to the app's
// cache dir first since Capacitor's Share plugin needs a file:// uri, not
// raw bytes. Distinct from utils/saveFile's openFile, which opens the file
// in a viewer app (ACTION_VIEW) rather than sending it somewhere (ACTION_SEND).
export async function shareBinaryFile(arrayBuffer, fileName, { title, dialogTitle, mimeType = 'application/pdf' } = {}) {
    if (Capacitor.isNativePlatform()) {
        const base64 = arrayBufferToBase64(arrayBuffer);
        const { uri } = await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Cache });
        await Share.share({ title, url: uri, dialogTitle });
    } else {
        const blob = new Blob([arrayBuffer], { type: mimeType });
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
    }
}
