/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#1b3c75',
          dark: '#132a52',
          deep: '#0f2347',
          light: '#274f94',
        },
        saffron: {
          DEFAULT: '#f37021',
          hover: '#d95f16',
          soft: '#fff7ed',
          border: '#fed7aa',
        },
        welfare: {
          green: '#12803c',
          greenHover: '#0e6931',
          greenSoft: '#f0fdf4',
          greenBorder: '#bbf7d0',
          bg: '#f4f6f9',
          surface: '#ffffff',
          line: '#e2e8f0',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(15, 35, 71, 0.06), 0 1px 2px rgba(15, 35, 71, 0.04)',
        elevated: '0 10px 25px rgba(15, 35, 71, 0.12)',
      },
    },
  },
  plugins: [],
};
