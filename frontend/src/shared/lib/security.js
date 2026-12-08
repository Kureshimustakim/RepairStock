/**
 * Frontend Security Utilities
 * Provides secure token storage, input sanitization, and security helpers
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
export function isRememberedSession() {
  return localStorage.getItem(PERSISTENT_FLAG_KEY) === '1';
}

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
 * Check if token exists and is valid
 */
export function hasValidToken() {
  const token = getSecureToken();
  return token !== null && token.length > 0;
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
 * Sanitize HTML content
 */
export function sanitizeHTML(html) {
  const div = document.createElement('div');
  div.textContent = html;
  return div.innerHTML;
}

/**
 * Validate email format
 */
export function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate password strength
 */
export function validatePasswordStrength(password) {
  const errors = [];

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Generate CSRF token
 * NOTE: CSRF protection requires server-side validation to be effective.
 * This is a placeholder for future implementation with a CSRF-aware backend.
 * @deprecated Not currently enforced server-side
 */
export function generateCSRFToken() {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Store CSRF token
 * @deprecated Not currently enforced server-side
 */
export function setCSRFToken(token) {
  try {
    sessionStorage.setItem('csrf_token', token);
  } catch (error) {
    console.error('Error storing CSRF token:', error);
  }
}

/**
 * Get CSRF token
 * @deprecated Not currently enforced server-side
 */
export function getCSRFToken() {
  try {
    return sessionStorage.getItem('csrf_token');
  } catch (error) {
    console.error('Error retrieving CSRF token:', error);
    return null;
  }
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

/**
 * Get time until session expires (in minutes)
 */
export function getSessionTimeRemaining() {
  const expiresStr = getActiveStorage().getItem(TOKEN_KEY + '_expires');
  if (expiresStr) {
    try {
      const expires = Number(expiresStr);
      const remaining = expires - Date.now();
      return Math.max(0, Math.floor(remaining / 60000)); // Convert to minutes
    } catch (error) {
      console.error('Error calculating session time:', error);
    }
  }
  return 0;
}

/**
 * Log security event for monitoring
 */
export function logSecurityEvent(eventType, details = {}) {
  try {
    const event = {
      type: eventType,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href,
      ...details
    };
    // Store in sessionStorage for this session
    const events = JSON.parse(sessionStorage.getItem('security_events') || '[]');
    events.push(event);
    // Keep only last 50 events
    if (events.length > 50) {
      events.shift();
    }
    sessionStorage.setItem('security_events', JSON.stringify(events));
  } catch (error) {
    console.error('Error logging security event:', error);
  }
}

/**
 * Get security events
 */
export function getSecurityEvents() {
  try {
    return JSON.parse(sessionStorage.getItem('security_events') || '[]');
  } catch (error) {
    console.error('Error retrieving security events:', error);
    return [];
  }
}

/**
 * Clear security events
 */
export function clearSecurityEvents() {
  try {
    sessionStorage.removeItem('security_events');
  } catch (error) {
    console.error('Error clearing security events:', error);
  }
}

/**
 * Detect suspicious activity
 */
export function detectSuspiciousActivity() {
  const events = getSecurityEvents();
  const recentEvents = events.filter(e => {
    const eventTime = new Date(e.timestamp);
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    return eventTime > fiveMinutesAgo;
  });

  // Check for multiple failed login attempts
  const failedLogins = recentEvents.filter(e => e.type === 'login_failed').length;
  if (failedLogins >= 3) {
    return {
      suspicious: true,
      reason: 'Multiple failed login attempts detected',
      severity: 'high'
    };
  }

  return { suspicious: false };
}

/**
 * Enhanced input sanitization with additional security checks
 */
export function sanitizeInputAdvanced(input, options = {}) {
  if (typeof input !== 'string') {
    return input;
  }

  const {
    maxLength = 1000,
    allowSpecialChars = false,
    stripHTML = true
  } = options;

  let sanitized = input;

  // Remove HTML tags if requested
  if (stripHTML) {
    sanitized = sanitized.replace(/<[^>]*>/g, '');
  }

  // Remove potentially dangerous characters
  sanitized = sanitized
    .replace(/[<>]/g, '') // Remove < and >
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+=/gi, '') // Remove event handlers
    .replace(/data:/gi, '') // Remove data: protocol
    .replace(/vbscript:/gi, ''); // Remove vbscript: protocol

  // Limit length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }

  // Remove special characters if not allowed
  if (!allowSpecialChars) {
    sanitized = sanitized.replace(/[^\w\s@.-]/g, '');
  }

  return sanitized.trim();
}

