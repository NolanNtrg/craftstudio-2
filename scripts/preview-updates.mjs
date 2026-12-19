import { createPrivateKey } from 'node:crypto'
import { readFileSync, copyFileSync } from 'node:fs'
import { buildUpdate } from './update-package.mjs'

const key = createPrivateKey(readFileSync(process.env.SPARKLE_TEST_KEY))
const out = 'release/preview2'
for (const version of ['0.0.4', '0.0.5']) {
  const { manifest } = await buildUpdate({
    version,
    key,
    base: 'https://github.com/NolanNtrg/craftstudio-2/releases',
    out,
    test: true,
    previewTag: 'sparkle-test-2',
  })
  if (version === '0.0.4') copyFileSync(manifest, out + '/step4-' + process.arch + '.xml')
}
