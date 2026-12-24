// Defensores do Castelo de Areia — Plugin Vite que gera dist/sw.js com hash SHA-256 por asset.
// Cache-first apenas para assets versionados (JS, CSS, sprites, áudio).
// Navegações / index.html nunca são interceptadas pelo SW (risco zero de servir versão velha).

import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'

export const SW_CACHE_NAME = 'dca-assets-v1'

async function walkFiles(dir) {
  const out = []
  let entries = []
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...(await walkFiles(full)))
    } else if (entry.isFile()) {
      out.push(full)
    }
  }
  return out
}

export async function collectDistAssetHashes(distDir) {
  const assetsDir = join(distDir, 'assets')
  const files = await walkFiles(assetsDir)
  const pairs = []
  for (const file of files) {
    const buf = await readFile(file)
    const hash = createHash('sha256').update(buf).digest('hex').slice(0, 10)
    const rel = relative(distDir, file).split('\\').join('/')
    pairs.push([rel, hash])
  }
  pairs.sort((a, b) => a[0].localeCompare(b[0]))
  return Object.fromEntries(pairs)
}

export function generateServiceWorkerSource(assetHashes = {}, cacheName = SW_CACHE_NAME) {
  const manifestJson = JSON.stringify(assetHashes, null, 2)
  return `// Service Worker gerado no build — cache-first versionado por hash SHA-256.
// Navegações / index.html não são interceptadas: sempre rede primeiro.
const CACHE_NAME = ${JSON.stringify(cacheName)}
const ASSET_HASHES = ${manifestJson}

function getScopePath() {
  return new URL(self.registration.scope).pathname
}

function getVersionedKey(url, hash) {
  return url.origin + url.pathname + '?v=' + hash
}

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const scopeUrl = new URL(self.registration.scope)
    const validKeys = new Set(
      Object.entries(ASSET_HASHES).map(
        ([rel, hash]) => scopeUrl.origin + scopeUrl.pathname + rel + '?v=' + hash
      )
    )
    const names = await caches.keys()
    await Promise.all(
      names
        .filter((name) => name !== CACHE_NAME)
        .map((name) => caches.delete(name))
    )
    const cache = await caches.open(CACHE_NAME)
    const requests = await cache.keys()
    await Promise.all(
      requests
        .filter((req) => !validKeys.has(req.url))
        .map((req) => cache.delete(req))
    )
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  if (req.headers.has('range')) return
  if (req.mode === 'navigate') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  const scopePath = getScopePath()
  if (!url.pathname.startsWith(scopePath)) return

  const rel = url.pathname.slice(scopePath.length)
  const hash = ASSET_HASHES[rel]
  if (!hash) return

  const cacheKey = getVersionedKey(url, hash)
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME)
    const cached = await cache.match(cacheKey)
    if (cached) return cached

    const res = await fetch(req)
    if (res && res.ok && res.status === 200 && res.type === 'basic') {
      cache.put(cacheKey, res.clone()).catch(() => {})
    }
    return res
  })())
})
`
}

export function serviceWorkerManifestPlugin() {
  let outDir = 'dist'
  return {
    name: 'dca-sw-manifest',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir || 'dist')
    },
    async closeBundle() {
      const hashes = await collectDistAssetHashes(outDir)
      const source = generateServiceWorkerSource(hashes)
      await writeFile(join(outDir, 'sw.js'), source, 'utf8')
    },
  }
}
