import { FFmpeg } from '@ffmpeg/ffmpeg'
import core from '@ffmpeg/core?url'
import wasm from '@ffmpeg/core/wasm?url'
import { category } from './formats'

const h264 = ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '21', '-c:a', 'aac']
const encoders = {
  mp4: ['video/mp4', ...h264, '-movflags', '+faststart'],
  mov: ['video/quicktime', ...h264],
  mkv: ['video/x-matroska', ...h264],
  avi: ['video/x-msvideo', '-c:v', 'mpeg4', '-q:v', '4', '-c:a', 'libmp3lame'],
  webm: [
    'video/webm',
    '-c:v',
    'libvpx',
    '-deadline',
    'realtime',
    '-cpu-used',
    '5',
    '-b:v',
    '2M',
    '-c:a',
    'libopus',
  ],
  flv: ['video/x-flv', ...h264, '-f', 'flv'],
  wmv: ['video/x-ms-wmv', '-c:v', 'wmv2', '-b:v', '2M', '-c:a', 'wmav2', '-ar', '44100', '-ac', '2'],
  mpg: [
    'video/mpeg',
    '-c:v',
    'mpeg2video',
    '-r',
    '25',
    '-q:v',
    '4',
    '-c:a',
    'mp2',
    '-ar',
    '48000',
    '-ac',
    '2',
  ],
  ts: ['video/mp2t', ...h264, '-f', 'mpegts'],
  '3gp': ['video/3gpp', ...h264, '-ac', '2', '-f', '3gp'],
  gif: ['image/gif', '-loop', '0'],
  opus: ['audio/ogg', '-c:a', 'libopus', '-ar', '48000', '-b:a', '128k'],
  aiff: ['audio/aiff', '-c:a', 'pcm_s16be'],
  wma: ['audio/x-ms-wma', '-c:a', 'wmav2', '-ar', '44100', '-ac', '2'],
  ac3: ['audio/ac3', '-c:a', 'ac3', '-ar', '48000', '-b:a', '384k'],
  mp2: ['audio/mpeg', '-c:a', 'mp2', '-ar', '48000', '-ac', '2', '-b:a', '192k'],
  caf: ['audio/x-caf', '-c:a', 'pcm_s16le'],
  mp3: ['audio/mpeg', '-c:a', 'libmp3lame', '-q:a', '2'],
  wav: ['audio/wav', '-c:a', 'pcm_s16le'],
  ogg: ['audio/ogg', '-c:a', 'libvorbis', '-q:a', '5'],
  aac: ['audio/aac', '-c:a', 'aac', '-b:a', '192k'],
  m4a: ['audio/mp4', '-c:a', 'aac', '-b:a', '192k'],
  flac: ['audio/flac', '-c:a', 'flac'],
}

export async function media(file, from, to, signal, status) {
  const ff = new FFmpeg()
  const stop = () => ff.terminate()
  signal.throwIfAborted()
  signal.addEventListener('abort', stop)
  let missing = false
  try {
    status('Loading media engine…')
    await ff.load({
      coreURL: new URL(core, location.href).href,
      wasmURL: new URL(wasm, location.href).href,
    })
    signal.throwIfAborted()
    status('Reading file…')
    await ff.writeFile('input.' + from, new Uint8Array(await file.arrayBuffer()))
    const [type, ...args] = encoders[to]
    const audio = category(to) === 'Audio'
    let streams
    if (audio) streams = ['-map', '0:a:0', '-vn']
    else if (category(from) === 'Audio') {
      streams = [
        '-filter_complex',
        '[0:a:0]aformat=channel_layouts=mono,showwaves=s=640x360:mode=line:rate=25:colors=0x4985ff,format=yuv420p[wave]',
        '-map',
        '[wave]',
        '-map',
        '0:a:0',
      ]
    } else if (to === 'gif') {
      streams = ['-map', '0:V:0', '-an', '-vf', "fps=12,scale='min(480,iw)':-1:flags=lanczos"]
    } else {
      streams = [
        '-map',
        '0:V:0',
        '-map',
        '0:a:0?',
        '-vf',
        'pad=ceil(iw/2)*2:ceil(ih/2)*2',
        '-pix_fmt',
        'yuv420p',
      ]
    }
    ff.on('log', ({ message }) => {
      if (/matches no streams/i.test(message)) missing = true
    })
    ff.on('progress', ({ progress }) => {
      if (progress > 0 && progress < 1) status('Converting… ' + Math.floor(progress * 100) + '%')
    })
    status('Converting…')
    const result = await ff.exec(['-xerror', '-i', 'input.' + from, ...streams, ...args, 'output.' + to])
    if (missing) throw new Error('No ' + (audio ? 'audio' : 'video') + ' track found in this file.')
    if (result !== 0)
      throw new Error('Could not decode or encode this file. Try another format or a smaller file.')
    const bytes = await ff.readFile('output.' + to)
    return new Blob([bytes], { type })
  } finally {
    signal.removeEventListener('abort', stop)
    stop()
  }
}
