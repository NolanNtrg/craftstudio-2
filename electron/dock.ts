import { readFile, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import type { DockImage } from './dock-api.js'

async function readImage(path: string): Promise<DockImage> {
  try {
    if (!(await stat(path)).isFile()) return 'unreadable'
    return { path, name: basename(path), bytes: await readFile(path) }
  } catch {
    return 'unreadable'
  }
}

export function dockImports() {
  let deliver: ((image: DockImage) => void) | undefined
  let pending: DockImage | undefined
  let timer: NodeJS.Timeout | undefined
  let revision = 0

  function flush() {
    if (!deliver || !pending) return
    const image = pending
    pending = undefined
    deliver(image)
  }

  return {
    open(path: string) {
      // macOS emits one open-file event per item in a single drop.
      const multiple = timer !== undefined
      const id = ++revision
      clearTimeout(timer)
      timer = setTimeout(async () => {
        timer = undefined
        const image = multiple ? 'multiple' : await readImage(path)
        if (id !== revision) return
        pending = image
        flush()
      }, 75)
    },
    connect(send: (image: DockImage) => void) {
      deliver = send
      flush()
    },
    disconnect() {
      deliver = undefined
    },
  }
}
