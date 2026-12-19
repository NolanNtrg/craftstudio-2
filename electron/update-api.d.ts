export type UpdateState = { installedVersion: string } & (
  | { status: 'disabled' | 'checking' | 'current' | 'error' }
  | { status: 'available' | 'installing' | 'failed'; version: string; publishedAt: string }
)

export interface UpdateAPI {
  subscribe(listener: (state: UpdateState) => void): () => void
  install(): Promise<void>
  check(): Promise<void>
}
