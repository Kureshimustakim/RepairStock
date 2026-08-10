import { BiometricAuth, BiometryError } from '@aparajita/capacitor-biometric-auth';
import { isRememberedSession } from './security';

const ENABLED_KEY = 'biometric_enabled';

/**
 * Whether this device has usable biometry (fingerprint/face) enrolled.
 */
export async function isBiometricAvailable() {
    try {
        const result = await BiometricAuth.checkBiometry();
        return result.isAvailable;
    } catch (error) {
        return false;
    }
}

export function isBiometricEnabled() {
    return localStorage.getItem(ENABLED_KEY) === '1';
}

export function setBiometricEnabled(enabled) {
    if (enabled) {
        localStorage.setItem(ENABLED_KEY, '1');
    } else {
        localStorage.removeItem(ENABLED_KEY);
    }
}

/**
 * Only makes sense when there's a persisted ("remembered") session to
 * unlock — biometric login is a gate in front of that stored token.
 */
export function canOfferBiometric() {
    return isRememberedSession();
}

/**
 * Prompt the native fingerprint/face challenge.
 * @returns {Promise<boolean>} true if the user was verified, false on
 *   cancel/failure (never throws).
 */
export async function verifyBiometric(reason = 'Verify your identity to continue') {
    try {
        await BiometricAuth.authenticate({
            reason,
            cancelTitle: 'Cancel',
            allowDeviceCredential: true,
            androidTitle: 'RepairStock',
            androidSubtitle: reason,
            androidConfirmationRequired: false,
        });
        return true;
    } catch (error) {
        if (!(error instanceof BiometryError)) {
            console.error('Biometric verification error:', error);
        }
        return false;
    }
}
