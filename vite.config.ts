import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Emits a service worker that precaches every built file, so the app opens with no network.
 *  A new version takes over only after the app is fully closed, never in the middle of a code. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_options, bundle) {
      const publicFiles = readdirSync('public')
      const files = ['./', ...new Set([...Object.keys(bundle), 'index.html', ...publicFiles])]
      const hash = createHash('sha256').update(files.join())
      for (const name of publicFiles) hash.update(readFileSync(`public/${name}`))
      for (const item of Object.values(bundle)) hash.update(item.type === 'chunk' ? item.code : item.source)
      const template = readFileSync('sw.template.js', 'utf8')
      hash.update(template)
      const source = template
        .replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(files))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

export default defineConfig({
  base: './', // relative paths so the build works under a GitHub Pages sub-path
  plugins: [react(), tailwindcss(), offline()],
  server: { port: 5173, strictPort: true },
  test: { css: true }, // lets ui/theme.test.ts read the colour tokens from index.css
  build: { chunkSizeWarningLimit: 800 }, // everything is precached once; the PDF library is the bulk
})
