export type Video = { id: string; title: string; duration: number }
export type Progress = {
  stage: 'Téléchargement' | 'Conversion' | 'Enregistrement'
  percent?: number
}
export type AudioBridge = {
  verify: (url: string) => Promise<Video>
  download: (id: string) => Promise<'saved' | 'cancelled' | 'dismissed'>
  cancel: () => void
  reveal: () => void
  subscribe: (listener: (progress: Progress) => void) => () => void
}

export function videoId(input: string) {
  try {
    const url = new URL(input.trim())
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return
    let id
    if (['youtu.be', 'www.youtu.be'].includes(url.hostname)) id = url.pathname.slice(1)
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v')
      else if (url.pathname.startsWith('/shorts/')) id = url.pathname.slice(8)
    }
    if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) return id
  } catch {
    return
  }
}
