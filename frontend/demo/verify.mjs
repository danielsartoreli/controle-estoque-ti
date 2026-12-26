import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { apiFetch } from './apiMock.js'
const assets = await (await apiFetch('/api/inventory')).json()
assert.equal(assets.length,25)
assert.equal(new Set(assets.map(a=>a.id)).size,25)
assert(assets.every(a=>a.id.startsWith('demo-') && a.ns.startsWith('DEMO-') && a.nfe==='DEMO-NF-01'))
for (const method of ['POST','PUT','DELETE','PATCH']) assert.equal((await apiFetch('/api/inventory',{method})).status,405)
assert.equal((await apiFetch('/api/ai/chat',{method:'POST'})).status,405)
assert.equal((await apiFetch('https://example.invalid')).status,404)
assert.equal((await apiFetch('/api/users')).status,404)
const dist = new URL('../dist-demo/', import.meta.url)
const html = await readFile(new URL('index.html', dist),'utf8')
assert(html.includes("connect-src 'none'"))
assert(html.includes("form-action 'none'"))
assert(html.includes('src="./assets/'))
assert.deepEqual((await readdir(dist)).sort(), ['assets','index.html'])
for (const file of await readdir(new URL('assets/', dist))) assert(/^[\w.-]+\.(js|css|woff2|svg)$/.test(file), file)
console.log('Demo validated: 25 synthetic assets, denied write/API/AI, restrictive CSP and static-only artifact.')
