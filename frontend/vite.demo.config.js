import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
export default defineConfig({
  root: fileURLToPath(new URL('./demo', import.meta.url)),
  base: './',
  publicDir: false,
  plugins: [react(), tailwindcss()],
  resolve: { alias: [{ find: /^.*\/utils\/apiFetch(?:\.js)?$/, replacement: fileURLToPath(new URL('./demo/apiMock.js', import.meta.url)) }] },
  build: { outDir: '../dist-demo', emptyOutDir: true },
})
