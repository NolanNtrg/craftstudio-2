import { createPrivateKey } from 'node:crypto'
import { readFileSync, copyFileSync } from 'node:fs'
import { buildUpdate } from './update-package.mjs'

const key = createPrivateKey(readFileSync(process.env.SPARKLE_TEST_KEY))
const out = 'release/preview'
for (const version of ['0.0.1', '0.0.2', '0.0.3']) {
  const { manifest } = await buildUpdate({
    version,
    key,
    base: 'https://github.com/NolanNtrg/craftstudio-2/releases',
    out,
    test: true,
    previewTag: 'sparkle-test-1',
  })
  if (version === '0.0.2') copyFileSync(manifest, out + '/step2-' + process.arch + '.xml')
}
