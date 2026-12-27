import { zipSync, unzipSync, gzipSync } from 'fflate'
import { packTar, unpackTar } from 'modern-tar'
import { limit } from './formats.js'

async function expand(file) {
  const reader = file.stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  let size = 0
  const chunks = []
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    if ((size += value.length) > limit) {
      await reader.cancel()
      throw new Error('Expanded archive exceeds 100 MB.')
    }
    chunks.push(value)
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer())
}
export async function convertFile(file, from, to) {
  const bytes = from === 'tgz' ? await expand(file) : new Uint8Array(await file.arrayBuffer())
  const entries = new Map()
  let total = 0
  function validate(name, size) {
    if (
      !name ||
      /^[a-z]:|^\/|\\|\0/i.test(name) ||
      name.split('/').some((s) => ['..', '__proto__', 'constructor', 'prototype'].includes(s))
    )
      throw new Error('Archive contains unsafe paths.')
    if (entries.has(name)) throw new Error('Archive contains duplicate paths.')
    total += size
    if (entries.size >= 2000 || total > limit)
      throw new Error('Use an archive with up to 2,000 entries and 100 MB unpacked.')
    entries.set(name, null)
  }
  if (from === 'zip') {
    const files = unzipSync(bytes, {
      filter: (entry) => {
        validate(entry.name, entry.originalSize)
        return true
      },
    })
    for (const name of entries.keys()) entries.set(name, files[name])
  } else {
    const items = await unpackTar(bytes)
    for (const { header, data } of items) {
      if (!['file', 'directory'].includes(header.type))
        throw new Error('Only files and directories are supported.')
      let name = header.name.replace(/^(\.\/)+/, '')
      if (!name && header.type === 'directory') continue
      if (header.type === 'directory' && !name.endsWith('/')) name += '/'
      validate(name, data?.length || 0)
      entries.set(name, data || new Uint8Array())
    }
  }
  if (!entries.size) throw new Error('Archive contains no entries.')
  if (to === 'zip') return new Blob([zipSync(Object.fromEntries(entries))], { type: 'application/zip' })
  const tar = await packTar(
    Array.from(entries, ([name, body]) => ({
      header: { name, type: name.endsWith('/') ? 'directory' : 'file', size: body.length },
      body,
    })),
  )
  return to === 'tgz'
    ? new Blob([gzipSync(tar)], { type: 'application/gzip' })
    : new Blob([tar], { type: 'application/x-tar' })
}
