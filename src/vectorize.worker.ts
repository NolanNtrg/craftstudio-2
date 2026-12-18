import type { TraceRequest } from './smoothing'
import { vectorize } from './vectorize'

self.onmessage = async ({ data }: MessageEvent<TraceRequest>) => {
  try {
    const svg = await vectorize(data.source, data.smoothing)
    self.postMessage(new Blob([svg], { type: 'image/svg+xml' }))
  } catch {
    self.postMessage(null)
  }
}
