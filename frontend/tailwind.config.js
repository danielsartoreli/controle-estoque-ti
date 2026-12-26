/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#1b1b1b',
        surface: '#262626',
        surfaceHover: '#303030',
        primary: '#f1f1f1',
        primaryHover: '#d4d4d4',
        textMain: '#f1f1f1',
        textMuted: '#9e9e9e',
        borderLight: '#383838',
      }
    },
  },
  plugins: [],
}
