import { category, extension, isMedia, targets } from './formats'

export async function convert(file, to, signal, status) {
  const from = extension(file.name)
  if (!targets(from).includes(to)) throw new Error('Choose a supported output format.')
  if (isMedia(from, to)) return (await import('./media')).media(file, from, to, signal, status)
  if (category(from) === 'Images') return (await import('./images')).image(file, from, to, signal)
  if ([category(from), category(to)].includes('Documents')) {
    return (await import('./documents')).convertDocument(file, from, to, signal, status)
  }
  status('Converting…')
  return runWorker(file, from, to, signal)
}

function runWorker(file, from, to, signal) {
  signal.throwIfAborted()
  const worker = new Worker(new URL('./files.worker.js', import.meta.url), { type: 'module' })
  let abort
  return new Promise((resolve, reject) => {
    abort = () => reject(signal.reason)
    signal.addEventListener('abort', abort)
    worker.onmessage = ({ data }) => (data.error ? reject(new Error(data.error)) : resolve(data.blob))
    worker.onerror = () => reject(new Error('Could not load converter. Refresh the page and retry.'))
    worker.postMessage({ file, from, to })
  }).finally(() => {
    signal.removeEventListener('abort', abort)
    worker.terminate()
  })
}
