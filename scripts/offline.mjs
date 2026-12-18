import { build } from 'vite'
import { writeFile } from 'node:fs/promises'

// 另製不連網的單檔版，與 Pages 的 dist 分離。
const bundle = await build({
  build: { write: false, modulePreload: false, assetsInlineLimit: 100000 },
})
const outputs = bundle.output
const entry = outputs.find((o) => o.type === 'chunk' && o.isEntry)
const css = outputs.find((o) => o.fileName.endsWith('.css'))
const page = outputs.find((o) => o.fileName === 'index.html')
if (!entry || !css || !page || outputs.length !== 3)
  throw Error('建置內容已變更，請確認單檔資源。')
const html = page.source
  .replace(/<script [^>]*src="[^"]+"[^>]*><\/script>/, '')
  .replace(
    /<link rel="stylesheet"[^>]*>/,
    () => '<style>' + css.source + '</style>',
  )
  .replace(
    '</body>',
    () =>
      '<script type="module">' +
      entry.code.replaceAll('</script', '<\\/script') +
      '</script></body>',
  )
await writeFile('Beyond-Fate.html', html)
