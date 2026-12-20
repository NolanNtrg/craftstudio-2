import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { devExecutable } from './devApp.mjs'
import electron from 'electron'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1' } })
const dir =
  process.platform === 'darwin'
    ? mkdtempSync(resolve('node_modules', '.craftstudio-dev-'))
    : undefined
try {
  await server.listen()
  server.printUrls()
  const env = { ...process.env, VITE_DEV_SERVER_URL: server.resolvedUrls.local[0] }
  delete env.ELECTRON_RUN_AS_NODE
  const child = spawn(dir ? devExecutable(electron, dir) : electron, ['.'], {
    env,
    stdio: 'inherit',
  })
  process.once('SIGINT', () => child.kill('SIGINT'))
  process.once('SIGTERM', () => child.kill('SIGTERM'))
  const [code] = await once(child, 'exit')
  process.exitCode = code ?? 0
} finally {
  if (dir) rmSync(dir, { recursive: true, force: true })
  await server.close()
}
