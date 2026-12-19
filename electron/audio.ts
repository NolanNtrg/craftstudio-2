import { spawn } from 'node:child_process'
import { mkdtemp, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { videoId, type Video, type Progress } from './youtube.js'

export function mp3Name(title: string) {
  const clean = title
    .replace(/[/:\\]/g, '-')
    .replace(/\p{Cc}/gu, '')
    .trim()
    .replace(/^\.+/, '')
    .replace(/(\.mp3\s*)+$/i, '')
    .trim()
  return (Array.from(clean).slice(0, 60).join('') || 'Audio') + '.mp3'
}

export function run(
  command: string,
  args: string[],
  signal: AbortSignal,
  onLine?: (line: string) => void,
): Promise<string> {
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let forceStop: NodeJS.Timeout | undefined
    const terminate = (method: NodeJS.Signals) => {
      if (child.pid)
        try {
          process.kill(-child.pid, method)
        } catch {
          /* Already exited */
        }
    }
    const stop = () => {
      // Give yt-dlp time to remove its extracted runtime before forcing termination.
      terminate('SIGTERM')
      forceStop = setTimeout(() => terminate('SIGKILL'), 2500)
    }
    signal.addEventListener('abort', stop, { once: true })
    let output = '',
      error = ''
    createInterface({ input: child.stdout }).on('line', (line) => {
      if (onLine) onLine(line)
      else output += line
    })
    child.stderr.on('data', (chunk) => {
      error = (error + chunk).slice(-4096)
    })
    child.on('error', reject)
    child.on('close', (code) => {
      clearTimeout(forceStop)
      signal.removeEventListener('abort', stop)
      if (signal.aborted) reject(signal.reason)
      else if (code === 0) resolve(output)
      else reject(new Error(error))
    })
  })
}

export function audioService(bin: string, execute = run) {
  const yt = (id: string) => [
    '--ignore-config',
    '--no-playlist',
    '--socket-timeout',
    '15',
    '--ffmpeg-location',
    bin,
    '--js-runtimes',
    'deno:' + join(bin, 'deno'),
    'https://www.youtube.com/watch?v=' + id,
  ]
  async function verify(url: string, signal: AbortSignal): Promise<Video> {
    const id = videoId(url)
    if (!id) throw Error('Lien YouTube invalide.')
    try {
      const raw = await execute(
        join(bin, 'yt-dlp'),
        [...yt(id), '--simulate', '--print', '%(.{title,duration,live_status})j'],
        signal,
      )
      const info = JSON.parse(raw)
      if (['is_live', 'is_upcoming', 'post_live'].includes(info.live_status))
        throw Error('live stream')
      if (!info.title || !Number.isFinite(info.duration) || info.duration <= 0)
        throw Error('unavailable')
      return { id, title: info.title, duration: info.duration }
    } catch (error) {
      const message = String(error)
      if (message.includes('ENOENT'))
        throw Error('Outils audio absents. Préparez-les avec pnpm run audio:tools.')
      if (/live stream|premiere|live event|will begin in/i.test(message))
        throw Error('Les directs et les premières en cours ne sont pas pris en charge.')
      if (/sign in|private|login/i.test(message))
        throw Error('Cette vidéo est privée ou nécessite une connexion à YouTube.')
      if (/unavailable|removed|blocked/i.test(message)) throw Error('Cette vidéo est indisponible.')
      throw Error('Impossible de joindre YouTube. Vérifiez votre connexion et réessayez.')
    }
  }
  async function download(
    video: Video,
    path: string,
    signal: AbortSignal,
    notify: (progress: Progress) => void,
  ) {
    signal.throwIfAborted()
    const folder = await mkdtemp(join(dirname(path), '.craftstudio-'))
    const input = join(folder, 'source')
    const result = join(folder, 'audio.mp3')
    try {
      notify({ stage: 'Téléchargement' })
      await execute(
        join(bin, 'yt-dlp'),
        [
          ...yt(video.id),
          '-f',
          'bestaudio[acodec^=opus]/bestaudio[acodec^=mp4a]',
          '--newline',
          '--progress',
          '--progress-template',
          'download:%(progress._percent_str)s',
          '-o',
          input.replaceAll('%', '%%'),
        ],
        signal,
        (line) => {
          const match = line.match(/^\s*([\d.]+)%/)
          if (match && !signal.aborted)
            notify({ stage: 'Téléchargement', percent: Number(match[1]) })
        },
      ).catch(() => {
        throw Error('Téléchargement interrompu. Vérifiez la connexion et l’espace disponible.')
      })
      signal.throwIfAborted()
      notify({ stage: 'Conversion' })
      await execute(
        join(bin, 'ffmpeg'),
        [
          '-nostdin',
          '-v',
          'error',
          '-xerror',
          '-i',
          input,
          '-map',
          '0:a:0',
          '-c:a',
          'libmp3lame',
          '-q:a',
          '2',
          result,
        ],
        signal,
      ).catch(() => {
        throw Error('Conversion MP3 impossible. Vérifiez l’espace disponible.')
      })
      signal.throwIfAborted()
      notify({ stage: 'Enregistrement' })
      await rename(result, path)
    } finally {
      await rm(folder, { recursive: true, force: true })
    }
  }
  return { verify, download }
}
