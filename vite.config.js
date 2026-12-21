import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { prerender } from './scripts/prerender.mjs'

// After the build, write ready-made pages for every product and public page (see scripts/prerender.mjs).
// Never fails the build. Bing/IndexNow is told about changes only on the live server.
function prerenderPages(mode) {
  let outDir = 'dist'
  return {
    name: 'globrixa-prerender',
    apply: 'build',
    configResolved(cfg) { outDir = path.resolve(cfg.root, cfg.build.outDir) },
    async closeBundle() {
      const env = loadEnv(mode, process.cwd(), '')
      if (env.SKIP_PRERENDER === '1') return
      const api = (env.VITE_API_URL || 'https://api.globrixa.com').replace(/\/$/, '')
      const onServer = fs.existsSync('/srv/globrixa')
      try {
        console.log(await prerender({ dist: outDir, api, indexNowState: onServer ? '/srv/globrixa/indexnow-state.json' : null }))
      } catch (e) {
        console.warn(`prerender skipped: ${e.message}`)
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    prerenderPages(mode),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:8000',
        ws: true,               // proxy WebSocket too
        changeOrigin: true,
      },
    },
  },
}))
