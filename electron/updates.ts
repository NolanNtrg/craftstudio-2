import { execFile, spawn } from 'node:child_process'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type { UpdateState } from './update-api.js'

const run = promisify(execFile)

export function sparklePath(bundle: string) {
  return join(bundle, 'Contents/Helpers/sparkle.app/Contents/MacOS/sparkle')
}

export async function probe(bundle: string) {
  try {
    const { stdout } = await run(
      sparklePath(bundle),
      ['--probe', '--user-agent-name', 'CraftStudio', bundle],
      { timeout: 15000, maxBuffer: 65536 },
    )
    const data = JSON.parse(stdout)
    if (
      typeof data.version !== 'string' ||
      !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(data.version) ||
      typeof data.publishedAt !== 'number'
    )
      throw Error('Métadonnées Sparkle invalides')
    return {
      version: data.version as string,
      publishedAt: new Date(data.publishedAt * 1000).toISOString(),
    }
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 4) return null
    throw error
  }
}

export function installUpdate(bundle: string) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(
      sparklePath(bundle),
      ['--check-immediately', '--user-agent-name', 'CraftStudio', bundle],
      {
        detached: true,
        stdio: 'ignore',
      },
    )
    child.once('error', reject)
    child.once('exit', (code) => (code === 0 ? resolve() : reject(new Error(`Sparkle ${code}`))))
  })
}

export function createUpdates(
  installedVersion: string,
  detect: (() => ReturnType<typeof probe>) | undefined,
  notify: (state: UpdateState) => void,
  install?: () => Promise<void>,
) {
  let state: UpdateState = { installedVersion, status: detect ? 'checking' : 'disabled' }
  let pending: Promise<void> | undefined
  function publish(next: UpdateState) {
    state = next
    notify(state)
  }
  function check() {
    if (!detect || state.status === 'installing') return Promise.resolve()
    if (pending) return pending
    publish({ installedVersion, status: 'checking' })
    pending = detect()
      .then(
        (item) => {
          if (item && item.version.localeCompare(installedVersion, 'en', { numeric: true }) > 0) {
            publish({ installedVersion, status: 'available', ...item })
          } else publish({ installedVersion, status: 'current' })
        },
        () => publish({ installedVersion, status: 'error' }),
      )
      .finally(() => {
        pending = undefined
      })
    return pending
  }
  async function startInstall() {
    if (!install || (state.status !== 'available' && state.status !== 'failed')) return
    const release = state
    publish({ ...release, status: 'installing' })
    try {
      await install()
    } catch {
      publish({ ...release, status: 'failed' })
    }
  }
  return { read: () => state, check, install: startInstall }
}
