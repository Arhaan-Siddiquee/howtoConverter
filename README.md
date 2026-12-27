# howToConvert

[Open the converter](https://howtoconvert.vercel.app)

Drop a file to detect its type or choose **From** and **To** first. Use the arrow button to swap a pair before picking a file. After converting, **Convert back** uses the result as the next input without a second upload. Download the first result before switching if you want to keep both versions.

All conversion runs in your browser. The site has no upload endpoint or conversion history. Only the theme preference persists. Closing or refreshing the tab discards the current result.

## Supported conversions

The picker lists 53 formats and shows compatible outputs for each input. Formats within a row convert both ways unless noted. A reverse conversion cannot recover information lost in the first pass.

| Group | Formats | What to expect |
| --- | --- | --- |
| Images | JPG, PNG, WebP, GIF, SVG, AVIF, BMP, TIFF, ICO, HEIC | HEIC/HEIF is import only. Image conversions use the first frame. SVG embeds PNG pixels. ICO fits the image into 256 × 256. |
| Video | MP4, WebM, AVI, MOV, MKV, FLV, WMV, MPG, TS, 3GP | The first video and optional first audio track are re-encoded. |
| Audio | MP3, WAV, OGG, AAC, FLAC, M4A, Opus, AIFF, WMA, AC3, MP2, CAF | Extract the first audio track from video or create a waveform video from audio. |
| Documents | PDF, DOCX, TXT, MD, HTML, ODT | Text only. Layout, styling and images are omitted. Scans need OCR first. Markdown is treated as plain text. |
| Tables | XLSX, XLS, XLSB, ODS, CSV, TSV | Uses displayed values from the first worksheet. Formulas and formatting are omitted. CSV and TSV can also exchange text with documents. |
| Data | JSON, YAML, JSONL | For spreadsheet export use an array of records or rows. Unique nonempty headers become field names. Nested values become JSON strings. |
| Subtitles | SRT, WebVTT, SBV | Preserves cue timing and text. Cue IDs, positioning and style blocks are omitted. |
| Archives | ZIP, TAR, TGZ / TAR.GZ | Regular files and directories only. No links, encryption, permissions or timestamp preservation. |

**PDF and images** — Each image can become a one-page PDF. A single PDF page downloads as an image. Multiple pages download together in a ZIP, up to 100 pages and 100 MB of rendered images.

**Video and GIF** — Video produces a silent animated GIF, up to 480 pixels wide at 12 fps. GIF to video encodes one pass through the animation.

## Limits

Files are limited to 100 MB. Device memory and codecs can limit conversions further. The browser loads the 31 MB FFmpeg WebAssembly engine only for media jobs. Text input must use UTF-8. PDFs with non-Latin text can contain rasterized lines. Document exports are limited to two million characters and 300 generated PDF pages. Tables and structured data accept up to 20 MB, tables up to 500,000 cells, subtitles up to 5 MB and archives up to 2,000 entries or 100 MB unpacked.

## Development

Use Node 22.13+ or 24 and npm. The Vite app lives in `convo/`.

```sh
cd convo
npm ci
npm run dev
```

Run `npm test`, `npm run lint` and `npm run build` before publishing. Vercel uses `convo` as the project root and serves `dist`. Keep the generated worker scripts and WebAssembly file on the same origin.

## Browser checks

Run `npm run preview` after building. With FFmpeg on your path, run the following in a second terminal from `convo/` in a Python virtual environment.

```sh
python -m pip install playwright pillow
python -m playwright install chromium
python tests/browser.py
```

The smoke test generates small fixtures, downloads each output, reopens the images, checks document round trips and decodes the media. Pass a site URL as the first argument to test a deployment.

## Conversion libraries

Image export uses Canvas and [gifenc](https://github.com/mattdesl/gifenc). Document support uses [PDF.js](https://github.com/mozilla/pdf.js), [pdf-lib](https://github.com/Hopding/pdf-lib) and [fflate](https://github.com/101arrowz/fflate). The media worker uses [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) and its [GPL-2.0-or-later core](https://www.npmjs.com/package/@ffmpeg/core/v/0.12.10).

Additional codecs and parsers include jSquash AVIF, heic-decode, UTIF2, SheetJS, Papa Parse, YAML and modern-tar. These load on demand.
