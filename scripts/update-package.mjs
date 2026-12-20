import { packager } from '@electron/packager'
import { execFileSync } from 'node:child_process'
import { createPrivateKey, createPublicKey, sign } from 'node:crypto'
import { rmSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import pkg from '../package.json' with { type: 'json' }

export async function buildUpdate({ version, key, base, out, test = false, previewTag }) {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version))
    throw Error('Version stable requise')
  if (key.asymmetricKeyType !== 'ed25519') throw Error('Clé Ed25519 requise')
  const arch = process.arch
  const preview = previewTag && base + '/download/' + previewTag
  const feed = (preview || base + '/latest/download') + '/appcast-' + arch + '.xml'
  const filename = 'CraftStudio-' + version + '-' + arch + '.zip'
  const url = (preview || base + '/download/v' + version) + '/' + filename
  const publicKey = Buffer.from(
    createPublicKey(key).export({ format: 'jwk' }).x,
    'base64url',
  ).toString('base64')

  const stage = resolve(out, 'stage')
  rmSync(stage, { recursive: true, force: true })
  mkdirSync(stage, { recursive: true })
  for (const name of ['dist', 'dist-electron']) execFileSync('ditto', [name, stage + '/' + name])
  writeFileSync(
    stage + '/package.json',
    JSON.stringify({
      name: pkg.name,
      type: pkg.type,
      version,
      productName: test ? 'CraftStudio Test' : pkg.productName,
      main: pkg.main,
    }),
  )
  const [folder] = await packager({
    name: pkg.productName,
    dir: stage,
    out,
    platform: 'darwin',
    arch,
    icon: 'assets/icon.icns',
    asar: true,
    extraResource: test && !previewTag ? [] : ['audio-bin'],
    overwrite: true,
    prune: false,
    electronVersion: JSON.parse(readFileSync('node_modules/electron/package.json', 'utf8')).version,
    appBundleId: test ? 'com.craftstudio.testupdates' : 'com.electron.craftstudio',
    extendInfo: {
      ...JSON.parse(
        execFileSync('plutil', ['-convert', 'json', '-o', '-', 'assets/documents.plist'], {
          encoding: 'utf8',
        }),
      ),
      SUFeedURL: feed,
      SUPublicEDKey: publicKey,
      SUEnableAutomaticChecks: false,
      SUVerifyUpdateBeforeExtraction: true,
    },
  })
  const app = resolve(folder, 'CraftStudio.app')
  execFileSync('ditto', [
    'release/tools/build/Build/Products/Release/sparkle.app',
    app + '/Contents/Helpers/sparkle.app',
  ])
  copyFileSync('release/tools/src/LICENSE', app + '/Contents/Resources/Sparkle-LICENSE')
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app])
  execFileSync('codesign', ['--verify', '--deep', '--strict', app])
  const minimum = execFileSync(
    'plutil',
    ['-extract', 'LSMinimumSystemVersion', 'raw', app + '/Contents/Info.plist'],
    { encoding: 'utf8' },
  ).trim()
  const archive = resolve(out, filename)
  execFileSync('ditto', ['-c', '-k', '--keepParent', app, archive])
  const data = readFileSync(archive)
  const signature = sign(null, data, key).toString('base64')
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle">
<channel><title>CraftStudio ${arch}</title><item>
<title>CraftStudio ${version}</title>
<pubDate>${new Date().toUTCString()}</pubDate>
<sparkle:version>${version}</sparkle:version>
<sparkle:shortVersionString>${version}</sparkle:shortVersionString>
<sparkle:minimumSystemVersion>${minimum}</sparkle:minimumSystemVersion>
<enclosure url="${url}" length="${data.length}" type="application/octet-stream" sparkle:edSignature="${signature}"/>
</item></channel></rss>\n`
  const manifest = resolve(out, 'appcast-' + arch + '.xml')
  writeFileSync(manifest, xml)
  return { app, archive, manifest }
}

if (import.meta.main) {
  if (!process.env.SPARKLE_KEY)
    throw Error('Définir SPARKLE_KEY (fichier PEM Ed25519 hors du dépôt)')
  const key = createPrivateKey(readFileSync(process.env.SPARKLE_KEY))
  const { archive, manifest } = await buildUpdate({
    version: pkg.version,
    key,
    base: 'https://github.com/NolanNtrg/craftstudio-2/releases',
    out: 'release/updates',
  })
  console.log(archive, manifest)
}
