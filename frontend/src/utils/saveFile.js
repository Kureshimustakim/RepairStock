import { registerPlugin } from '@capacitor/core';

// Native plugin registered in MainActivity.java (SaveFilePlugin) -- saves
// straight into the device's public Downloads folder via MediaStore on
// Android 10+, with no share-sheet detour.
const SaveFile = registerPlugin('SaveFile');

export async function saveToDownloads(fileName, data, mimeType = 'text/csv') {
    const { path } = await SaveFile.saveToDownloads({ fileName, data, mimeType });
    return path;
}
