# Harmony Explorer — Claude context

## What this project is

A powerful jazz chord generation and playback web app. It lets users build any chord, preview it on a piano keyboard and guitar fretboard, see it on a grand staff, explore classic jazz progressions, generate new progressions with a seeded algorithm, and play everything through a high-quality soundfont or a built-in Web Audio synth.

## Architecture

The app is a plain HTML + vanilla JS single-page app served from the project root. No build step, no bundler, no npm install required. Load order matters: `core.js` runs first, then `audio.js`, then `bootstrap.js`.

```
index.html              App shell, all markup
assets/css/styles.css   All styles (single file)
assets/js/core/core.js  Music theory, state, rendering — loads first
assets/js/audio/audio.js  Web Audio engine and SpessaSynth integration
assets/js/ui/bootstrap.js  UI wiring, event handlers, app init — loads last
assets/js/app.js        Legacy compatibility placeholder (empty)
archive/                Older monolithic versions kept for reference
```

### core.js responsibilities
- Note/pitch utilities (`spell`, `pRoot`, `parse`, `lab`, `tn`)
- Chord voicing engine (`cands`, `lead`)
- Piano keyboard SVG (`draw`)
- Guitar fretboard SVG (`guitar`)
- Score notation SVG (`score`)
- Sequencer grid SVG (`seqGrid`)
- Progression state (`P`, `V`, `CS`, `cur`) and mutation helpers (`setProg`, `apply`, `D`)
- Save/load helpers (`gstate`, `gapply`, `loadDoc`)
- Progression wiki data (`WIKI`) and render function (`wiki`)
- Chord generator (`gen`, `rng`, `TL`)

### audio.js responsibilities
- Web Audio context and bus (`AC`, `mkBus`, `applyFx`)
- Master effects chain: convolution reverb, tempo-synced delay, chorus → compressor → 8-band peaking EQ (`bus.eq`) → auto-pan → master volume; level meter
- Spatial positioning (Tone.js `StereoPanner` + `PannerNode`; `applySpatial`, `syncSpatial`)
- Built-in polyphonic synth (`INS`, `wave`, `tone`) with ADSR (hidden in UI when SpessaSynth is selected)
- SpessaSynth integration (`spessaEnsureReady`, `spessaLoadSoundFont`, `spessaLoadSoundFontFromUrl`, `spessaTone`)
- Playback engine (`start`, `stop`, `pump`, `tick`, `strike`)
- ADSR and compressor UI helpers (`envUI`, `envSet`, `adsrDraw`, `cmpUI`)

### bootstrap.js responsibilities
- All DOM event wiring (`onclick`, `onchange`, etc.)
- Master bus toggle — shared `toggleBus()` wired to both the top-bar icon (`#bus-toggle`) and the **Master bus** tab (`#bus-tab`)
- Section toggle buttons (`mod-btn`, `aria-pressed`) drive `applyFx()` via unified click handler
- Spatial/auto-pan sync (`syncSpatial`)
- Wiki play / "Add to progression" coordination (`_wikiChartOrig`, `_wikiSnapDirty`, `_wikiSnap`)
- Generator UI (`runGen`, `go`)
- Chord dictionary sync (`syncCD`, `buildQ`)
- Play mode control (`setPM`, `syncPM`)
- Save/load UI
- Initial app bootstrap (calls `loadDoc`, `wiki`, `setSoundSource`, `envSet`)

## Sound source: SpessaSynth (default)

SpessaSynth is loaded via dynamic `import()` from unpkg:
- lib: `https://unpkg.com/spessasynth_lib@4.4.10/dist/index.js`
- worklet: `https://unpkg.com/spessasynth_lib@4.4.10/dist/spessasynth_processor.min.js`

On first use, the app auto-downloads **GeneralUser GS** (~30 MB) from jsDelivr:
```
https://cdn.jsdelivr.net/npm/generaluser@1.47.1/GeneralUser.sf2
```
Users can also load their own SF2, SF3, or DLS file. The selected instrument is sent as a GM program change via `spessaApplyProgram()`.

The built-in synth is an alternative (no download, uses `INS` waveform tables with a Web Audio oscillator network). ADSR controls only apply to the built-in synth.

## Running locally

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

SpessaSynth's AudioWorklet requires a secure context. `localhost` counts as secure.

## Key global state

| Name | Type | Description |
|------|------|-------------|
| `P` | array | Progression — `{s: "Cmaj7", b: 4, k: false}` per chord |
| `V` | array | Voicings — `{b: midiNote, u: [midiNote, ...]}` per chord |
| `CS` | array | Parsed chords matching `P` |
| `cur` | number | Index of the currently displayed chord |
| `ctx` | AudioContext | Shared Web Audio context (created on first interaction) |
| `bus` | object | Master bus node references |
| `spessaSynth` | object | SpessaSynth WorkletSynthesizer instance |

## Chord symbol notation

The parser (`parse`) accepts: `Cmaj7`, `CΔ7`, `C-7`, `Cø7`, `C7#9`, `C13b9`, `C7alt`, slash chords (`C/E`). Accidentals accept `#`, `b`, `##`, `bb`, `♯`, `♭`. The `disp` function converts between standard and symbolic notations based on the Settings tab choice.

## Instrument index → GM program mapping

The `<select id="in">` uses a 0-based index (option `value`). `GM_PROGRAM_BY_INDEX` in audio.js maps it to the GM program number sent to SpessaSynth. The built-in synth uses the same index to look up the `INS` waveform table entry.

## Notes on code style

- No framework, no TypeScript, no bundler.
- DOM queries use the global `$` alias for `document.querySelector`.
- IDs are short (single or double letters) to keep the HTML compact.
- Mutation always goes through `apply()` or `setProg()` so undo/redo history is maintained.
- The score, sequencer grid, piano, and guitar SVGs are redrawn from scratch on every state change.
