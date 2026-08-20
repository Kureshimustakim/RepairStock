import { registerPlugin } from '@capacitor/core';

// Native plugin registered in MainActivity.java (SaveFilePlugin) -- saves
// straight into the device's public Downloads folder via MediaStore on
// Android 10+, with no share-sheet detour.
const SaveFile = registerPlugin('SaveFile');

export async function saveToDownloads(fileName, data, mimeType = 'text/csv') {
    const { path } = await SaveFile.saveToDownloads({ fileName, data, mimeType });
    return path;
}

function arrayBufferToBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
}

// Opens a binary file (e.g. a PDF fetched as an arraybuffer) in whatever app
// the device has for that file type, via Android's ACTION_VIEW -- the same
// "Open with WPS / Drive / PDF viewer" flow as tapping a PDF in Gmail.
export async function openFile(arrayBuffer, fileName, mimeType = 'application/pdf') {
    const base64 = arrayBufferToBase64(arrayBuffer);
    await SaveFile.openFile({ fileName, data: base64, mimeType });
}
