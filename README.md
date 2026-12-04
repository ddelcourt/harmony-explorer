# Harmony Explorer

A jazz chord generation and playback web app — no build step, no install, just open and play.

Build any chord, preview it on a piano keyboard and guitar fretboard, see it on a grand staff, explore classic jazz progressions, generate new progressions with a seeded algorithm, and play everything through a high-quality soundfont or a built-in Web Audio synth.

## Features

- **Chord builder** — any root, quality, extension, and alteration; type any symbol directly (`Cmaj7`, `CΔ7`, `C7alt`, `C7#9b13`, slash chords, etc.)
- **Piano, guitar & score visualizations** — SVG rendered, real-time, updates on every chord change
- **Four play modes** — Chords, Arpeggio, Phrase, Funk — each with its own sub-controls (pattern, density, roll)
- **Progression editor** — sequencer grid, beat counts per chord, locked chords
- **Progression wiki** — library of classic jazz progressions (ii–V–I, blues, standards, modal)
- **Algorithmic generator** — seeded pseudo-random progressions by key, scale, style, and length
- **High-quality audio** — SpessaSynth soundfont engine (GeneralUser GS, ~30 MB, auto-downloaded) or instant built-in Web Audio synth
- **Master FX bus** — convolution reverb, tempo-synced delay, chorus, 8-band parametric EQ, compressor, spatial positioning, auto-pan, level meter
- **ADSR envelope** — attack, decay, sustain, release for the built-in synth (hidden when SpessaSynth is selected)
- **Velocity control** — base velocity + random range for natural dynamics
- **Oscilloscope** — full-screen real-time waveform visualizer
- **Full persistence** — all parameters auto-saved to localStorage, restored on reload
- **Named presets** — Save State / load any named snapshot
- **Project file** — export / import full state as JSON
- **Share link** — URL-encoded progression and settings via `?s=` parameter
- **MIDI export** — Type 0 MIDI file with tempo, program change, note on/off
- **Audio export** — M4A (Safari) or WAV stereo PCM (Chrome/Firefox)
- **Score PDF** — grand staff notation exported via jsPDF
- **Dark mode** — toggle between light and dark themes

## Run locally

No install required. From the project folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000> in your browser.

> SpessaSynth's AudioWorklet requires a secure context — `localhost` qualifies. Opening `index.html` directly as a `file://` URL will not work for audio.

## User guide

Open `help.html` in your browser (or click the **?** button in the app) for the full interactive user guide covering all features.

## Project structure

```
index.html                App shell and markup
help.html                 Full user guide
assets/css/styles.css     All styles (single file)
assets/js/core/core.js    Music theory, voicing engine, rendering, shared state
assets/js/audio/audio.js  Web Audio engine, SpessaSynth integration, master FX
assets/js/ui/bootstrap.js UI wiring, event handlers, generator, save/load, app init
assets/js/app.js          Legacy compatibility placeholder
archive/                  Older monolithic versions kept for reference
```

Load order: `core.js` → `audio.js` → `bootstrap.js`. No bundler, no framework, no TypeScript.

## Sound source

**SpessaSynth** is the default. On first load it auto-downloads **GeneralUser GS** (~30 MB) from jsDelivr:

```
https://cdn.jsdelivr.net/npm/generaluser@1.47.1/GeneralUser.sf2
```

- Select from dozens of GM instruments (Grand Piano, Electric Piano, Vibraphone, Guitar, Bass, Strings…).
- Click **Load soundfont file** to use your own `.sf2`, `.sf3`, or `.dls` file.
- Switch to **Built-in preview synth** in the Synth tab for instant audio with no download.

## Play modes

| Mode | Description |
|------|-------------|
| **Chords** | All notes struck simultaneously on every beat |
| **Arpeggio** | Notes swept up/down with configurable speed and pattern |
| **Phrase** | Melodic phrase over the chord; density and roll controls |
| **Funk** | Rhythmic strumming patterns; density and pattern controls |

## Save system

Three persistence layers:

1. **Auto-save** — localStorage, continuous; survives reloads.
2. **Named presets** — Save State adds a named snapshot; click to restore.
3. **Project file** — Export/import full state as JSON for backup or transfer.

Plus **Share link** (`?s=` URL param) and **Copy progression** (plain text chord symbols).

## Export

| Format | Notes |
|--------|-------|
| MIDI | Type 0, tempo + time sig + program change + note events |
| Audio | M4A on Safari; WAV 16-bit stereo PCM on Chrome/Firefox |
| Score PDF | Grand staff notation via jsPDF |

Export is not available while audio is playing — stop first.

## Keyboard shortcuts

| Key | Action |
|-----|--------|
| `Space` | Play / Pause |
| `Ctrl`+`Z` | Undo |
| `Ctrl`+`Y` / `Ctrl`+`Shift`+`Z` | Redo |
| `Esc` | Close oscilloscope |

## Tech

Plain HTML + vanilla JS. No framework, no TypeScript, no bundler.

- DOM queries: `$` alias for `document.querySelector`
- State mutations go through `apply()` / `setProg()` for undo/redo history
- SVGs (piano, guitar, score, sequencer) are redrawn from scratch on every state change
- SpessaSynth loaded via dynamic `import()` from unpkg; AudioWorklet requires secure context
