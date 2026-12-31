# Pig Pen

Pig Pen is a free collection of **72 private text utility tools** that run in the browser, built by the Frolicking Piggy team. Every page is plain HTML, CSS, and JavaScript. There is no backend, no account, and no upload.

The live site is at [https://frolicking-piggy.github.io/PigPen/](https://frolicking-piggy.github.io/PigPen/). The source repository is [https://github.com/Frolicking-Piggy/PigPen](https://github.com/Frolicking-Piggy/PigPen).

The look is monochrome: paper grain, engraved double-rule frames, dark bands, and original pig illustrations.

## What you can do

- Count words, reading time, syllables, and readability
- Restyle, reverse, slugify, and clean text
- Convert CSV, JSON, XML, Base64, Morse, and hashes
- Format JSON, SQL, XML, CSS, and JavaScript
- Use Power Text tools: un-formatter, batch ZIP processor, visual pipeline, schema inferencer, placeholder filler, 3-way move-aware diff, and local PII redaction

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
4. Choose the `gh-pages` branch and the `/ (root)` folder.
5. Save. The site will appear at `https://frolicking-piggy.github.io/PigPen/`.

Because every asset path is relative, the same files also work on a custom domain at `/`.

## Privacy

Tools run in your browser. Speech features use the voices and microphone already on the device, and they show a clear message if the browser cannot help.

## Why some advanced ideas are not here

Pig Pen stays zero-backend. These List 2 ideas were left out because they need a server, a signaling channel, or a heavy remote/ML model:

- Local OCR on messy screenshots — reliable OCR needs a heavy model or remote service.
- True semantic deduplicator — meaning-based duplicate detection needs an ML model.
- Live multi-user collaborative scratchpad — live collaboration needs a signaling server.
- Open-ended NL-to-regex — free-form language to regex needs a remote language model.
- Full cross-lingual transliteration — broad language transliteration needs large models or remote APIs.
- Zero-hallucination prose-to-bullet synthesizer — faithful summarization needs an ML model.
- Nuanced tone/register adjuster — tone rewriting is an open-ended language task.

## Tests

```bash
npm test
npm run verify:browser
```
