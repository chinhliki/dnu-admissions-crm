/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        dnu: {
          navy: '#0f3a70',
          blue: '#1d4ed8',
          orange: '#f37021',
        },
      },
    },
  },
  plugins: [],
};
