function timestamp(value) {
  const match = value.match(/^(?:(\d+):)?(\d{2}):(\d{2})[,.](\d{1,3})$/)
  if (!match || +match[2] > 59 || +match[3] > 59) throw new Error('Invalid subtitle timestamp.')
  return (
    [String(match[1] || '0').padStart(2, '0'), match[2], match[3]].join(':') + '.' + match[4].padEnd(3, '0')
  )
}
export async function convertFile(file, from, to) {
  if (file.size > 5 * 1024 * 1024) throw new Error('Choose a subtitle file under 5 MB.')
  const text = new TextDecoder('utf-8', { fatal: true })
    .decode(await file.arrayBuffer())
    .replace(/\r\n?/g, '\n')
  const cues = []
  for (const block of text.trim().split(/\n[ \t]*\n+/)) {
    const lines = block.split('\n')
    if (from === 'vtt' && /^(WEBVTT|NOTE|STYLE|REGION)(\s|$)/.test(lines[0])) continue
    if (from !== 'sbv' && !lines[0].includes('-->')) lines.shift()
    const timing = lines
      .shift()
      ?.trim()
      .split(from === 'sbv' ? /\s*,\s*/ : /\s*-->\s*/)
    if (timing?.length !== 2 || !lines.length)
      throw new Error('Check subtitle timing and the blank lines between cues.')
    const start = timestamp(timing[0])
    const end = timestamp(timing[1].split(/\s+/)[0])
    const time = to === 'sbv' ? start + ',' + end : start + ' --> ' + end
    const prefix = to === 'srt' ? String(cues.length + 1) + '\n' : ''
    cues.push(prefix + (to === 'srt' ? time.replaceAll('.', ',') : time) + '\n' + lines.join('\n'))
  }
  if (!cues.length) throw new Error('No subtitle cues found.')
  return new Blob([to === 'vtt' ? 'WEBVTT\n\n' : '', cues.join('\n\n'), '\n'], {
    type: to === 'vtt' ? 'text/vtt' : 'text/plain',
  })
}
