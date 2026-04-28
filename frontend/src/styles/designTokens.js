/**
 * Design System Tokens
 * Centralized design decisions for the entire application
 * Colors, spacing, typography, and component configurations
 */

// ============================================================================
// COLOR PALETTE
// ============================================================================

export const colors = {
    // Primary Colors - Tech Blue (Trust & Professionalism)
    primary: {
        50: '#f0f6ff',
        100: '#e0ecff',
        200: '#c7dcff',
        300: '#a4c8ff',
        400: '#7ba8ff',
        500: '#0066CC', // Main primary
        600: '#0052a3',
        700: '#00417a',
        800: '#003052',
        900: '#001829',
    },

    // Secondary Colors - Orange (Energy & Action)
    secondary: {
        50: '#fef5f0',
        100: '#fde5d9',
        200: '#fcc9ae',
        300: '#faa574',
        400: '#f97d3a',
        500: '#FF6B35', // Main secondary
        600: '#e55a2a',
        700: '#cc481d',
        800: '#b23a14',
        900: '#99280d',
    },

    // Success - Green
    success: {
        50: '#f0fdf4',
        100: '#dbeee8',
        200: '#b7ddd1',
        300: '#87ccb6',
        500: '#10B981', // Main success
        600: '#059669',
        700: '#047857',
        800: '#065f46',
        900: '#064e3b',
    },

    // Warning - Amber
    warning: {
        50: '#fffbeb',
        100: '#fef3c7',
        200: '#fde68a',
        300: '#fcd34d',
        500: '#F59E0B', // Main warning
        600: '#d97706',
        700: '#b45309',
        800: '#92400e',
        900: '#78350f',
    },

    // Danger - Red
    danger: {
        50: '#fef2f2',
        100: '#fee2e2',
        200: '#fecaca',
        300: '#fca5a5',
        500: '#EF4444', // Main danger
        600: '#dc2626',
        700: '#b91c1c',
        800: '#991b1b',
        900: '#7f1d1d',
    },

    // Neutral - Gray
    neutral: {
        0: '#ffffff',
        50: '#f9fafb',
        100: '#f3f4f6',
        150: '#efefef',
        200: '#e5e7eb',
        300: '#d1d5db',
        400: '#9ca3af',
        500: '#6b7280',
        600: '#4b5563',
        700: '#374151',
        800: '#1f2937',
        850: '#111827',
        900: '#0f172a',
        950: '#030712',
    },

    // Brand specific
    brand: {
        dark: '#0f172a',
        light: '#f9fafb',
    },
};

// ============================================================================
// SPACING SCALE
// ============================================================================

export const spacing = {
    0: '0',
    1: '0.25rem',    // 4px
    2: '0.5rem',     // 8px
    3: '0.75rem',    // 12px
    4: '1rem',       // 16px
    5: '1.25rem',    // 20px
    6: '1.5rem',     // 24px
    8: '2rem',       // 32px
    10: '2.5rem',    // 40px
    12: '3rem',      // 48px
    16: '4rem',      // 64px
    20: '5rem',      // 80px
    24: '6rem',      // 96px
};

// ============================================================================
// TYPOGRAPHY
// ============================================================================

export const typography = {
    // Font families
    families: {
        heading: '"Inter", "Poppins", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        body: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Roboto", "Oxygen", "Ubuntu", "Cantarell", sans-serif',
        mono: '"Fira Code", "Courier New", monospace',
    },

    // Font sizes
    sizes: {
        xs: { size: '12px', lineHeight: '16px' },
        sm: { size: '14px', lineHeight: '20px' },
        base: { size: '16px', lineHeight: '24px' },
        lg: { size: '18px', lineHeight: '28px' },
        xl: { size: '20px', lineHeight: '28px' },
        '2xl': { size: '24px', lineHeight: '32px' },
        '3xl': { size: '30px', lineHeight: '36px' },
        '4xl': { size: '36px', lineHeight: '44px' },
    },

    // Font weights
    weights: {
        light: 300,
        normal: 400,
        medium: 500,
        semibold: 600,
        bold: 700,
        extrabold: 800,
    },
};

// ============================================================================
// SHADOWS
// ============================================================================

export const shadows = {
    none: 'none',
    xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    sm: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
    '2xl': '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
    inner: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)',
};

// ============================================================================
// BORDER RADIUS
// ============================================================================

export const borderRadius = {
    none: '0',
    xs: '4px',
    sm: '6px',
    md: '8px',
    lg: '12px',
    xl: '16px',
    '2xl': '20px',
    '3xl': '24px',
    full: '9999px',
};

// ============================================================================
// TRANSITIONS & ANIMATIONS
// ============================================================================

export const transitions = {
    fast: { duration: '150ms', timing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
    base: { duration: '200ms', timing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
    slow: { duration: '300ms', timing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
};

// ============================================================================
// COMPONENT SPECIFIC CONFIGURATIONS
// ============================================================================

export const components = {
    button: {
        padding: {
            sm: `${spacing[2]} ${spacing[4]}`,
            md: `${spacing[3]} ${spacing[6]}`,
            lg: `${spacing[4]} ${spacing[8]}`,
        },
        minHeight: {
            sm: '32px',
            md: '40px',
            lg: '48px',
        },
    },

    card: {
        borderRadius: borderRadius.lg,
        shadow: shadows.md,
        padding: spacing[6],
        border: '1px solid',
    },

    input: {
        padding: `${spacing[3]} ${spacing[4]}`,
        height: '40px',
        borderRadius: borderRadius.md,
        fontSize: typography.sizes.base.size,
    },

    badge: {
        padding: `${spacing[1]} ${spacing[3]}`,
        borderRadius: borderRadius.full,
        fontSize: typography.sizes.xs.size,
    },
};

// ============================================================================
// BREAKPOINTS (Mobile First)
// ============================================================================

export const breakpoints = {
    mobile: '0px',      // >= 0px
    tablet: '768px',    // >= 768px
    desktop: '1024px',  // >= 1024px
    wide: '1280px',     // >= 1280px
    ultra: '1536px',    // >= 1536px
};

// ============================================================================
// ACCESSIBILITY
// ============================================================================

export const a11y = {
    focusRing: `0 0 0 3px rgba(0, 102, 204, 0.1), 0 0 0 2px #0066CC`,
    reducedMotion: '@media (prefers-reduced-motion: reduce)',
};

// ============================================================================
// Z-INDEX SCALE
// ============================================================================

export const zIndex = {
    hide: -1,
    base: 0,
    dropdown: 10,
    sticky: 20,
    fixed: 30,
    modal: 40,
    popover: 50,
    tooltip: 60,
};

export default {
    colors,
    spacing,
    typography,
    shadows,
    borderRadius,
    transitions,
    components,
    breakpoints,
    a11y,
    zIndex,
};
