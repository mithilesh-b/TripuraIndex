import type { Config } from 'tailwindcss';

const sans = ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', 'Inter', '"Segoe UI"', 'Roboto', 'sans-serif'];
const bengali = ['"Hind Siliguri"', ...sans];

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#0071E3', secondary: '#0071E3', paper: '#F4F7FB',
        ink: '#1D1D1F', muted: '#6E6E73', line: '#E3E8EF',
        teal: {
          50: '#EFF6FF', 100: '#DBEAFE', 200: '#BFDBFE', 300: '#93C5FD',
          400: '#60A5FA', 500: '#3B82F6', 600: '#2563EB', 700: '#0071E3',
          800: '#005FCC', 900: '#174EA6', 950: '#0B2A4A',
        },
      },
      fontFamily: { sans, display: ['Poppins', '"Hind Siliguri"', 'system-ui', 'sans-serif'], bn: bengali },
      boxShadow: { card: '0 8px 32px rgba(15,23,42,.06)' },
    },
  },
} satisfies Config;
