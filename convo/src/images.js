import { limit } from './formats'

function dimensions(w, h, to) {
  if (
    !w ||
    !h ||
    w * h > 32000000 ||
    Math.max(w, h) > 16384 ||
    (['gif', 'avif'].includes(to) && w * h > 12000000)
  ) {
    throw new Error('Image dimensions exceed the browser limit. Try a smaller image.')
  }
}

async function loadImage(file, from, signal) {
  if (from === 'tiff' || from === 'heic') {
    const bytes = await file.arrayBuffer()
    let pixels
    if (from === 'tiff') {
      const { default: utif } = await import('utif2')
      const frame = utif.decode(bytes)[0]
      dimensions(frame?.t256?.[0], frame?.t257?.[0])
      utif.decodeImage(bytes, frame)
      pixels = new ImageData(new Uint8ClampedArray(utif.toRGBA8(frame)), frame.width, frame.height)
    } else {
      const { default: heic } = await import('heic-decode')
      const images = await heic.all({ buffer: new Uint8Array(bytes) })
      try {
        const { width, height } = images[0]
        dimensions(width, height)
        const { data } = await images[0].decode()
        pixels = new ImageData(data, width, height)
      } finally {
        images.dispose()
      }
    }
    return createImageBitmap(pixels)
  }
  const url = URL.createObjectURL(from === 'svg' ? file.slice(0, file.size, 'image/svg+xml') : file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    signal.throwIfAborted()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

function bitmap(data, w, h) {
  const stride = (3 * w + 3) & ~3
  const bytes = new Uint8Array(54 + stride * h)
  const header = new DataView(bytes.buffer)
  bytes.set([66, 77])
  for (const [pos, n] of [
    [2, bytes.length],
    [10, 54],
    [14, 40],
    [18, w],
    [22, h],
    [34, stride * h],
  ])
    header.setUint32(pos, n, true)
  header.setUint16(26, 1, true)
  header.setUint16(28, 24, true)
  for (let y = 0; y < h; y++) {
    let p = 54 + (h - 1 - y) * stride
    for (let i = y * w * 4; i < (y + 1) * w * 4; i += 4) {
      bytes[p++] = data[i + 2]
      bytes[p++] = data[i + 1]
      bytes[p++] = data[i]
    }
  }
  return new Blob([bytes], { type: 'image/bmp' })
}

async function native(canvas, to) {
  const type = 'image/' + (to === 'jpg' ? 'jpeg' : to)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.92))
  if (blob?.type !== type) throw new Error('Your browser cannot write this image format. Try PNG or JPG.')
  return blob
}

async function encode(canvas, to) {
  const { width: w, height: h } = canvas
  dimensions(w, h, to)
  if (['jpg', 'png', 'webp'].includes(to)) return native(canvas, to)
  if (to === 'svg') {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' +
      w +
      '" height="' +
      h +
      '" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '"><image width="100%" height="100%" xlink:href="' +
      canvas.toDataURL() +
      '"/></svg>'
    return new Blob([svg], { type: 'image/svg+xml' })
  }
  if (to === 'ico') {
    const icon = document.createElement('canvas')
    icon.width = icon.height = 256
    const scale = 256 / Math.max(w, h)
    icon
      .getContext('2d')
      .drawImage(canvas, (256 - w * scale) / 2, (256 - h * scale) / 2, w * scale, h * scale)
    const png = await native(icon, 'png')
    const header = new Uint8Array(22)
    header.set([0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 32, 0])
    const view = new DataView(header.buffer)
    view.setUint32(14, png.size, true)
    view.setUint32(18, 22, true)
    return new Blob([header, png], { type: 'image/x-icon' })
  }
  if (to === 'pdf') {
    const { PDFDocument } = await import('pdf-lib')
    const pdf = await PDFDocument.create()
    const png = await pdf.embedPng(await (await native(canvas, 'png')).arrayBuffer())
    const size = png.scale(0.75)
    pdf.addPage([size.width, size.height]).drawImage(png, size)
    return new Blob([await pdf.save()], { type: 'application/pdf' })
  }
  const pixels = canvas.getContext('2d').getImageData(0, 0, w, h)
  if (to === 'bmp') return bitmap(pixels.data, w, h)
  if (to === 'tiff') {
    const { default: utif } = await import('utif2')
    return new Blob([utif.encodeImage(pixels.data.buffer, w, h)], { type: 'image/tiff' })
  }
  if (to === 'avif') {
    const { default: avif } = await import('@jsquash/avif/encode.js')
    return new Blob([await avif(pixels, { quality: 75, speed: 8 })], { type: 'image/avif' })
  }
  if (to !== 'gif') throw new Error('Unknown image format.')
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc')
  const palette = quantize(pixels.data, 256)
  const gif = GIFEncoder()
  gif.writeFrame(applyPalette(pixels.data, palette), w, h, { palette })
  gif.finish()
  return new Blob([gif.bytes()], { type: 'image/gif' })
}

export async function image(file, from, to, signal) {
  const img = await loadImage(file, from, signal).catch(() => {
    throw new Error('Cannot read this image. Check its format and dimensions.')
  })
  const canvas = document.createElement('canvas')
  try {
    signal.throwIfAborted()
    const w = img.naturalWidth || img.width,
      h = img.naturalHeight || img.height
    dimensions(w, h, to)
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (['jpg', 'bmp', 'gif'].includes(to)) {
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, w, h)
    }
    ctx.drawImage(img, 0, 0)
    return await encode(canvas, to)
  } finally {
    img.close?.()
    canvas.width = canvas.height = 0
  }
}

export async function renderPages(pdf, to, signal, status) {
  const files = {}
  let total = 0
  if (pdf.numPages > 100) throw new Error('Please split the PDF into groups of at most 100 pages.')
  for (let i = 1; i <= pdf.numPages; i++) {
    signal.throwIfAborted()
    status('Rendering page ' + i + ' of ' + pdf.numPages)
    const page = await pdf.getPage(i)
    const canvas = document.createElement('canvas')
    try {
      const viewport = page.getViewport({ scale: 4 / 3 })
      const w = Math.ceil(viewport.width),
        h = Math.ceil(viewport.height)
      dimensions(w, h, to)
      canvas.width = w
      canvas.height = h
      const render = page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport })
      const cancel = () => render.cancel()
      signal.addEventListener('abort', cancel)
      try {
        await render.promise
      } finally {
        signal.removeEventListener('abort', cancel)
      }
      const blob = await encode(canvas, to)
      if (pdf.numPages === 1) return blob
      total += blob.size
      if (total > limit) throw new Error('Rendered pages exceed 100 MB. Split the PDF and retry.')
      files['page-' + String(i).padStart(3, '0') + '.' + to] = new Uint8Array(await blob.arrayBuffer())
    } finally {
      page.cleanup()
      canvas.width = canvas.height = 0
    }
  }
  const { zipSync } = await import('fflate')
  return new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' })
}
