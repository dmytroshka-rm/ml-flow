import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

// base для деплою: GH Pages project page → BASE_PATH=/ml-flow/; Vercel/Netlify/root → '/'.
const base = process.env.BASE_PATH ?? '/'

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Module worker для Pyodide (classic workers Pyodide 0.27+ не підтримує).
  worker: {
    format: 'es',
  },
})
