import { spawn } from 'node:child_process'
import { once } from 'node:events'
import electron from 'electron'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1' } })
try {
  await server.listen()
  server.printUrls()
  const env = { ...process.env, VITE_DEV_SERVER_URL: server.resolvedUrls.local[0] }
  delete env.ELECTRON_RUN_AS_NODE
  const child = spawn(electron, ['.'], {
    env,
    stdio: 'inherit',
  })
  const [code] = await once(child, 'exit')
  process.exitCode = code ?? 0
} finally {
  await server.close()
}
