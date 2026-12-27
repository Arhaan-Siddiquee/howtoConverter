import assert from 'node:assert/strict'
import test from 'node:test'
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate'
import { targets, formats, extension, outputName, fileFilter } from '../src/formats.js'
import { convertFile as table } from '../src/tables.js'
import { convertFile as subtitle } from '../src/subtitles.js'
import { convertFile as archive } from '../src/archives.js'

test('each advertised pair has a reverse option except HEIC input', () => {
  for (const from of Object.values(formats).flat()) {
    const outputs = targets(from)
    assert.equal(outputs.length, new Set(outputs).size)
    for (const to of outputs) assert.equal(targets(to).includes(from), from !== 'heic', from + ' to ' + to)
  }
})
test('picker recognizes aliases and double extensions', () => {
  assert.equal(extension('pack.tar.gz'), 'tgz')
  assert.equal(outputName('a.b.TAR.GZ', 'zip'), 'a.b.zip')
  assert.equal(extension('photo.HEIF'), 'heic')
  assert.equal(extension('table.NDJSON'), 'jsonl')
  assert.ok(fileFilter('tiff').includes('.tif'))
})
const records = [
  { name: 'a,"b"', code: '001' },
  { name: '冬', code: '012' },
]
const data = new Blob([JSON.stringify(records)])
for (const ext of [...formats.Tables, 'yaml', 'jsonl']) {
  test('JSON to ' + ext + ' and back preserves text and columns', async () => {
    const file = await table(data, 'json', ext)
    const roundtrip = await table(file, ext, 'json')
    assert.deepEqual(JSON.parse(await roundtrip.text()), records)
  })
}
test('workbook containing text expressions becomes escaped CSV', async () => {
  const file = await table(new Blob(['[{"value":"=2+2"}]']), 'json', 'xlsx')
  const result = await table(file, 'xlsx', 'csv')
  assert.match(await result.text(), /'=2\+2/)
})
test('bad records report an error', async () => {
  await assert.rejects(table(new Blob(['not json']), 'json', 'xlsx'), /Invalid JSON/)
  await assert.rejects(table(new Blob(['broken']), 'xlsx', 'json'), /workbook format/)
})
for (const to of ['vtt', 'sbv']) {
  test('subtitle round trip through ' + to, async () => {
    const input =
      '1\n00:00:00,123 --> 00:00:01,456\nLine one\nLine two\n\n2\n01:03:10,100 --> 01:03:12,000\n字幕\n'
    const result = await subtitle(await subtitle(new Blob([input]), 'srt', to), to, 'srt')
    assert.equal(await result.text(), input)
  })
}
test('ZIP to TAR to TGZ to ZIP preserves nested entries and bytes', async () => {
  const zip = new Blob([
    zipSync({
      'test/': new Uint8Array(),
      'test/data.txt': strToU8('東京\n'),
      'test/empty': new Uint8Array(),
    }),
  ])
  const tar = await archive(zip, 'zip', 'tar')
  const tgz = await archive(tar, 'tar', 'tgz')
  const result = await archive(tgz, 'tgz', 'zip')
  const files = unzipSync(new Uint8Array(await result.arrayBuffer()))
  assert.equal(strFromU8(files['test/data.txt']), '東京\n')
  assert.equal(files['test/empty'].length, 0)
})
test('rejects traversal paths', async () => {
  const bad = new Blob([zipSync({ '../bad.txt': strToU8('filtered') })])
  await assert.rejects(archive(bad, 'zip', 'tar'), /unsafe paths/)
})
