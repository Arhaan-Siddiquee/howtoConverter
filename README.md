# howToConvert

[Open the converter](https://howtoconvert.vercel.app)

Drop a file, choose the output format and save the result. To extract a soundtrack, for example, drop an MP4, select MP3 and press **Convert**.

The browser does the work. The site has no upload endpoint or conversion history. Only the theme preference persists. Closing or refreshing the tab discards the current result.

| Input | Output | What to expect |
| --- | --- | --- |
| JPG, JPEG, PNG, WebP, GIF, SVG, BMP, AVIF | JPG, PNG, WebP, GIF, PDF | Still images only. JPEG and GIF flatten transparency onto white. GIF uses at most 256 colors. |
| MP4, WebM, MOV, AVI, MKV | Video or audio | First video and optional first audio stream. Audio extraction requires a soundtrack. |
| MP3, WAV, AAC, OGG, M4A, FLAC | Audio | Re-encodes the first audio stream. Lossy formats may reduce fidelity. |
| PDF, DOCX, UTF-8 TXT, MD, CSV | PDF, DOCX, TXT, MD, CSV | Text only. No OCR, layout reconstruction or embedded images. Markdown is treated as text. Each line becomes one cell in CSV. |

The file limit is 100 MB. Device memory and codec support can limit conversions further. Media conversion loads the single-threaded FFmpeg WebAssembly build on demand. PDFs with non-Latin text can contain rasterized lines. Document exports are limited to two million characters and 300 generated PDF pages.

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
