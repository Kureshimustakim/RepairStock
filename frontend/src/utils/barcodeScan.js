import { Capacitor } from '@capacitor/core';
import { BarcodeScanner } from '@capacitor-mlkit/barcode-scanning';

// Uses BarcodeScanner.scan() -- Google's ready-made full-screen scanner UI,
// which (on Android) needs Google Play Services but NOT an explicit camera
// permission request from us, since Play Services' own scanner activity
// handles that itself. Returns the scanned string, or null if unsupported/
// cancelled/no code found.
export async function scanBarcode() {
    if (!Capacitor.isNativePlatform()) {
        return null;
    }

    const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
    if (!available) {
        await BarcodeScanner.installGoogleBarcodeScannerModule();
        return null;
    }

    const { barcodes } = await BarcodeScanner.scan();
    return barcodes?.[0]?.displayValue || barcodes?.[0]?.rawValue || null;
}
