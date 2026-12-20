export type DockImage =
  | { path: string; name: string; bytes: Uint8Array<ArrayBuffer> }
  | 'multiple'
  | 'unreadable'
