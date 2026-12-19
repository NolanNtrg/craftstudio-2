import { dialog, type BrowserWindow } from 'electron'
import { randomUUID } from 'node:crypto'
import { rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join, parse } from 'node:path'

export async function saveSvg(
  window: BrowserWindow,
  name: string,
  sourcePath: string,
  svg: string,
) {
  if (!svg.startsWith('<svg') || !svg.trimEnd().endsWith('</svg>')) throw new Error('SVG invalide.')
  // The macOS save panel confirms replacement of an existing destination.
  const { canceled, filePath } = await dialog.showSaveDialog(window, {
    defaultPath: (parse(basename(name)).name || 'dessin') + '.svg',
    filters: [{ name: 'Image vectorielle SVG', extensions: ['svg'] }],
    properties: ['createDirectory', 'showOverwriteConfirmation'],
  })
  if (canceled) return
  if (
    !filePath ||
    extname(filePath).toLowerCase() !== '.svg' ||
    filePath.normalize().toLowerCase() === sourcePath.normalize().toLowerCase()
  ) {
    throw new Error('Destination SVG invalide.')
  }

  // Replace only after a complete write, even if the disk fills up.
  const temporary = join(dirname(filePath), '.' + randomUUID() + '.tmp')
  try {
    await writeFile(temporary, svg, { flag: 'wx' })
    await rename(temporary, filePath)
  } finally {
    await rm(temporary, { force: true })
  }
}
