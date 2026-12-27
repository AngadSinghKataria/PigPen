# Pig Pen

Pig Pen is a free, private text studio with **72 browser-only tools**. Every page is plain HTML, CSS, and JavaScript. There is no backend, no account, and no upload.

The look is monochrome calligraphy: ink-black pigs, chalk paper, and grey flourishes.

## What you can do

- Count words, reading time, syllables, and readability
- Restyle, reverse, slugify, and clean text
- Convert CSV, JSON, XML, Base64, Morse, and hashes
- Format JSON, SQL, XML, CSS, and JavaScript
- Use Power Ink tools: un-formatter, batch ZIP processor, visual pipeline, schema inferencer, placeholder filler, 3-way move-aware diff, and local PII redaction

All 65 classic tools and 7 reliable client-side power tools have their own page under `tools/<slug>/`.

## Use it locally

```bash
python3 -m http.server 4173
```

Open `http://127.0.0.1:4173/`. Relative links also work from a GitHub Pages project subpath.

## Rebuild the static pages

Generated HTML is committed, so GitHub Pages needs no build step. If you change the catalog or templates:

```bash
npm run build
npm test
```

## Deploy on GitHub Pages

1. Push this repository to GitHub.
2. Open **Settings → Pages**.
3. Set **Source** to **Deploy from a branch**.
4. Choose the `main` branch and the `/ (root)` folder.
5. Save. The site will appear at `https://<user>.github.io/<repo>/`.

Because every asset path is relative, the same files also work on a custom domain at `/`.

## Privacy

Tools run in your browser. Speech features use the voices and microphone already on the device, and they show a clear message if the browser cannot help.

## Tests

```bash
npm test
npm run verify:browser
```
