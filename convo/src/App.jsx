import { useRef, useState, useEffect } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Check,
  ChevronDown,
  CircleAlert,
  CircleHelp,
  Download,
  FileText,
  Film,
  Image,
  LoaderCircle,
  LockKeyhole,
  Moon,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react'
import { accept, category, extension, formats, note, outputName, targets, validate } from './formats'
import { convert } from './convert'
import Folder from './Folder'

const shortcuts = [
  ['jpg', 'png'],
  ['mp4', 'mp3'],
  ['pdf', 'txt'],
  ['wav', 'mp3'],
]
const icons = { Images: Image, Video: Film, Audio: AudioLines, Documents: FileText }
const bytes = (size) =>
  size < 1024
    ? size + ' B'
    : size < 1048576
      ? (size / 1024).toFixed(1) + ' KB'
      : (size / 1048576).toFixed(2) + ' MB'

function Badge({ group }) {
  const Icon = icons[group]
  return (
    <span className={'badge ' + group}>
      <Icon size={20} />
    </span>
  )
}

function Info({ page, close }) {
  const ref = useRef()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <article>
        <div className="row">
          <h2 id="dialog-title">{page}</h2>
          <button className="icon" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {page === 'Supported formats' ? (
          <>
            {Object.entries(formats).map(([key, list]) => (
              <div key={key} className="format">
                <Badge group={key} />
                <div>
                  <strong>{key}</strong>
                  <p>{list.map((f) => (f === 'jpg' ? 'JPG / JPEG' : f.toUpperCase())).join(' · ')}</p>
                </div>
              </div>
            ))}
            <p>
              SVG, AVIF and BMP are input only. Images can also become PDFs. GIFs and animated images export
              as stills. Video can convert to audio if it has a soundtrack.
            </p>
            <p>
              Documents convert as text only. Scans require OCR first. Text files must use UTF-8. Support
              depends on your browser and the file’s codec.
            </p>
          </>
        ) : page === 'Privacy' ? (
          <>
            <h3>Your files stay on this device</h3>
            <p>
              This site processes the file in your browser. It does not send your file to a server or save a
              history of your conversions.
            </p>
            <p>
              Your browser downloads the tools needed for each format from this site. The hosting provider
              may log ordinary page requests. Only your theme preference is saved in local storage.
            </p>
            <p>
              Remove the file or close this tab to release the result. Downloads you saved remain on your
              device.
            </p>
          </>
        ) : (
          <>
            <h3>1. Choose a file</h3>
            <p>
              Drop one file into the box or use the file picker. Popular conversions preselect a file type
              and output.
            </p>
            <h3>2. Select the output</h3>
            <p>
              Pick a format and press Convert. Video and audio load a media engine on first use. Large files
              can take a few minutes or exceed available memory, especially on phones.
            </p>
            <h3>3. Download the result</h3>
            <p>
              Save your file before refreshing the page. You can change the output to run another conversion
              from the same original.
            </p>
          </>
        )}
      </article>
    </dialog>
  )
}

export default function App() {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('theme') === 'dark'
    } catch {
      return false
    }
  })
  const [page, setPage] = useState('')
  const [file, setFile] = useState(null)
  const [to, setTo] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [result, setResult] = useState(null)
  const [drag, setDrag] = useState(false)
  const [preset, setPreset] = useState(null)
  const picker = useRef()
  const job = useRef()
  const from = extension(file?.name || '')
  const hint = file && note(from, to)
  const busy = Boolean(status)

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light')
    } catch {
      /* Storage may be disabled. */
    }
  }, [dark])
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url)
    },
    [result],
  )
  useEffect(() => () => job.current?.abort(), [])

  function choose(pair) {
    setPreset(pair)
    setError('')
    picker.current.accept = pair ? (pair[0] === 'jpg' ? '.jpg,.jpeg' : '.' + pair[0]) : accept
    picker.current.click()
  }

  function reset() {
    job.current?.abort()
    setStatus('')
    setFile(null)
    setResult(null)
    setError('')
    setPreset(null)
  }

  function select(files) {
    setDrag(false)
    if (busy || !files.length) return
    if (files.length !== 1) return setError('Choose one file at a time.')
    const input = files[0]
    const problem = validate(input)
    if (problem) return setError(problem)
    const ext = extension(input.name)
    setTo(ext === preset?.[0] ? preset[1] : targets(ext)[0])
    setFile(input)
    setResult(null)
    setPreset(null)
    setError('')
  }

  async function run() {
    const controller = new AbortController()
    job.current = controller
    const { signal } = controller
    setError('')
    setStatus('Preparing file…')
    try {
      const blob = await convert(file, to, signal, (msg) => {
        if (!signal.aborted) setStatus(msg)
      })
      signal.throwIfAborted()
      if (!blob.size) throw new Error('The result was empty. Try another format.')
      setResult({ url: URL.createObjectURL(blob), size: blob.size, name: outputName(file.name, to) })
    } catch (e) {
      if (!signal.aborted)
        setError(
          e?.constructor === Error ? e.message : 'Conversion failed. Check the file or try a smaller one.',
        )
    } finally {
      if (!signal.aborted) setStatus('')
    }
  }

  return (
    <div className="layout">
      <header>
        <nav>
          <a className="brand" href="/">
            <img src="/mark.svg" alt="" />
            howTo<span>Convert</span>
          </a>
          <div className="links">
            <button onClick={() => setPage('Supported formats')}>
              <span className="wide">Supported </span>formats
            </button>
            <button onClick={() => setPage('How it works')} aria-label="How it works">
              <CircleHelp size={17} />
              <span className="wide">How it works</span>
            </button>
            <button
              className="icon theme"
              aria-label={'Use ' + (dark ? 'light' : 'dark') + ' mode'}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </nav>
      </header>
      <main>
        <h1>File Converter</h1>
        <p className="intro">Convert images, videos, audio and documents right in your browser.</p>
        <section className="panel" aria-label="File converter">
          <input
            ref={picker}
            type="file"
            hidden
            onChange={(e) => {
              select(e.target.files)
              e.target.value = ''
            }}
          />
          <div
            className={'zone' + (drag ? ' drag' : '') + (file ? ' selected' : '')}
            onDragOver={(e) => {
              e.preventDefault()
              if (!busy) setDrag(true)
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false)
            }}
            onDrop={(e) => {
              e.preventDefault()
              select(e.dataTransfer.files)
            }}
            onClick={() => {
              if (!file) choose(preset)
            }}
          >
            {!file ? (
              <>
                <Folder />
                <h2>
                  {drag
                    ? 'Release to select'
                    : preset
                      ? 'Drop a ' + preset[0].toUpperCase() + ' file here'
                      : 'Drop your file here'}
                </h2>
                <p>or browse from your device</p>
                <button
                  className="primary"
                  onClick={(e) => {
                    e.stopPropagation()
                    choose(preset)
                  }}
                >
                  <Plus />
                  Choose file
                </button>
                {preset && (
                  <button
                    className="icon clear"
                    aria-label="Clear preset"
                    onClick={(e) => {
                      e.stopPropagation()
                      reset()
                    }}
                  >
                    <X />
                  </button>
                )}
              </>
            ) : (
              <>
                <button className="icon clear" aria-label="Remove file" onClick={reset}>
                  <X />
                </button>
                <div className="file">
                  <Badge group={category(from)} />
                  <div>
                    <strong title={file.name}>{file.name}</strong>
                    <p>
                      {from.toUpperCase()} · {bytes(file.size)}
                    </p>
                  </div>
                </div>
                <label>
                  Convert to{' '}
                  <span className="select">
                    <select
                      disabled={busy}
                      value={to}
                      onChange={(e) => {
                        setTo(e.target.value)
                        setResult(null)
                        setError('')
                      }}
                    >
                      {targets(from).map((f) => (
                        <option key={f} value={f}>
                          {f.toUpperCase()}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={17} />
                  </span>
                </label>
                <div aria-live="polite" className="state">
                  {result ? (
                    <>
                      <p className="done">
                        <Check size={17} />
                        Ready · {bytes(result.size)}
                      </p>
                      <a className="primary" download={result.name} href={result.url}>
                        <Download />
                        Download {to.toUpperCase()}
                      </a>
                      <button className="secondary" onClick={reset}>
                        <RotateCcw size={15} />
                        Convert another file
                      </button>
                    </>
                  ) : busy ? (
                    <>
                      <p className="working">
                        <LoaderCircle size={18} />
                        {status}
                      </p>
                      <button
                        className="secondary"
                        onClick={() => {
                          job.current.abort()
                          setStatus('')
                        }}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      {hint && <p className="hint">{hint}</p>}
                      <button className="primary" onClick={run}>
                        Convert
                        <ArrowRight />
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
          {error && (
            <div role="alert">
              <CircleAlert size={18} />
              {error}
            </div>
          )}
          <div className="meta">
            <span>
              <LockKeyhole />
              Files stay on your device
            </span>
            <i />
            Max file size 100 MB
          </div>
        </section>
        {!file && (
          <section className="quick">
            <h2>Popular conversions</h2>
            <div className="grid">
              {shortcuts.map((pair) => (
                <button key={pair[0]} onClick={() => choose(pair)} aria-pressed={preset === pair}>
                  <Badge group={category(pair[0])} />
                  {pair[0].toUpperCase()}
                  <ArrowRight size={16} />
                  {pair[1].toUpperCase()}
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
      <footer>
        <div className="row">
          <span>
            Made by <a href="https://github.com/Arhaan-Siddiquee">Arhaan Siddiquee</a>
          </span>
          <div className="links">
            <button onClick={() => setPage('Privacy')}>
              <ShieldCheck size={16} />
              Privacy
            </button>
            <a href="https://github.com/Arhaan-Siddiquee/howtoConverter">
              GitHub
              <ArrowUpRight size={14} />
            </a>
          </div>
        </div>
      </footer>
      {page && <Info page={page} close={() => setPage('')} />}
    </div>
  )
}
