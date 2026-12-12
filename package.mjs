import { readFile, writeFile, readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const dist = 'dist/index.html'
const file = 'Picture-Compiler.html'
const files = await readdir('dist')
assert.deepEqual(files, ['index.html'], 'The release must be a single HTML document')
const root = await readFile(dist, 'utf8')
assert.ok(!/<(?:script|img|source)\b[^>]+\bsrc\s*=/i.test(root), 'External resource left in HTML')
assert.ok(!/url\(\s*["']?(?:https?:|\/|\.\.)/i.test(root), 'External stylesheet resource')
const deps = ['three', 'lucide', '@fontsource/ibm-plex-mono', '@fontsource-variable/space-grotesk', 'vite']
const notices = await Promise.all(
  deps.map(async (key) => {
    const name = 'node_modules/' + key + '/LICENSE' + (key === 'vite' ? '.md' : '')
    const licence = await readFile(name, 'utf8')
    return key + '\n\n' + licence.split('# Licenses of bundled dependencies')[0].trim()
  }),
)
const text = notices.join('\n\n').replace(/&/g, '&amp;').replace(/</g, '&lt;')
const html = root.replace('</body>', () => '<pre hidden id="third-party-notices">' + text + '</pre>\n</body>')
await Promise.all([dist, file].map((f) => writeFile(f, html)))
console.log(file + ' · ' + Buffer.byteLength(html) + ' bytes · self-contained')
