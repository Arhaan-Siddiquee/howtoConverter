export const formats = {
  Images: ['jpg', 'png', 'webp', 'gif', 'svg', 'avif', 'bmp'],
  Video: ['mp4', 'webm', 'avi', 'mov', 'mkv'],
  Audio: ['mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a'],
  Documents: ['pdf', 'docx', 'txt', 'md', 'csv'],
}

const aliases = { jpeg: 'jpg', markdown: 'md', oga: 'ogg' }
export const accept = [...Object.values(formats).flat(), ...Object.keys(aliases)]
  .map((ext) => '.' + ext)
  .join(',')
export const limit = 100 * 1024 * 1024

export function extension(name) {
  const ext = name.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase()
  return Object.hasOwn(aliases, ext) ? aliases[ext] : ext
}

export function category(ext) {
  return Object.keys(formats).find((key) => formats[key].includes(ext))
}

export function targets(ext) {
  const group = category(ext)
  const options =
    group === 'Images'
      ? ['jpg', 'png', 'webp', 'gif', 'pdf']
      : group === 'Video'
        ? [...formats.Video, ...formats.Audio]
        : formats[group] || []
  return options.filter((out) => out !== ext)
}

export function validate(file) {
  if (!category(extension(file.name))) return 'Unsupported file type. Check the list of supported formats.'
  if (!file.size) return 'This file is empty. Choose a file with content.'
  if (file.size > limit) return 'This file exceeds 100 MB. Choose a smaller file.'
}

export function outputName(name, ext) {
  return (name.slice(0, name.lastIndexOf('.')) || 'converted') + '.' + ext
}

export function note(from, to) {
  const group = category(from)
  if (group === 'Documents') {
    return (
      'Text only. Layout and images are omitted. ' +
      (to === 'csv'
        ? 'Each line becomes one CSV cell.'
        : from === 'pdf'
          ? 'Scans need OCR first.'
          : 'Markdown is treated as plain text.')
    )
  }
  if (group === 'Images') {
    return [
      from === 'gif' && 'Only the first frame is saved.',
      ['jpg', 'gif'].includes(to) && 'Transparent areas become white.',
      to === 'gif' && 'Uses up to 256 colors.',
    ]
      .filter(Boolean)
      .join(' ')
  }
  return (
    (group === 'Video' && category(to) === 'Audio' ? 'Extracts the first audio track. ' : '') +
    'The first conversion loads a 31 MB media engine. Keep this tab open.'
  )
}
