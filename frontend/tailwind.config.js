/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        aqua: {
          50: '#ecfeff',
          100: '#cffafe',
          500: '#00b4d8',
          600: '#0096c7',
          700: '#0077b6',
        },
      },
    },
  },
  plugins: [],
};
