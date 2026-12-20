import { execFileSync } from 'node:child_process'
import { constants, cpSync } from 'node:fs'
import { basename, join } from 'node:path'

export function devExecutable(electron, dir) {
  // The Dock reads the running bundle's document types, even with a custom icon.
  const bundle = join(dir, 'CraftStudio Dev.app')
  const source = join(electron, '../../..')
  if (!source.endsWith('.app')) throw new Error('Paquet Electron introuvable.')
  cpSync(source, bundle, {
    recursive: true,
    verbatimSymlinks: true,
    mode: constants.COPYFILE_FICLONE,
  })
  const plist = join(bundle, 'Contents/Info.plist')
  execFileSync('/usr/libexec/PlistBuddy', ['-c', 'Merge assets/documents.plist', plist])
  execFileSync('plutil', [
    '-replace',
    'CFBundleIdentifier',
    '-string',
    'com.craftstudio.dev',
    plist,
  ])
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', bundle], { stdio: 'pipe' })
  return join(bundle, 'Contents/MacOS', basename(electron))
}
