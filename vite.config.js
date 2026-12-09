import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// Version publiée = le commit construit par GitHub. Les reconstructions pour les actualités gardent le même numéro.
const appVersion = process.env.GITHUB_SHA || 'local'

const versionFile = () => ({
  name: 'version-file',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: appVersion }) })
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    versionFile(),
  ],
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  base: '/gsh-social/',
  server: {
    proxy: {
      '/api/news.xml': 'http://localhost:3001',
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
})
