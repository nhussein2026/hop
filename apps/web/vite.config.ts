import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The API reads PORT from the repository root .env, so the dev proxy follows the same value.
// parseEnv has no side effects: Vite's loadEnv would also copy the root NODE_ENV=development
// into the build and turn `vite build` into a development build.
function apiPort() {
  const envFile = new URL('../../.env', import.meta.url)
  const fileEnv = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {}
  return process.env.PORT || fileEnv.PORT || '4321'
}

// Every workspace carries the root package.json's version (see scripts/release.mjs).
function appVersion() {
  const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }
  return version
}

// What's new shows the changelog this copy was built with, so it needs no server and works offline.
function changelog() {
  return readFileSync(new URL('../../CHANGELOG.md', import.meta.url), 'utf8')
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: { __HOP_VERSION__: JSON.stringify(appVersion()), __HOP_CHANGELOG__: JSON.stringify(changelog()) },
  server: {
    proxy: {
      // Keep the browser's Host header so the API's same-origin check sees the page's own origin.
      '/api': { target: `http://127.0.0.1:${apiPort()}`, changeOrigin: false },
    },
  },
})
