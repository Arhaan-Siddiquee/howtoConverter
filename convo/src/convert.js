import { category, extension, targets } from './formats'

async function image(file, from, to, signal) {
  const url = URL.createObjectURL(from === 'svg' ? file.slice(0, file.size, 'image/svg+xml') : file)
  const canvas = document.createElement('canvas')
  try {
    const img = new Image()
    img.src = url
    await img.decode().catch(() => {
      throw new Error('Cannot read this image. Check its format and try again.')
    })
    signal.throwIfAborted()
    const { naturalWidth: w, naturalHeight: h } = img
    if (!w || !h || w * h > 32000000 || Math.max(w, h) > 16384 || (to === 'gif' && w * h > 12000000)) {
      throw new Error('Image dimensions exceed the browser limit. Try a smaller image.')
    }
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (to === 'jpg' || to === 'gif') {
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, w, h)
    }
    ctx.drawImage(img, 0, 0)
    if (to === 'gif') {
      const { GIFEncoder, quantize, applyPalette } = await import('gifenc')
      const data = ctx.getImageData(0, 0, w, h).data
      const palette = quantize(data, 256)
      const gif = GIFEncoder()
      gif.writeFrame(applyPalette(data, palette), w, h, { palette })
      gif.finish()
      return new Blob([gif.bytes()], { type: 'image/gif' })
    }
    const type = 'image/' + (to === 'jpg' ? 'jpeg' : to === 'pdf' ? 'png' : to)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.92))
    if (blob?.type !== type) throw new Error('Your browser cannot write this image format. Try PNG or JPG.')
    if (to !== 'pdf') return blob
    const { PDFDocument } = await import('pdf-lib')
    const pdf = await PDFDocument.create()
    const png = await pdf.embedPng(await blob.arrayBuffer())
    const size = png.scale(Math.min(0.75, 14400 / Math.max(w, h)))
    pdf.addPage([size.width, size.height]).drawImage(png, size)
    return new Blob([await pdf.save()], { type: 'application/pdf' })
  } finally {
    URL.revokeObjectURL(url)
    canvas.width = canvas.height = 0
  }
}

export async function convert(file, to, signal, status) {
  const from = extension(file.name)
  if (!targets(from).includes(to)) throw new Error('Choose a supported output format.')
  switch (category(from)) {
    case 'Images':
      return image(file, from, to, signal)
    case 'Documents':
      return (await import('./documents')).convertDocument(file, from, to, signal, status)
    default:
      return (await import('./media')).media(file, from, to, signal, status)
  }
}
