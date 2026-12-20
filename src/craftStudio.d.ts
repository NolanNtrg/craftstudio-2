import type { DockImage } from '../electron/dock-api'

declare global {
  interface Window {
    craftStudio?: {
      onDockImage(listener: (image: DockImage) => void): () => void
      saveSvg(source: File, svg: string): Promise<void>
    }
  }
}
