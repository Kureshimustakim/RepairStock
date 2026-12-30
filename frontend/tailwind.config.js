/** @type {import('tailwindcss').Config} */

// Colours come only from the CSS variables in src/index.css (see DESIGN.md),
// so one place changes the whole app, light and dark.
const token = (name) => `hsl(var(--${name}))`;

module.exports = {
	darkMode: ['class'],
	// Hover looks only on screens that can hover: on a phone they stayed on after a tap
	future: { hoverOnlyWhenSupported: true },
	content: ['./src/**/*.{js,jsx}', './public/index.html'],
	theme: {
		extend: {
			colors: {
				background: token('background'),
				foreground: token('foreground'),
				card: token('card'),
				popover: token('popover'),
				overlay: 'hsl(var(--overlay))', // see-through, behind dialogs
				'ink-2': token('ink-2'),
				placeholder: token('placeholder'),
				border: token('border'),
				input: token('input'),
				ring: token('ring'),
				muted: { DEFAULT: token('muted'), foreground: token('muted-foreground') },
				primary: { DEFAULT: token('primary'), foreground: token('primary-foreground'), soft: token('primary-soft') },
				brand: { DEFAULT: token('brand'), foreground: token('brand-foreground'), ink: token('brand-ink'), soft: token('brand-soft') },
				hero: token('hero'), // midnight surfaces: brand mark, main card, phone bottom bar
				dock: token('dock'),
				'login-line': token('login-line'),
				success: { DEFAULT: token('success'), soft: token('success-soft') },
				warning: { DEFAULT: token('warning'), soft: token('warning-soft') },
				destructive: { DEFAULT: token('destructive'), foreground: token('destructive-foreground'), soft: token('destructive-soft') },
				chart: { 1: token('chart-1'), 2: token('chart-2'), 3: token('chart-3') },
			},

			fontFamily: {
				sans: '"Inter Variable", "Inter", system-ui, -apple-system, "Segoe UI", "Roboto", sans-serif',
				mono: 'ui-monospace, "Roboto Mono", Menlo, Consolas, monospace', // the phone password
			},

			// Controls 12px (xl), cards 16px (2xl), sheets and dialogs 20px (3xl)
			borderRadius: {
				sm: '6px',
				md: '8px',
				lg: '10px',
				xl: '12px',
				'2xl': '16px',
				'3xl': '20px',
			},

			// Only things that float have a shadow; cards have a thin border instead
			boxShadow: {
				float: 'var(--shadow-float)', // menus, toasts, the phone's quick actions
				dialog: 'var(--shadow-dialog)',
			},

			transitionTimingFunction: {
				soft: 'var(--ease-out-soft)',
			},
		},
	},
	plugins: [require('tailwindcss-animate')],
};
