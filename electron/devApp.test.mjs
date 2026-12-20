// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { devExecutable } from './devApp.mjs'

test.runIf(process.platform === 'darwin')(
  'le paquet lancé en développement accepte PNG et JPEG dans le Dock',
  async () => {
    const { default: electron } = await import('electron')
    const dir = mkdtempSync(join(tmpdir(), 'craftstudio-test-'))
    try {
      const executable = devExecutable(electron, dir)
      const plist = join(executable, '../../Info.plist')
      const types = execFileSync(
        'plutil',
        ['-extract', 'CFBundleDocumentTypes.0.LSItemContentTypes', 'json', '-o', '-', plist],
        { encoding: 'utf8' },
      )
      expect(JSON.parse(types)).toEqual(['public.png', 'public.jpeg'])
      expect(executable).not.toBe(electron)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  },
)
