/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Deep blue-slate surfaces and grey-blue text.
        ink: {
          DEFAULT: '#14181c',
          950: '#0f1215',
          900: '#14181c',
          850: '#181d22',
          800: '#1c2228',
          700: '#242c34',
          600: '#2c3440',
          500: '#456',
          400: '#678',
          300: '#89a',
          200: '#9ab',
          100: '#bcd',
          50: '#def'
        },
        // One functional accent (actions, ratings, "Já vi").
        go: { DEFAULT: '#00c030', hi: '#00e054', lo: '#00a028' },
        // Sparing secondary accents.
        tangerine: '#ff8000',
        azure: '#40bcf4'
      },
      fontFamily: {
        sans: ['"Instrument Sans Variable"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        serif: ['"Source Serif 4 Variable"', 'Georgia', 'Cambria', '"Times New Roman"', 'serif']
      },
      borderRadius: {
        DEFAULT: '3px',
        sm: '2px',
        md: '4px'
      },
      letterSpacing: {
        label: '0.075em'
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' }
        }
      },
      animation: {
        'fade-in': 'fade-in 160ms ease-out',
        shimmer: 'shimmer 1.6s linear infinite'
      }
    }
  },
  future: { hoverOnlyWhenSupported: true },
  plugins: []
};
