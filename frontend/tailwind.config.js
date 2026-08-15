/** @type {import('tailwindcss').Config} */
module.exports = {
	darkMode: ["class"],
	content: [
		"./src/**/*.{js,jsx,ts,tsx}",
		"./public/index.html"
	],
	theme: {
		extend: {
			// Color Palette - Design System Colors
			colors: {
				// CSS Variables for Radix UI
				background: 'hsl(var(--background))',
				foreground: 'hsl(var(--foreground))',
				card: 'hsl(var(--card))',
				'card-foreground': 'hsl(var(--card-foreground))',
				popover: 'hsl(var(--popover))',
				'popover-foreground': 'hsl(var(--popover-foreground))',
				muted: 'hsl(var(--muted))',
				'muted-foreground': 'hsl(var(--muted-foreground))',
				accent: 'hsl(var(--accent))',
				'accent-foreground': 'hsl(var(--accent-foreground))',
				destructive: 'hsl(var(--destructive))',
				'destructive-foreground': 'hsl(var(--destructive-foreground))',
				border: 'hsl(var(--border))',
				input: 'hsl(var(--input))',
				ring: 'hsl(var(--ring))',

				// Primary Colors - Tech Blue (explicit shades, e.g. bg-primary-500)
				// plus DEFAULT/foreground wired to the CSS variables so bare
				// bg-primary/text-primary (used throughout the shared ui/
				// components) resolve to the app's actual purple brand color
				// instead of compiling to nothing.
				primary: {
					DEFAULT: 'hsl(var(--primary))',
					foreground: 'hsl(var(--primary-foreground))',
					50: '#f0f6ff',
					100: '#e0ecff',
					200: '#c7dcff',
					300: '#a4c8ff',
					400: '#7ba8ff',
					500: '#0066CC',
					600: '#0052a3',
					700: '#00417a',
					800: '#003052',
					900: '#001829',
				},

				// Secondary Colors - Orange (explicit shades) plus DEFAULT/
				// foreground wired to the CSS variables, same reasoning as primary.
				secondary: {
					DEFAULT: 'hsl(var(--secondary))',
					foreground: 'hsl(var(--secondary-foreground))',
					50: '#fef5f0',
					100: '#fde5d9',
					200: '#fcc9ae',
					300: '#faa574',
					400: '#f97d3a',
					500: '#FF6B35',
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
					500: '#10B981',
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
					500: '#F59E0B',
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
					500: '#EF4444',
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
			},

			// Spacing
			spacing: {
				1: '0.25rem',
				2: '0.5rem',
				3: '0.75rem',
				4: '1rem',
				5: '1.25rem',
				6: '1.5rem',
				8: '2rem',
				10: '2.5rem',
				12: '3rem',
				16: '4rem',
				20: '5rem',
				24: '6rem',
			},

			// Typography
			fontFamily: {
				sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Roboto", "Oxygen", sans-serif',
				heading: '"Inter", "Poppins", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
				body: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Roboto", "Oxygen", sans-serif',
				mono: '"Fira Code", "Courier New", monospace',
			},

			fontSize: {
				xs: ['12px', { lineHeight: '16px' }],
				sm: ['14px', { lineHeight: '20px' }],
				base: ['16px', { lineHeight: '24px' }],
				lg: ['18px', { lineHeight: '28px' }],
				xl: ['20px', { lineHeight: '28px' }],
				'2xl': ['24px', { lineHeight: '32px' }],
				'3xl': ['30px', { lineHeight: '36px' }],
				'4xl': ['36px', { lineHeight: '44px' }],
			},

			// Shadows
			boxShadow: {
				xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
				sm: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
				md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
				lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
				xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
				'2xl': '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
			},

			// Border Radius
			borderRadius: {
				xs: '4px',
				sm: '6px',
				md: '8px',
				lg: '12px',
				xl: '16px',
				'2xl': '20px',
				'3xl': '24px',
			},

			// Transitions
			transitionDuration: {
				fast: '150ms',
				base: '200ms',
				slow: '300ms',
			},

			transitionTimingFunction: {
				'ease-smooth': 'cubic-bezier(0.4, 0, 0.2, 1)',
			},

			// Keyframes & Animations
			keyframes: {
				'accordion-down': {
					from: { height: '0' },
					to: { height: 'var(--radix-accordion-content-height)' }
				},
				'accordion-up': {
					from: { height: 'var(--radix-accordion-content-height)' },
					to: { height: '0' }
				},
				'fade-in': {
					from: { opacity: '0' },
					to: { opacity: '1' }
				},
				'fade-out': {
					from: { opacity: '1' },
					to: { opacity: '0' }
				},
				'slide-in-up': {
					from: { transform: 'translateY(10px)', opacity: '0' },
					to: { transform: 'translateY(0)', opacity: '1' }
				},
				'slide-in-down': {
					from: { transform: 'translateY(-10px)', opacity: '0' },
					to: { transform: 'translateY(0)', opacity: '1' }
				},
				'pulse-soft': {
					'0%, 100%': { opacity: '1' },
					'50%': { opacity: '0.7' }
				},
			},

			animation: {
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out',
				'fade-in': 'fade-in 0.2s ease-out',
				'fade-out': 'fade-out 0.2s ease-out',
				'slide-in-up': 'slide-in-up 0.3s ease-out',
				'slide-in-down': 'slide-in-down 0.3s ease-out',
				'pulse-soft': 'pulse-soft 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
			},

			// Min height for touch targets
			minHeight: {
				touch: '44px',
			},

			// Z-index
			zIndex: {
				hide: '-1',
				base: '0',
				dropdown: '10',
				sticky: '20',
				fixed: '30',
				modal: '40',
				popover: '50',
				tooltip: '60',
			},
		}
	},
	plugins: [require("tailwindcss-animate")],
};