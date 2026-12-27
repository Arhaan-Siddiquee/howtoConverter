export const formats = {
  Images: ['jpg', 'png', 'webp', 'gif', 'svg', 'avif', 'bmp', 'tiff', 'ico', 'heic'],
  Video: ['mp4', 'webm', 'avi', 'mov', 'mkv', 'flv', 'wmv', 'mpg', 'ts', '3gp'],
  Audio: ['mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a', 'opus', 'aiff', 'wma', 'ac3', 'mp2', 'caf'],
  Documents: ['pdf', 'docx', 'txt', 'md', 'html', 'odt'],
  Tables: ['xlsx', 'csv', 'tsv', 'ods', 'xls', 'xlsb'],
  Data: ['json', 'yaml', 'jsonl'],
  Subtitles: ['srt', 'vtt', 'sbv'],
  Archives: ['zip', 'tar', 'tgz'],
}

const aliases = {
  jpeg: 'jpg',
  jpe: 'jpg',
  markdown: 'md',
  oga: 'ogg',
  heif: 'heic',
  tif: 'tiff',
  mpeg: 'mpg',
  m4v: 'mp4',
  mts: 'ts',
  m2ts: 'ts',
  aif: 'aiff',
  htm: 'html',
  yml: 'yaml',
  ndjson: 'jsonl',
  'tar.gz': 'tgz',
}
const extensions = [...Object.values(formats).flat(), ...Object.keys(aliases)]
export const accept = extensions.map((ext) => '.' + ext).join(',')
export const limit = 100 * 1024 * 1024
export function fileFilter(from) {
  return extensions
    .filter((f) => extension('x.' + f) === from)
    .map((f) => '.' + f)
    .join(',')
}
export function extension(name) {
  const ext = name.match(/\.(tar\.gz|[a-z0-9]+)$/i)?.[1].toLowerCase()
  return Object.hasOwn(aliases, ext) ? aliases[ext] : ext
}
export function category(ext) {
  return Object.keys(formats).find((key) => formats[key].includes(ext))
}

function options(ext) {
  const group = category(ext)
  switch (group) {
    case 'Images':
      return [...formats.Images, 'pdf', ...(ext === 'gif' ? formats.Video : [])]
    case 'Video':
      return [...formats.Video, ...formats.Audio, 'gif']
    case 'Audio':
      return [...formats.Audio, ...formats.Video]
    case 'Documents':
      return [...formats.Documents, 'csv', 'tsv', ...(ext === 'pdf' ? formats.Images : [])]
    case 'Tables':
      return [
        ...formats.Tables,
        ...formats.Data,
        ...(['csv', 'tsv'].includes(ext) ? formats.Documents : []),
      ]
    case 'Data':
      return [...formats.Data, ...formats.Tables]
    default:
      return formats[group] || []
  }
}
export function targets(ext) {
  return options(ext).filter((out) => out !== ext && out !== 'heic')
}
export function isMedia(from, to) {
  return ['Video', 'Audio'].includes(category(from)) || category(to) === 'Video'
}
export function validate(file) {
  if (!category(extension(file.name))) return 'Unsupported file type. Check the list of supported formats.'
  if (!file.size) return 'This file is empty. Choose a file with content.'
  if (file.size > limit) return 'This file exceeds 100 MB. Choose a smaller file.'
}
export function outputName(name, ext) {
  return (name.replace(/\.(tar\.gz|[^.]+)$/i, '') || 'converted') + '.' + ext
}
export function note(from, to) {
  const group = category(from),
    out = category(to)
  if (isMedia(from, to)) {
    const detail =
      to === 'gif'
        ? 'Animated GIF without sound, up to 480 px wide at 12 fps.'
        : from === 'gif'
          ? 'Plays the animation once, without audio.'
          : group === 'Video' && out === 'Audio'
            ? 'Extracts the first audio track.'
            : group === 'Audio' && out === 'Video'
              ? 'Creates a waveform video using your audio.'
              : ''
    return [detail, 'The first conversion loads a 31 MB media engine.'].filter(Boolean).join(' ')
  }
  if (group === 'Images' || out === 'Images')
    return [
      from === 'pdf' && 'All pages are rendered. Multiple pages download as a ZIP.',
      ['gif', 'webp', 'heic', 'tiff', 'avif'].includes(from) && 'Uses the first image or frame.',
      ['jpg', 'gif', 'bmp'].includes(to) && 'Transparent areas become white.',
      to === 'gif' && 'Uses up to 256 colors.',
      to === 'svg' && 'Embeds a PNG inside SVG. It does not trace vector paths.',
      to === 'ico' && 'Fits the image into a 256 × 256 icon.',
    ]
      .filter(Boolean)
      .join(' ')
  if (group === 'Documents' || out === 'Documents')
    return [
      'Text only. Layout and images are omitted.',
      ['csv', 'tsv'].includes(to) && 'Each line becomes one cell.',
      from === 'pdf' && 'Scans need OCR first.',
      (from === 'md' || to === 'md') && 'Markdown is treated as plain text.',
    ]
      .filter(Boolean)
      .join(' ')
  if (group === 'Archives')
    return 'Regular files and folders only. Links, permissions and timestamps are not preserved.'
  if (group === 'Subtitles') return 'Keeps cue text and timing. Styles, positions and cue IDs are omitted.'
  if (group === 'Data' && out === 'Data')
    return 'JSONL uses one record per line. Comments and formatting are omitted.'
  return 'Uses values from the first sheet. Formulas and styling are omitted. Structured data uses the first row as field names.'
}
