import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const root = fileURLToPath(new URL('.', import.meta.url))
function offlineShell(): Plugin {
  return { name: 'radar-offline-shell', apply: 'build', writeBundle(options) {
    const out = options.dir!
    const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])
    const paths = walk(out).map(f => relative(out, f).split(sep).join('/')).filter(f => f !== 'sw.js' && !f.endsWith('.map')).sort()
    const source = readFileSync(join(root, 'public/sw.js'), 'utf8')
    const hash = createHash('sha256').update(source)
    for (const f of paths) hash.update(f).update(readFileSync(join(out, f)))
    const worker = source.replace("'source-shell'", `'${hash.digest('hex').slice(0, 16)}'`)
      .replace(/const PRECACHE = [^\n]+;/, `const PRECACHE = ${JSON.stringify(['./', ...paths.map(p => './' + p)])};`)
    writeFileSync(join(out, 'sw.js'), worker)
  } }
}
export default defineConfig({ base: './', server: { host: true }, plugins: [react(), offlineShell()] })
