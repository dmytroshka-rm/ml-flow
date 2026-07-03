/** @type {import('tailwindcss').Config} */
const gray = Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((n) => [
    n,
    `rgb(var(--gray-${n}) / <alpha-value>)`,
  ]),
)

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Сіра шкала — через CSS-змінні (фліп світло/темно; див. index.css).
      colors: { gray },
    },
  },
  plugins: [],
}
