import { app, dialog, shell, type BrowserWindow } from 'electron'
import { join, extname } from 'node:path'
import { audioService, mp3Name } from './audio.js'
import type { Video } from './youtube.js'

export function registerAudio(window: BrowserWindow) {
  const web = window.webContents
  const service = audioService(
    join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'audio-bin'),
  )
  let video: Video | undefined
  let check: AbortController | undefined
  let job: AbortController | undefined
  let saved: string | undefined
  web.ipc.handle('audio-verify', async (event, url: string) => {
    if (event.senderFrame !== web.mainFrame || job || typeof url !== 'string')
      throw Error('Requête invalide.')
    check?.abort()
    video = undefined
    const current = (check = new AbortController())
    const result = await service.verify(url, current.signal)
    current.signal.throwIfAborted()
    video = result
    return video
  })
  web.ipc.handle('audio-download', async (event, id: string) => {
    if (event.senderFrame !== web.mainFrame || job || !video || video.id !== id)
      throw Error('Vérifiez la vidéo.')
    const current = (job = new AbortController())
    try {
      const { canceled, filePath } = await dialog.showSaveDialog(window, {
        defaultPath: mp3Name(video.title),
        filters: [{ name: 'Audio MP3', extensions: ['mp3'] }],
        properties: ['createDirectory', 'showOverwriteConfirmation'],
      })
      if (canceled) return 'dismissed'
      if (!filePath || extname(filePath).toLowerCase() !== '.mp3')
        throw Error('Choisissez un fichier .mp3.')
      await service.download(video, filePath, current.signal, (progress) => {
        if (!web.isDestroyed()) web.send('audio-progress', progress)
      })
      saved = filePath
      return 'saved'
    } catch (error) {
      if (current.signal.aborted) return 'cancelled'
      if (error instanceof Error && !('code' in error)) throw error
      throw Error('Enregistrement impossible. Vérifiez le dossier et l’espace disponible.')
    } finally {
      job = undefined
    }
  })
  web.ipc.on('audio-cancel', (event) => {
    if (event.senderFrame === web.mainFrame) job?.abort()
  })
  web.ipc.on('audio-reveal', (event) => {
    if (event.senderFrame === web.mainFrame && saved) shell.showItemInFolder(saved)
  })
  web.on('destroyed', () => {
    check?.abort()
    job?.abort()
  })
}
