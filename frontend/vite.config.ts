import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(process.env.APP_VERSION ?? 'dev') },
  build: { assetsInlineLimit: 0 }, // fonts are split by unicode-range; inlining them bloats the CSS
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
})
