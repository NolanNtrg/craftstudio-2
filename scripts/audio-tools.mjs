import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises'

const arm = process.arch === 'arm64'
if (process.platform !== 'darwin' || !['arm64', 'x64'].includes(process.arch))
  throw Error('macOS requis')
const dir = 'node_modules/.cache/audio-tools'
await mkdir(dir, { recursive: true })
async function install(name, url, hash) {
  const archive = dir + '/' + hash
  const data = await readFile(archive).catch(async () => {
    const response = await fetch(url)
    if (!response.ok) throw Error(url + ' ' + response.status)
    return Buffer.from(await response.arrayBuffer())
  })
  if (createHash('sha256').update(data).digest('hex') !== hash)
    throw Error('Empreinte invalide ' + name)
  await writeFile(archive, data)
  const target = 'audio-bin/' + name
  if (url.endsWith('.zip')) execFileSync('unzip', ['-oq', archive, 'deno', '-d', 'audio-bin'])
  else await writeFile(target, data)
  await chmod(target, 0o755)
}
await mkdir('audio-bin', { recursive: true })
await Promise.all([
  install(
    'yt-dlp',
    'https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_macos',
    '1f5896e8d8f6a29c97ce1b9831923284cbe852d086a52b9d7286065e5bbed619',
  ),
  install(
    'deno',
    'https://github.com/denoland/deno/releases/download/v2.9.9/deno-' +
      (arm ? 'aarch64' : 'x86_64') +
      '-apple-darwin.zip',
    arm
      ? '09a92f9c78ae8f6215631156dd5585f038aa81f9e20d185d6f8a7dcfe925e17f'
      : 'a9b39ef1fb1839eb3a5c37573f3967ce43be4ea0cc0592cacec7a924b2f9e6cb',
  ),
])
execFileSync('bash', ['scripts/build-audio.sh'], { stdio: 'inherit' })
