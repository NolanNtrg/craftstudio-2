import { expect, test, vi } from 'vitest'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { audioService, mp3Name } from './audio'
import { videoId } from './youtube'

const video = { id: 'aB12_-34567', title: 'Son', duration: 30 }
test.each([
  ' https://youtu.be/aB12_-34567?t=2 ',
  'https://m.youtube.com/watch?v=aB12_-34567&list=aa',
  'https://www.youtube.com/shorts/aB12_-34567',
])('identifie %s', (url) => expect(videoId(url)).toBe(video.id))
test.each([
  'https://youtube.com.example.org/watch?v=aB12_-34567',
  'https://youtube.com@evil.org/watch?v=aB12_-34567',
  'https://youtube.com/playlist?list=aB12_-34567',
  'https://youtu.be/123',
  'http://youtu.be/aB12_-34567',
])('refuse %s avant le réseau', async (url) => {
  const execute = vi.fn()
  await expect(audioService('', execute).verify(url, new AbortController().signal)).rejects.toThrow(
    /invalide/,
  )
  expect(execute).not.toHaveBeenCalled()
})
test('nettoie le titre', () => {
  expect(mp3Name(' .Été/soir: 1.MP3.mp3 ')).toBe('Été-soir- 1.mp3')
  expect(mp3Name('...')).toBe('Audio.mp3')
})
test.each(['Téléchargement', 'Conversion', 'échec', 'succès'])(
  'publication atomique et nettoyage (%s)',
  async (mode) => {
    const dir = await mkdtemp(join(tmpdir(), 'audio-'))
    try {
      const target = join(dir, 'son.mp3')
      await writeFile(target, 'original')
      const controller = new AbortController()
      const stages: string[] = []
      const service = audioService('', async (cmd, args) => {
        if (mode === 'échec') throw Error()
        if (cmd === 'ffmpeg') await writeFile(args.at(-1)!, 'mp3')
        if (mode === stages.at(-1)) controller.abort()
        return ''
      })
      const job = service.download(video, target, controller.signal, (p) => stages.push(p.stage))
      if (mode === 'succès') {
        await job
        expect(stages).toEqual(['Téléchargement', 'Conversion', 'Enregistrement'])
      } else await expect(job).rejects.toThrow()
      expect(await readdir(dir)).toEqual(['son.mp3'])
      expect(await readFile(target, 'utf8')).toBe(mode === 'succès' ? 'mp3' : 'original')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  },
)

test.each([
  ['Private video', 'privée'],
  ['Video unavailable', 'indisponible'],
  ['Network error', 'connexion'],
  ['live stream', 'directs'],
])('traduit les erreurs de vérification (%s)', async (reason, expected) => {
  const service = audioService('', async () => {
    throw Error(reason)
  })
  await expect(
    service.verify('https://youtu.be/' + video.id, new AbortController().signal),
  ).rejects.toThrow(expected)
})
