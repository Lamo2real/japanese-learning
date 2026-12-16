import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const version = process.env.APP_VERSION ?? 'dev'

export default defineConfig({
  plugins: [
    react(),
    // The running app polls this file; a different version means a newer build is live.
    { name: 'version-file', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) }) } },
  ],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { assetsInlineLimit: 0 }, // fonts are split by unicode-range; inlining them bloats the CSS
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
})
