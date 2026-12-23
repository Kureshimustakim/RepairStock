/**
 * Login token storage (session or "remember me"), expiry check, and the
 * username clean-up used on the login page.
 */

// Secure token storage with encryption (simple obfuscation for client-side)
const TOKEN_KEY = 'app_token';
const TOKEN_PREFIX = 'enc_';
const PERSISTENT_FLAG_KEY = TOKEN_KEY + '_persistent';

/**
 * Which Web Storage the current session's token lives in.
 * "Remembered" logins persist in localStorage (survives app restarts);
 * regular logins stay in sessionStorage (cleared when the app/tab closes).
 */
function getActiveStorage() {
  return localStorage.getItem(PERSISTENT_FLAG_KEY) === '1' ? localStorage : sessionStorage;
}

/**
 * Advanced token encryption with XOR cipher and base64 encoding
 * Enhanced security for client-side token storage
 */
function encryptToken(token) {
  if (!token) return null;
  try {
    // Generate a simple key from browser fingerprint
    const key = generateBrowserFingerprint();
    // XOR cipher for additional obfuscation
    let encrypted = '';
    for (let i = 0; i < token.length; i++) {
      encrypted += String.fromCharCode(token.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    // Base64 encoding with prefix
    const encoded = btoa(encrypted);
    return TOKEN_PREFIX + encoded;
  } catch (error) {
    console.error('Token encryption error:', error);
    return null;
  }
}

/**
 * Generate browser fingerprint for encryption key
 */
function generateBrowserFingerprint() {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.textBaseline = 'top';
  ctx.font = '14px Arial';
  ctx.fillText('Security fingerprint', 2, 2);
  const fingerprint = canvas.toDataURL();
  return btoa(fingerprint + navigator.userAgent + screen.width + screen.height).substring(0, 16);
}

/**
 * Decrypt token with XOR cipher
 */
function decryptToken(encryptedToken) {
  if (!encryptedToken || !encryptedToken.startsWith(TOKEN_PREFIX)) {
    return encryptedToken; // Return as-is if not encrypted
  }
  try {
    const encoded = encryptedToken.replace(TOKEN_PREFIX, '');
    const encrypted = atob(encoded);
    // Generate the same key
    const key = generateBrowserFingerprint();
    // XOR decrypt
    let decrypted = '';
    for (let i = 0; i < encrypted.length; i++) {
      decrypted += String.fromCharCode(encrypted.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    return decrypted;
  } catch (error) {
    console.error('Token decryption error:', error);
    return null;
  }
}

/**
 * Store token securely.
 * @param {string} token
 * @param {boolean} remember - if true, persists in localStorage (survives app
 *   restarts) with a 30-day expiry; otherwise sessionStorage only, cleared on
 *   app/tab close, with the original 24-hour expiry.
 */
export function setSecureToken(token, remember = false) {
  try {
    if (!token) {
      removeToken();
      return;
    }
    const encrypted = encryptToken(token);
    if (encrypted) {
      // Clear any stale copy left in the other storage
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY + '_expires');
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY + '_expires');

      const storage = remember ? localStorage : sessionStorage;
      const durationMs = remember ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
      storage.setItem(TOKEN_KEY, encrypted);
      storage.setItem(TOKEN_KEY + '_expires', String(Date.now() + durationMs));
      localStorage.setItem(PERSISTENT_FLAG_KEY, remember ? '1' : '0');
    }
  } catch (error) {
    console.error('Error storing token:', error);
  }
}

/** Swap in a new token, kept the same way as the current login (remembered or not). */
export function replaceToken(token) {
  setSecureToken(token, localStorage.getItem(PERSISTENT_FLAG_KEY) === '1');
}

/**
 * Get token securely
 */

export function getSecureToken() {
  try {
    const storage = getActiveStorage();

    // Check expiration first
    const expiresStr = storage.getItem(TOKEN_KEY + '_expires');
    if (expiresStr) {
      const expires = Number(expiresStr);
      if (Date.now() > expires) {
        removeToken();
        return null;
      }
    }

    const storedToken = storage.getItem(TOKEN_KEY);
    if (storedToken) {
      return decryptToken(storedToken);
    }

    return null;
  } catch (error) {
    console.error('Error retrieving token:', error);
    return null;
  }
}

/**
 * Whether the current session is a "remembered" (persistent) login.
 */
/**
 * Remove token
 */
export function removeToken() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY + '_expires');
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY + '_expires');
    localStorage.removeItem(PERSISTENT_FLAG_KEY);
  } catch (error) {
    console.error('Error removing token:', error);
  }
}

/**
 * Sanitize input to prevent XSS
 */
export function sanitizeInput(input) {
  if (typeof input !== 'string') {
    return input;
  }

  // Remove potentially dangerous characters
  return input
    .replace(/[<>]/g, '') // Remove < and >
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+=/gi, '') // Remove event handlers
    .trim();
}

/**
 * Check session timeout (24 hours)
 */
export function checkSessionTimeout() {
  const expiresStr = getActiveStorage().getItem(TOKEN_KEY + '_expires');
  if (expiresStr) {
    try {
      const expires = Number(expiresStr);
      if (Date.now() > expires) {
        removeToken();
        return true; // Session expired
      }
    } catch (error) {
      console.error('Error checking session timeout:', error);
    }
  }
  return false;
}
