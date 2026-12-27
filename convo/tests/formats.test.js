import test from 'node:test'
import assert from 'node:assert/strict'
import { category, extension, formats, limit, outputName, targets, validate } from '../src/formats.js'
import { convertDocument } from '../src/documents.js'
import { strFromU8, unzipSync } from 'fflate'
import { PDFDocument } from 'pdf-lib'

test('file names keep dots, normalize aliases and ignore case', () => {
  assert.equal(extension('second.edit.JPEG'), 'jpg')
  assert.equal(extension('notes.MarkDown'), 'md')
  assert.equal(extension('no-extension'), undefined)
  assert.equal(outputName('second.edit.JPEG', 'png'), 'second.edit.png')
  assert.equal(outputName('.txt', 'pdf'), 'converted.pdf')
})
test('empty, oversized and unsupported files are rejected', () => {
  assert.match(validate({ name: 'a.jpg', size: 0 }), /empty/)
  assert.match(validate({ name: 'a.mp4', size: limit + 1 }), /100 MB/)
  assert.match(validate({ name: 'a.jpg.exe', size: 9 }), /Unsupported/)
  assert.equal(validate({ name: 'a.mp4', size: limit }), undefined)
})
test('every input has a valid target and no identity conversion', () => {
  for (const ext of Object.values(formats).flat()) {
    const list = targets(ext)
    assert.ok(list.length > 0)
    assert.ok(list.every((out) => category(out) && out !== ext))
  }
  assert.ok(targets('mp4').includes('mp3'))
  assert.ok(!targets('mp3').includes('mp4'))
  assert.ok(!targets('jpg').includes('svg'))
  assert.deepEqual(targets('exe'), [])
})
const write = (text, to) =>
  convertDocument(new Blob([text]), 'txt', to, new AbortController().signal, () => {})
test('DOCX output is an OOXML package with escaped text', async () => {
  const file = await write('one & <two>\nthree', 'docx')
  const parts = unzipSync(new Uint8Array(await file.arrayBuffer()))
  assert.ok(parts['_rels/.rels'] && parts['[Content_Types].xml'])
  assert.match(strFromU8(parts['word/document.xml']), /one &amp; &lt;two&gt;/)
})
test('CSV preserves punctuation and escapes formulas', async () => {
  const file = await write('one,"two"\n=1+1', 'csv')
  assert.equal(await file.text(), '"one,""two"""\r\n"\'=1+1"')
})
test('binary data cannot be exported as plain text', async () => {
  await assert.rejects(write('abc\0def', 'md'), /UTF-8/)
})
test('reopens a multi-page PDF', async () => {
  const file = await write('row\n'.repeat(70), 'pdf')
  const pdf = await PDFDocument.load(await file.arrayBuffer())
  assert.equal(pdf.getPageCount(), 2)
})
