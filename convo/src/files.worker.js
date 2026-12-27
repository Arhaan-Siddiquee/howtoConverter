import { category } from './formats'
self.onmessage = async ({ data: { file, from, to } }) => {
  try {
    const group = category(from)
    const { convertFile } =
      group === 'Archives'
        ? await import('./archives')
        : group === 'Subtitles'
          ? await import('./subtitles')
          : await import('./tables')
    self.postMessage({ blob: await convertFile(file, from, to) })
  } catch (e) {
    self.postMessage({ error: e.message || 'Unable to convert this file.' })
  }
}
