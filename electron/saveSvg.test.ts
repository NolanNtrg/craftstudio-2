import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { dialog, type BrowserWindow } from 'electron'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { saveSvg } from './saveSvg'

vi.mock('electron', () => ({ dialog: { showSaveDialog: vi.fn() } }))
const choose = vi.mocked(dialog.showSaveDialog)
const parent = {} as BrowserWindow
const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M1 2L3 4"/></svg>'
let folder: string

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'craftstudio-'))
})
afterEach(async () => {
  await rm(folder, { recursive: true, force: true })
})

test('propose le nom sans la dernière extension et écrit exactement le SVG choisi', async () => {
  const filePath = join(folder, 'choix.SVG')
  await writeFile(filePath, 'ancien')
  choose.mockResolvedValueOnce({ canceled: false, filePath })
  await saveSvg(parent, 'motif.été.JPG', '/motif.été.JPG', svg)
  expect(choose).toHaveBeenCalledWith(
    parent,
    expect.objectContaining({
      defaultPath: 'motif.été.svg',
      properties: expect.arrayContaining(['showOverwriteConfirmation']),
    }),
  )
  expect(await readFile(filePath, 'utf8')).toBe(svg)
  expect(await readdir(folder)).toEqual(['choix.SVG'])
})

test('ne crée rien après annulation', async () => {
  choose.mockResolvedValueOnce({ canceled: true, filePath: join(folder, 'dessin.svg') })
  await saveSvg(parent, 'dessin.png', '', svg)
  expect(await readdir(folder)).toEqual([])
})

test('préserve la source et remonte les erreurs du disque', async () => {
  const filePath = join(folder, 'dessin.png')
  await writeFile(filePath, 'original')
  choose.mockResolvedValueOnce({ canceled: false, filePath })
  await expect(saveSvg(parent, 'dessin.png', filePath, svg)).rejects.toThrow()
  expect(await readFile(filePath, 'utf8')).toBe('original')
  choose.mockResolvedValueOnce({ canceled: false, filePath: join(folder, 'absent', 'dessin.svg') })
  await expect(saveSvg(parent, 'dessin.png', filePath, svg)).rejects.toThrow()
})
