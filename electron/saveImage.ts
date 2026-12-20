import { dialog, type BrowserWindow } from 'electron'
import { randomUUID } from 'node:crypto'
import { rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join, parse } from 'node:path'

export async function saveSvg(
  window: BrowserWindow,
  name: string,
  sourcePath: string,
  svg: string,
) {
  if (!svg.startsWith('<svg') || !svg.trimEnd().endsWith('</svg>')) throw new Error('SVG invalide.')
  return saveImage(window, name, sourcePath, svg, 'svg')
}

export async function savePng(
  window: BrowserWindow,
  name: string,
  sourcePath: string,
  png: Uint8Array,
) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10]
  if (!(png instanceof Uint8Array) || !signature.every((byte, i) => png[i] === byte)) {
    throw new Error('PNG invalide.')
  }
  return saveImage(window, name, sourcePath, png, 'png')
}

async function isOriginal(destination: string, source: string) {
  if (!source) return false
  if (destination.normalize().toLowerCase() === source.normalize().toLowerCase()) return true
  try {
    const target = await stat(destination, { bigint: true })
    const original = await stat(source, { bigint: true })
    return target.dev === original.dev && target.ino === original.ino
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw error
  }
}

async function saveImage(
  window: BrowserWindow,
  name: string,
  sourcePath: string,
  data: string | Uint8Array,
  extension: 'svg' | 'png',
) {
  const stem = parse(basename(name)).name || 'dessin'
  // The macOS save panel confirms replacement of an existing destination.
  const { canceled, filePath } = await dialog.showSaveDialog(window, {
    defaultPath: stem + (extension === 'png' ? '-retouche.png' : '.svg'),
    filters: [
      {
        name: extension === 'png' ? 'Image PNG' : 'Image vectorielle SVG',
        extensions: [extension],
      },
    ],
    properties: ['createDirectory', 'showOverwriteConfirmation'],
  })
  if (canceled) return
  if (
    !filePath ||
    extname(filePath).toLowerCase() !== '.' + extension ||
    (await isOriginal(filePath, sourcePath))
  ) {
    throw new Error('Destination invalide.')
  }

  // Replace only after a complete write, even if the disk fills up.
  const temporary = join(dirname(filePath), '.' + randomUUID() + '.tmp')
  try {
    await writeFile(temporary, data, { flag: 'wx' })
    await rename(temporary, filePath)
  } finally {
    await rm(temporary, { force: true })
  }
}
