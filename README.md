# Jazz Harmony Engine

A jazz chord generation and playback web app — no build step, no install, just open and play.

Build any chord, preview it on a piano keyboard and guitar fretboard, see it on a grand staff, explore classic jazz progressions, generate new progressions with a seeded algorithm, and play everything through a high-quality soundfont or a built-in Web Audio synth.

## Features

- **Chord builder** — any root, quality, extension, and alteration
- **Piano & guitar visualisations** — SVG rendered, real-time
- **Grand staff notation** — score SVG updated on every chord change
- **Progression explorer** — classic jazz progressions wiki + sequencer grid
- **Algorithmic generator** — seeded random progressions
- **High-quality audio** — SpessaSynth soundfont engine (GeneralUser GS, ~30 MB, auto-downloaded) or instant built-in Web Audio synth
- **Master FX** — reverb, delay, chorus, compressor, level meter
- **Save / load** — progressions persist as JSON

## Run locally

No install required. From the project folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000> in your browser.

> SpessaSynth's AudioWorklet requires a secure context — `localhost` qualifies.

## Project structure

```
index.html              App shell and markup
assets/css/styles.css   All styles
assets/js/core/core.js  Music theory, voicing, rendering, shared state
assets/js/audio/audio.js  Web Audio engine and SpessaSynth integration
assets/js/ui/bootstrap.js  UI wiring, event handlers, app bootstrap
assets/js/app.js        Legacy compatibility placeholder
```

## Sound source

**SpessaSynth** is the default. On first page load it auto-downloads **GeneralUser GS** (~30 MB) from jsDelivr:

```
https://cdn.jsdelivr.net/npm/generaluser@1.47.1/GeneralUser.sf2
```

- Click **Load soundfont file** to use your own `.sf2`, `.sf3`, or `.dls` file.
- Switch to **Built-in preview synth** in the Synth tab for instant audio with no download.

## Tech

Plain HTML + vanilla JS. No framework, no TypeScript, no bundler. Load order: `core.js` → `audio.js` → `bootstrap.js`.
