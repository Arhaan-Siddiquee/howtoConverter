import { strToU8, unzipSync, zipSync } from 'fflate'

const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const docxType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'

function makeWord(text) {
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const paragraphs = escaped
    .split('\n')
    .map(
      (line) =>
        '<w:p><w:r><w:t xml:space="preserve">' +
        line.replaceAll('\t', '</w:t><w:tab/><w:t xml:space="preserve">') +
        '</w:t></w:r></w:p>',
    )
    .join('')
  return new Blob(
    [
      zipSync({
        '[Content_Types].xml': strToU8(
          declaration +
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="' +
            docxType +
            '.main+xml"/></Types>',
        ),
        '_rels/.rels': strToU8(
          declaration +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
        ),
        'word/document.xml': strToU8(
          declaration +
            '<w:document xmlns:w="' +
            word +
            '"><w:body>' +
            paragraphs +
            '</w:body></w:document>',
        ),
      }),
    ],
    { type: docxType },
  )
}

function readWord(data) {
  const path = 'word/document.xml'
  let remaining = 12 * 1024 * 1024
  const xml = unzipSync(data, {
    filter: (entry) => entry.name === path && (remaining -= entry.originalSize) >= 0,
  })[path]
  if (!xml)
    throw new Error('Cannot read this DOCX. Check that it is unlocked and under 12 MB of document XML.')
  const doc = new DOMParser().parseFromString(new TextDecoder().decode(xml), 'application/xml')
  return Array.from(doc.getElementsByTagNameNS('*', 'p'), (p) =>
    Array.from(p.getElementsByTagNameNS('*', '*'), (node) => {
      if (node.localName === 't') return node.textContent
      if (node.localName === 'br' || node.localName === 'cr') return '\n'
      if (node.localName === 'tab') return '\t'
      return ''
    }).join(''),
  ).join('\n')
}

async function readPDF(data, signal, status) {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const task = pdfjs.getDocument({ data, isEvalSupported: false, stopAtErrors: true })
  task.onPassword = (respond) => respond(new Error('Unlock the PDF before converting.'))
  try {
    const pdf = await task.promise
    const pages = []
    for (let i = 1; i <= pdf.numPages; i++) {
      signal.throwIfAborted()
      status('Reading page ' + i + ' of ' + pdf.numPages)
      const page = await pdf.getPage(i)
      const { items } = await page.getTextContent()
      pages.push(items.map((item) => (item.str || '') + (item.hasEOL ? '\n' : '')).join(''))
      page.cleanup()
    }
    return pages.join('\n\n')
  } finally {
    await task.destroy()
  }
}

async function makePDF(text, signal, status) {
  const { PDFDocument, StandardFonts } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const chars = new Set(font.getCharacterSet())
  const supported = (value) => Array.from(value).every((c) => chars.has(c.codePointAt(0)))
  let canvas, ctx
  function context() {
    if (!ctx) {
      canvas = document.createElement('canvas')
      canvas.width = 1515
      canvas.height = 54
      ctx = canvas.getContext('2d')
      ctx.font = '36px Arial, sans-serif'
    }
    return ctx
  }
  const measure = (value) =>
    supported(value) ? font.widthOfTextAtSize(value, 36) : context().measureText(value).width
  let page,
    y = 0
  async function draw(line) {
    signal.throwIfAborted()
    if (y < 45) {
      if (pdf.getPageCount() >= 300)
        throw new Error('This would exceed 300 pages. Split the document and retry.')
      page = pdf.addPage([595, 842])
      y = 785
      status('Writing page ' + pdf.getPageCount())
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
    if (supported(line)) {
      page.drawText(line, { font, size: 12, x: 45, y })
    } else {
      context().clearRect(0, 0, canvas.width, canvas.height)
      ctx.fillText(line, 0, 39, canvas.width)
      const raster = await pdf.embedPng(canvas.toDataURL())
      page.drawImage(raster, { x: 45, y: y - 5, width: 505, height: 18 })
    }
    y -= 18
  }
  for (const paragraph of text.replaceAll('\t', '    ').split('\n')) {
    let line = '',
      width = 0
    for (const token of paragraph.split(/(\s+)/)) {
      const size = measure(token)
      if (width + size > 1480 && line) {
        await draw(line)
        line = ''
        width = 0
      }
      if (size > 1480) {
        for (const ch of token) {
          const advance = measure(ch)
          if (width + advance > 1480) {
            await draw(line)
            line = ''
            width = 0
          }
          line += ch
          width += advance
        }
      } else {
        line += token
        width += size
      }
    }
    await draw(line)
  }
  return new Blob([await pdf.save()], { type: 'application/pdf' })
}

export async function convertDocument(file, from, to, signal, status) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  signal.throwIfAborted()
  let text
  try {
    if (from === 'docx') text = readWord(bytes)
    else if (from === 'pdf') text = await readPDF(bytes, signal, status)
    else text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new Error(
      ['pdf', 'docx'].includes(from)
        ? 'Cannot read this document. Check for damage, large content or password protection.'
        : 'Please save the text as UTF-8 and retry.',
    )
  }
  signal.throwIfAborted()
  if (!text.trim()) throw new Error('No readable text found. Scanned documents need OCR before conversion.')
  if (text.length > 2000000)
    throw new Error('Document exceeds two million characters. Split it into smaller files.')
  if (text.includes('\0')) throw new Error('Choose a valid UTF-8 text document.')
  text = text.replace(/\r\n?/g, '\n').replace(/[\p{Cc}]/gu, (c) => (c === '\t' || c === '\n' ? c : ''))
  if (to === 'docx') return makeWord(text)
  if (to === 'pdf') return makePDF(text, signal, status)
  if (to === 'csv') {
    text = text
      .split('\n')
      .map((line) => {
        const safe = /^\s*[=+@-]/.test(line) ? "'" + line : line
        return '"' + safe.replaceAll('"', '""') + '"'
      })
      .join('\r\n')
  }
  const mime = { txt: 'plain', md: 'markdown', csv: 'csv' }
  return new Blob([text], { type: 'text/' + mime[to] + ';charset=utf-8' })
}
