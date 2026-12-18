export type UpdateState = { installedVersion: string } & (
  | { status: 'disabled' | 'checking' | 'current' | 'error' }
  | { status: 'available'; version: string; publishedAt: string }
)

export interface UpdateAPI {
  subscribe(listener: (state: UpdateState) => void): () => void
  check(): Promise<void>
}
