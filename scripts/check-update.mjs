import { createServer } from 'node:http'
import { generateKeyPairSync } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { once } from 'node:events'
import { rmSync, createReadStream, mkdtempSync, readFileSync } from 'node:fs'
import { resolve, basename } from 'node:path'
import assert from 'node:assert/strict'
import { probe } from '../dist-electron/updates.js'
import { buildUpdate } from './update-package.mjs'
delete process.env.ELECTRON_RUN_AS_NODE
const run = promisify(execFile)
const root = mkdtempSync(resolve('release/check-'))
const key = generateKeyPairSync('ed25519').privateKey
let current
let corrupt = false
let feedOverride
let probes = 0
let downloads = 0
const server = createServer((req, res) => {
  const file =
    current && [current.manifest, current.archive].find((f) => req.url.endsWith('/' + basename(f)))
  if (!file) {
    res.writeHead(404).end()
    return
  }
  console.log(req.url)
  res.setHeader('Cache-Control', 'no-store')
  if (file === current.manifest) {
    probes++
    if (feedOverride) return res.end(feedOverride)
  } else downloads++
  if (corrupt && file === current.archive) {
    const data = readFileSync(file)
    data[100] ^= 1
    res.end(data)
  } else createReadStream(file).pipe(res)
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const build = (version) =>
  buildUpdate({ version, key, base, out: root + '/' + version, test: true })
try {
  current = await build('0.0.1')
  const { app } = current
  async function check(flag, expected) {
    const result = await run(
      app + '/Contents/Helpers/sparkle.app/Contents/MacOS/sparkle',
      [flag, '--verbose', '--user-agent-name', 'CraftStudio', app],
      { timeout: 60000 },
    ).catch((e) => e)
    if (result.killed || result.signal) throw result
    console.log(result.stderr?.slice(-350), result.code ?? 0)
    if (corrupt) assert.match(result.stderr, /4005/)
    assert.equal(result.code ?? 0, expected)
  }
  await check('--probe', 4)
  current = await build('0.0.2')
  const feed = readFileSync(current.manifest, 'utf8')
  const item = feed.match(/<item>[^]*?<\/item>/)[0]
  const otherArch = process.arch === 'arm64' ? 'x64' : 'arm64'
  const candidates = [
    item.replaceAll('0.0.2', '1.9.0'),
    item.replaceAll('0.0.2', '2.0.0-beta.1'),
    item.replaceAll('0.0.2', '1.10.0'),
    item.replaceAll('0.0.2', '3.0.0').replace(process.arch, otherArch),
    item.replaceAll('0.0.2', '4.0.0').replace('13.0</sparkle:', '99.0</sparkle:'),
  ]
  feedOverride = feed.replace(item, candidates.join(''))
  assert.deepEqual(await probe(app), {
    version: '1.10.0',
    publishedAt: new Date(feed.match(/<pubDate>([^<]+)/)[1]).toISOString(),
  })
  feedOverride = feed.replace(item, candidates[1] + candidates[3])
  assert.equal(await probe(app), null)
  feedOverride = '<rss><channel/></rss>'
  await assert.rejects(probe(app))
  feedOverride = undefined
  assert.equal(downloads, 0)
  await check('--probe', 0)
  async function version() {
    return (
      await run('plutil', ['-extract', 'CFBundleVersion', 'raw', app + '/Contents/Info.plist'])
    ).stdout.trim()
  }
  corrupt = true
  await check('--check-immediately', 1)
  assert.equal(await version(), '0.0.1')
  corrupt = false
  const executable = app + '/Contents/MacOS/CraftStudio'
  async function pid() {
    const { stdout } = await run('ps', ['-axo', 'pid=,command='])
    const line = stdout.split('\n').find((row) => row.trim().replace(/^\d+ +/, '') === executable)
    return line && Number(line.trim().split(' ')[0])
  }
  const beforeLaunch = probes
  await run('open', ['-gn', app])
  try {
    await delay(2500)
    assert.equal(probes, beforeLaunch + 1, 'Une vérification au démarrage')
    let previous = await pid()
    assert.ok(previous, 'Application de test introuvable')
    for (const target of ['0.0.2', '0.0.3']) {
      if (target === '0.0.3') current = await build(target)
      await check('--check-immediately', 0)
      await delay(3000)
      assert.equal(await version(), target)
      const next = await pid()
      assert.ok(next && next !== previous, 'Relance non confirmée')
      console.log(target, previous, next)
      previous = next
      await check('--probe', 4)
    }
  } finally {
    const last = await pid()
    if (last) process.kill(last, 'SIGTERM')
  }
} finally {
  server.close()
  rmSync(root, { recursive: true, force: true })
}
