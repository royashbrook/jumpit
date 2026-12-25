import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import test from 'node:test'

// a shared link unfurls with a picture: the built page head carries the eight share tags once each,
// the card image ships byte for byte, and it stays out of the offline shell (nothing in the game uses it)
const HOST = 'https://jumpit.royashbrook.com'
const SHARE = {
  'og:title': 'Jumpit',
  'og:description': 'a warm storybook platform game for kids. hop through the pages.',
  'og:url': `${HOST}/`,
  'og:type': 'website',
  'og:image': `${HOST}/og.png`,
  'og:image:width': '1280',
  'og:image:height': '640',
  'twitter:card': 'summary_large_image',
}

test('the built page carries each share tag once, with its value', async () => {
  const html = await readFile('build/index.html', 'utf8')
  const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'))
  // one tag per line, so a line reader finds it the same way an unfurler does
  const metas = head.split('\n').filter(line => /<meta\b/.test(line)).map(line => ({
    key: line.match(/\b(?:property|name)="([^"]*)"/)?.[1],
    content: line.match(/\bcontent="([^"]*)"/)?.[1],
  }))
  for (const [key, content] of Object.entries(SHARE)) {
    assert.deepEqual(metas.filter(meta => meta.key === key), [{ key, content }], key)
  }
  assert.equal(metas.filter(meta => /^(og|twitter):/.test(meta.key ?? '')).length, Object.keys(SHARE).length)
})

test('the card image ships as it is, and stays out of the offline shell', async () => {
  assert.ok((await readFile('build/og.png')).equals(await readFile('og.png')))
  const listeners = {}
  let shell
  vm.runInNewContext(await readFile('build/sw.js', 'utf8'), {
    self: { addEventListener: (event, handler) => { listeners[event] = handler }, skipWaiting() {} },
    caches: { open: async () => ({ addAll: async paths => { shell = [...paths] } }) },
  })
  let installed
  listeners.install({ waitUntil: promise => { installed = promise } })
  await installed
  assert.ok(shell.includes('./icon-192.png'))
  assert.equal(shell.includes('./og.png'), false)
})
