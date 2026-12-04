let ctx, mg;
const AUD = { run: 0, i: 0, t: 0, seg: [], timer: 0, fin: 0, paused: false };
let bus;
const SOURCE = { BUILTIN: "builtin", SPESSA: "spessa" };
// esm.sh rewrites bare specifiers (spessasynth_core) to CDN URLs — required for browser use
const SPESSA_LIB_URL = "https://esm.sh/spessasynth_lib@4.4.10";
const SPESSA_WORKLET_URL =
  "https://cdn.jsdelivr.net/npm/spessasynth_lib@4.4.10/dist/spessasynth_processor.min.js";
const DEFAULT_GM_SOUNDFONT = {
  name: "GeneralUser.sf2",
  url: "https://cdn.jsdelivr.net/npm/generaluser@1.47.1/GeneralUser.sf2",
};
// Built-in synth has 16 waveform presets; map GM program → INS index (0–15)
const GM_TO_INS = {0:0,1:6,2:7,3:8,4:1,5:9,6:10,7:2,11:3,16:4,24:5,25:11,26:12,27:13,28:14,29:15};
const GM_TO_INS_PROGS = Object.keys(GM_TO_INS).map(Number);
function insIndexForProgram(prog) {
  if (GM_TO_INS[prog] !== undefined) return GM_TO_INS[prog];
  return GM_TO_INS[GM_TO_INS_PROGS.reduce((a, b) =>
    Math.abs(b - prog) < Math.abs(a - prog) ? b : a)];
}
let spessaLib = null;
let spessaSynth = null;
let spessaWorkletLoaded = false;
let spessaSoundFontLoaded = false;
let spessaTimers = [];
let spessaLoadedSoundFontName = "";

let Tone = null;
let toneReverb = null;
let spatPan = null, spatGain = null, spatInChain = false;
const spatState = { on: false, spread: 0, apOn: false, apRate: 0.5, apDepth: 0, az: 0, dist: 1 };

function srcMode() {
  return $("#src")?.value || SOURCE.BUILTIN;
}

function setSfStatus(text) {
  const el = $("#sf-status");
  if (el) el.textContent = text;
}

function currentProgram() {
  return +$("#in").value;
}

function clearSpessaTimers() {
  spessaTimers.forEach((id) => clearTimeout(id));
  spessaTimers = [];
}

function spessaAllNotesOff() {
  if (!spessaSynth) return;
  try {
    for (let ch = 0; ch < 8; ch++) {
      if (typeof spessaSynth.allNotesOff === "function") {
        spessaSynth.allNotesOff(ch);
      } else if (typeof spessaSynth.controllerChange === "function") {
        spessaSynth.controllerChange(ch, 123, 0);
      }
    }
  } catch (e) {}
}

async function spessaEnsureReady() {
  if (!spessaLib) {
    spessaLib = await import(SPESSA_LIB_URL);
  }
  AC(); // defer AudioContext creation until after library fetch
  if (!spessaWorkletLoaded) {
    await ctx.audioWorklet.addModule(SPESSA_WORKLET_URL);
    spessaWorkletLoaded = true;
  }
  if (!spessaSynth) {
    const SynthCtor = spessaLib.WorkletSynthesizer;
    spessaSynth = new SynthCtor(ctx);
    spessaSynth.connect(bus.inp);
  }
}

async function spessaLoadSoundFont(file) {
  if (!file) throw Error("Choose an SF2, SF3 or DLS soundfont file.");
  await spessaEnsureReady();
  setSfStatus(`Loading ${file.name}...`);
  const data = await file.arrayBuffer();
  if (
    !spessaSynth.soundBankManager ||
    typeof spessaSynth.soundBankManager.addSoundBank !== "function"
  ) {
    throw Error("SpessaSynth soundfont manager is unavailable.");
  }
  await spessaSynth.soundBankManager.addSoundBank(data, "main");
  await spessaSynth.isReady;
  spessaSoundFontLoaded = true;
  spessaLoadedSoundFontName = file.name;
  spessaApplyProgram();
  setSfStatus(`Loaded soundfont: ${file.name}`);
}

async function spessaLoadSoundFontFromUrl(url, name) {
  await spessaEnsureReady();
  setSfStatus(`Downloading ${name}...`);
  const res = await fetch(url);
  if (!res.ok) {
    throw Error(`Download failed (${res.status}) for ${name}.`);
  }
  const data = await res.arrayBuffer();
  if (
    !spessaSynth.soundBankManager ||
    typeof spessaSynth.soundBankManager.addSoundBank !== "function"
  ) {
    throw Error("SpessaSynth soundfont manager is unavailable.");
  }
  await spessaSynth.soundBankManager.addSoundBank(data, "main");
  await spessaSynth.isReady;
  spessaSoundFontLoaded = true;
  spessaLoadedSoundFontName = name;
  spessaApplyProgram();
  setSfStatus(`Loaded soundfont: ${name}`);
}

function spessaApplyProgram() {
  if (!spessaSynth || !spessaSoundFontLoaded) return;
  if (typeof spessaSynth.programChange === "function") {
    // Apply to all 8 channels used for per-note spread routing
    for (let ch = 0; ch < 8; ch++) {
      try { spessaSynth.programChange(ch, currentProgram()); } catch (e) {}
    }
  }
}

function spessaTone(m, t, d, v) {
  if (!spessaSynth || !spessaSoundFontLoaded) return;
  const now = ctx.currentTime,
    startMs = Math.max(0, (t - now) * 1000),
    durMs = Math.max(20, d * 1000);
  const _nvf = +($("#nv")?.value ?? 1.85);
  const _nvlo = +($("#nvlo")?.value ?? 0.85);
  const _nvhi = +($("#nvhi")?.value ?? 1.15);
  const vel = Math.max(1, Math.min(127, Math.round(v * 127 * _nvf * (_nvlo + Math.random() * (_nvhi - _nvlo)))));
  // Route note to one of 8 channels (avoids drum ch 9) for per-note pan spread
  const ch = spatState.spread > 0 ? m % 8 : 0;
  if (spatState.spread > 0) {
    const panVal = Math.max(0, Math.min(127, Math.round(((m - 60) / 36) * spatState.spread * 63 + 64)));
    try { spessaSynth.controllerChange(ch, 10, panVal); } catch (e) {}
  }
  const onId = setTimeout(() => {
    try { spessaSynth.noteOn(ch, m, vel); } catch (e) {}
  }, startMs);
  const offId = setTimeout(() => {
    try { spessaSynth.noteOff(ch, m); } catch (e) {}
  }, startMs + durMs);
  spessaTimers.push(onId, offId);
}

function spessaCanPlay() {
  return srcMode() === SOURCE.SPESSA && !!spessaSynth && spessaSoundFontLoaded;
}

async function setSoundSource(mode) {
  if (mode !== SOURCE.SPESSA) {
    stop();
    setSfStatus("Built-in preview synth is active.");
    return;
  }
  try {
    await spessaEnsureReady();
    if (spessaSoundFontLoaded) {
      spessaApplyProgram();
      setSfStatus(
        `SpessaSynth active: ${spessaLoadedSoundFontName || "soundfont loaded"}.`,
      );
    } else {
      await spessaLoadSoundFontFromUrl(
        DEFAULT_GM_SOUNDFONT.url,
        DEFAULT_GM_SOUNDFONT.name,
      );
      setSfStatus(`SpessaSynth active: ${DEFAULT_GM_SOUNDFONT.name}.`);
    }
  } catch (e) {
    $("#src").value = SOURCE.BUILTIN;
    setSfStatus(
      `SpessaSynth unavailable (${e?.message || "unknown error"}). Using built-in synth.`,
    );
    throw e;
  }
}
function mkIR(s) {
  const n = (ctx.sampleRate * s) | 0,
    b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++)
      d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2.5;
  }
  return b;
}
function mkBus() {
  const g = () => ctx.createGain(),
    inp = g(),
    dry = g(),
    sum = g(),
    vol = g(),
    rw = g(),
    dw = g(),
    fb = g(),
    cw = g(),
    cp = ctx.createDynamicsCompressor(),
    cv = ctx.createConvolver(),
    dl = ctx.createDelay(2),
    df = ctx.createBiquadFilter();
  inp.connect(dry);
  dry.connect(sum);
  cv.buffer = mkIR(+$("#fz").value);
  inp.connect(cv);
  cv.connect(rw);
  rw.connect(sum);
  df.type = "lowpass";
  df.frequency.value = 3200;
  inp.connect(dl);
  dl.connect(df);
  df.connect(fb);
  fb.connect(dl);
  df.connect(dw);
  dw.connect(sum);
  const ch = [0, 1].map((i) => {
    const d = ctx.createDelay(0.05),
      o = ctx.createOscillator(),
      dp = g();
    d.delayTime.value = 0.016 + i * 0.009;
    o.connect(dp);
    dp.connect(d.delayTime);
    o.start();
    inp.connect(d);
    d.connect(cw);
    return { o, dp };
  });
  cw.connect(sum);
  cp.threshold.value = -14;
  cp.ratio.value = 4;
  spatPan = ctx.createStereoPanner();
  spatPan.pan.value = 0;
  spatGain = ctx.createGain();
  spatGain.gain.value = 1;
  spatGain.connect(spatPan); // spatGain → spatPan; both bypassed by default
  // Native auto-pan: StereoPanner + OscillatorNode LFO; pan=0 = perfect stereo passthrough
  const apPan = ctx.createStereoPanner();
  apPan.pan.value = 0;
  const apLFOGain = ctx.createGain();
  apLFOGain.gain.value = 0; // depth=0 by default → no panning
  const apLFO = ctx.createOscillator();
  apLFO.frequency.value = 0.5;
  apLFO.connect(apLFOGain);
  apLFOGain.connect(apPan.pan);
  apLFO.start();
  const EQ_FREQS = [63, 125, 250, 500, 1000, 2000, 4000, 8000];
  const eq = EQ_FREQS.map((f) => {
    const bf = ctx.createBiquadFilter();
    bf.type = "peaking";
    bf.frequency.value = f;
    bf.Q.value = 1.4;
    bf.gain.value = 0;
    return bf;
  });
  eq.reduce((a, b) => { a.connect(b); return b; });
  sum.connect(cp);
  cp.connect(eq[0]);
  eq[eq.length - 1].connect(apPan);
  apPan.connect(vol);
  vol.connect(ctx.destination);
  const an = ctx.createAnalyser();
  an.fftSize = 4096;
  vol.connect(an);
  bus = { inp, vol, rw, dw, fb, dl, cw, cv, ch, an, cp, eq, sum, spatGain, spatPan, apPan, apLFOGain, apLFO };
  applyFx();
  meter();
}
function meter() {
  const d = new Uint8Array(bus.an.fftSize);
  (function f() {
    bus.an.getByteTimeDomainData(d);
    let p = 0;
    for (const x of d) p = Math.max(p, Math.abs(x - 128));
    $("#mt").style.height = Math.min(100, (p / 128) * 130) + "%";
    requestAnimationFrame(f);
  })();
}
function applyFx() {
  if (!bus) return;
  const t = ctx.currentTime,
    v = (id) => +$("#" + id).value,
    on = (id) => { const e = $("#" + id); return e.tagName === "BUTTON" ? e.getAttribute("aria-pressed") === "true" : e.checked; },
    s = (p, x) => p.setTargetAtTime(x, t, 0.03);
  s(bus.cp.threshold, on("kon") ? v("kth") : 0);
  s(bus.cp.knee, v("kkn"));
  s(bus.cp.ratio, on("kon") ? v("krt") : 1);
  s(bus.cp.attack, v("kat") / 1000);
  s(bus.cp.release, v("krl") / 1000);
  s(bus.vol.gain, v("fv"));
  s(bus.rw.gain, on("re") ? v("fr") : 0);
  s(bus.dw.gain, on("de") ? v("fd") : 0);
  s(bus.fb.gain, Math.min(0.85, v("ff")));
  s(bus.cw.gain, on("ce") ? v("fc") : 0);
  s(bus.dl.delayTime, (60 / +$("#bpm").value) * v("ft"));
  bus.ch.forEach((c, i) => {
    c.o.frequency.value = v("fa") * (1 + i * 0.13);
    s(c.dp.gain, v("fe") / 1000);
  });
  if (bus.eq) {
    const eqActive = on("eq-on");
    bus.eq.forEach((f, i) => s(f.gain, eqActive ? v("eq" + i) : 0));
  }
}
function setReverbSize(s) {
  if (toneReverb) toneReverb.decay = s;
  else if (bus) bus.cv.buffer = mkIR(s);
}
async function loadTone() {
  if (Tone) return;
  try {
    Tone = await import("https://cdn.jsdelivr.net/npm/tone@14.7.58/+esm");
    Tone.setContext(ctx);
    const size = +$("#fz")?.value || 2;
    toneReverb = new Tone.Reverb({ decay: size, wet: 1 });
    await toneReverb.ready;
    bus.inp.disconnect(bus.cv);
    Tone.connect(bus.inp, toneReverb);
    Tone.connect(toneReverb, bus.rw);
  } catch (e) {
    console.warn("Tone.js unavailable:", e);
    Tone = null;
  }
}
function applySpatial() {
  if (!spatPan || !bus) return;
  if (spatState.on && !spatInChain) {
    try { bus.sum.disconnect(bus.cp); } catch (_) {}
    bus.sum.connect(spatGain);
    spatPan.connect(bus.cp);
    spatInChain = true;
  } else if (!spatState.on && spatInChain) {
    try { bus.sum.disconnect(spatGain); } catch (_) {}
    try { spatPan.disconnect(bus.cp); } catch (_) {}
    bus.sum.connect(bus.cp);
    spatInChain = false;
  }
  if (spatState.on) {
    // azimuth → stereo pan; distance → gain rolloff
    const pan = Math.max(-1, Math.min(1, Math.sin(spatState.az * Math.PI / 180)));
    spatPan.pan.setTargetAtTime(pan, ctx.currentTime, 0.02);
    const distGain = Math.min(1, 1 / Math.max(0.5, spatState.dist));
    spatGain.gain.setTargetAtTime(distGain, ctx.currentTime, 0.02);
  }
  // Reset SpessaSynth channel pans when spread is off
  if (!spatState.spread && spessaSynth && spessaSoundFontLoaded) {
    for (let ch = 0; ch < 8; ch++) {
      try { spessaSynth.controllerChange(ch, 10, 64); } catch (e) {}
    }
  }
  if (bus.apLFO) {
    bus.apLFO.frequency.value = spatState.apRate;
    bus.apLFOGain.gain.setTargetAtTime(
      spatState.apOn ? spatState.apDepth : 0,
      ctx.currentTime, 0.02
    );
  }
}
function AC() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();
  if (!bus) mkBus();
  if (!mg) {
    mg = ctx.createGain();
    mg.gain.value = 0.5;
    mg.connect(bus.inp);
  }
}
const INS = [
  {
    p: [
      [1, 1],
      [2, 0.5],
      [3, 0.22],
      [4, 0.1],
      [5, 0.05],
    ],
    w: "sine",
    lp: 7,
    dc: 1,
  },
  {
    p: [
      [1, 1],
      [2, 0.2],
      [3, 0.1],
      [7, 0.05],
    ],
    w: "sine",
    lp: 4,
    dc: 1,
  },
  {
    p: [
      [1, 1],
      [2, 0.6],
    ],
    w: "sawtooth",
    lp: 5,
    dc: 0.3,
    k: 1.1,
  },
  {
    p: [
      [1, 1],
      [4, 0.3],
    ],
    w: "sine",
    lp: 6,
    dc: 1.6,
  },
  {
    p: [
      [1, 1],
      [2, 0.8],
      [3, 0.5],
      [4, 0.3],
      [6, 0.25],
      [8, 0.2],
    ],
    w: "sine",
    lp: 8,
    dc: 1,
    sus: 1,
  },
  {
    p: [
      [1, 1],
      [2, 0.5],
      [3, 0.3],
      [4, 0.15],
    ],
    w: "triangle",
    lp: 4,
    dc: 0.55,
  },
  {
    p: [
      [1, 1],
      [2, 0.7],
      [3, 0.45],
      [4, 0.3],
      [5, 0.2],
      [6, 0.1],
    ],
    w: "sine",
    lp: 10,
    dc: 1,
  },
  {
    p: [
      [1, 1],
      [2, 0.35],
      [3, 0.2],
      [4, 0.12],
    ],
    w: "sine",
    lp: 6,
    dc: 0.9,
  },
  {
    p: [
      [1, 1],
      [2, 0.5],
      [3, 0.25],
      [4, 0.12],
      [5, 0.06],
    ],
    w: "sine",
    lp: 7,
    dc: 0.9,
    det: 9,
  },
  {
    p: [
      [1, 1],
      [2, 0.12],
      [4, 0.4],
      [7, 0.1],
    ],
    w: "sine",
    lp: 6,
    dc: 1.2,
  },
  {
    p: [
      [1, 1],
      [2, 0.8],
      [3, 0.6],
      [4, 0.5],
      [5, 0.4],
      [6, 0.3],
    ],
    w: "sawtooth",
    lp: 7,
    dc: 0.35,
    k: 0.78,
  },
  { p: [[1, 1]], w: "sawtooth", lp: 7, k: 1.15 },
  {
    p: [
      [1, 1],
      [2, 0.45],
      [3, 0.2],
      [4, 0.08],
    ],
    w: "sine",
    lp: 3.2,
    k: 0.85,
  },
  {
    p: [
      [1, 1],
      [2, 0.5],
      [3, 0.35],
      [4, 0.25],
      [5, 0.12],
    ],
    w: "sine",
    lp: 5.5,
    det: 6,
    k: 1.3,
  },
  {
    p: [
      [1, 1],
      [2, 0.6],
      [3, 0.3],
    ],
    w: "triangle",
    lp: 3,
  },
  {
    p: [
      [1, 1],
      [2, 0.7],
      [3, 0.5],
    ],
    w: "sawtooth",
    lp: 4.5,
    det: 5,
    k: 1.5,
  },
];
[
  [0.008, 1.8, 0, 0.35],
  [0.006, 1.4, 0.1, 0.3],
  [0.003, 0.35, 0, 0.08],
  [0.004, 3.2, 0, 0.5],
  [0.01, 0.1, 1, 0.08],
  [0.004, 0.9, 0, 0.2],
  [0.006, 1.6, 0, 0.3],
  [0.008, 1.6, 0, 0.3],
  [0.008, 1.5, 0, 0.3],
  [0.006, 1.8, 0.05, 0.3],
  [0.002, 0.5, 0, 0.06],
  [0.002, 1.1, 0, 0.25],
  [0.004, 1.6, 0.05, 0.3],
  [0.003, 1.3, 0.08, 0.3],
  [0.002, 0.16, 0, 0.05],
  [0.004, 0.9, 0.35, 0.25],
].forEach((e, i) => (INS[i].e = e));
const WV = {};
function wave(ix) {
  if (WV[ix]) return WV[ix];
  const I = INS[ix],
    N = 48,
    re = new Float32Array(N + 1),
    im = new Float32Array(N + 1);
  I.p.forEach(([k, a]) => {
    const g = a * 0.5 * (I.k || 1) * (I.det ? 0.6 : 1);
    if (I.w == "sine") {
      if (k <= N) im[k] += g;
    } else
      for (let j = 1; k * j <= N; j++) {
        const c =
          I.w == "sawtooth"
            ? ((2 / Math.PI) * (j % 2 ? 1 : -1)) / j
            : j % 2
              ? ((8 / (Math.PI * Math.PI)) * (((j - 1) / 2) % 2 ? -1 : 1)) /
                (j * j)
              : 0;
        im[k * j] += g * c;
      }
  });
  return (WV[ix] = ctx.createPeriodicWave(re, im, {
    disableNormalization: true,
  }));
}
function env() {
  const x = (id) => +$("#" + id).value;
  return {
    a: 0.001 + 0.6 * x("ea") ** 2,
    d: 0.05 + 6 * x("ed") ** 2,
    s: x("es"),
    r: 0.02 + 3 * x("ey") ** 2,
  };
}
function adsrDraw() {
  const el = $("#adsr");
  if (!el) return;
  const E = env(),
    x0 = 64,
    x1 = 624,
    yt = 62,
    yb = 196,
    H = yb - yt,
    Y = (a) => yb - Math.sqrt(Math.max(0, Math.min(1, a))) * H,
    s = Math.max(E.s, 1e-4),
    n = 32,
    F = (x) => (x < 1 ? Math.round(x * 1000) + " ms" : x.toFixed(1) + " s");
  let w = [E.a, E.d, 0.8, E.r];
  const T = w.reduce((p, q) => p + q, 0);
  w = w.map((v) => Math.max(64, (v / T) * (x1 - x0)));
  const k = (x1 - x0) / w.reduce((p, q) => p + q, 0);
  w = w.map((v) => v * k);
  const xs = [x0];
  w.forEach((v) => xs.push(xs[xs.length - 1] + v));
  const e0 = Math.exp(-3),
    kk = Math.log(s / 1e-4),
    pts = [
      [xs[0], yb],
      [xs[1], yt],
    ];
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    pts.push([
      xs[1] + u * w[1],
      Y(s + ((1 - s) * (Math.exp(-3 * u) - e0)) / (1 - e0)),
    ]);
  }
  pts.push([xs[3], Y(s)]);
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    pts.push([xs[3] + u * w[3], Y(s * Math.exp(-kk * u))]);
  }
  const P = (p) =>
      p
        .map(
          (q, i) => (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1),
        )
        .join(""),
    C = "#fff",
    M = "#a3a6ad",
    R = "#ff5a4d",
    ys = [yt, Y(s), Y(s)];
  const tx = (x, y, t, sz, c, a, ex) =>
    `<text x="${x}" y="${y}" font-size="${sz}" fill="${c}" text-anchor="${a || "start"}" ${ex || ""}>${t}</text>`;
  let o = `<path d="${P(pts)}L${xs[4].toFixed(1)} ${yb}L${x0} ${yb}Z" fill="#fff" fill-opacity=".07"/>`;
  o += `<line x1="${x0}" x2="${xs[4]}" y1="${yt}" y2="${yt}" stroke="#5d6068" stroke-width="1" stroke-dasharray="2 4"/>`;
  [1, 2, 3].forEach(
    (i) =>
      (o += `<line x1="${xs[i]}" x2="${xs[i]}" y1="${ys[i - 1]}" y2="${yb + 8}" stroke="#5d6068" stroke-width="1"/>`),
  );
  o += `<line x1="${x0}" x2="${xs[4]}" y1="${yb}" y2="${yb}" stroke="${C}" stroke-width="1.5"/><path d="${P(pts)}" fill="none" stroke="${C}" stroke-width="2.5" stroke-linejoin="round"/>`;
  [
    [xs[1], yt],
    [xs[2], Y(s)],
    [xs[3], Y(s)],
  ].forEach(
    (p) =>
      (o += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="${C}"/>`),
  );
  ["Attack", "Decay", "Sustain", "Release"].forEach((l, i) => {
    o +=
      tx(xs[i] + 8, 24, l, 13, C, "start", 'font-weight="600"') +
      tx(
        xs[i] + 8,
        41,
        [F(E.a), F(E.d), Math.round(E.s * 100) + "%", F(E.r)][i],
        12,
        M,
      );
  });
  o +=
    tx(x0 - 10, yt + 4, "Max", 11, M, "end") +
    tx(x0 - 10, yb + 4, "0", 11, M, "end");
  o += `<line x1="${x0}" x2="${x0}" y1="${yb}" y2="${yb + 8}" stroke="${C}" stroke-width="1.5"/><line x1="${xs[3]}" x2="${xs[3]}" y1="${yb}" y2="${yb + 8}" stroke="${R}" stroke-width="2"/>`;
  o +=
    tx(x0, yb + 26, "Key pressed", 12, M, "start") +
    tx(xs[3], yb + 26, "Key released", 12, R, "middle") +
    tx(x1, yb - 8, "Time", 11, M, "end");
  el.innerHTML = o;
}
function cmpUI() {
  const v = (id) => +$("#" + id).value;
  $("#kthv").textContent = v("kth") + " dB";
  $("#kknv").textContent = v("kkn") + " dB";
  $("#krtv").textContent = v("krt") + ":1";
  $("#katv").textContent = v("kat") + " ms";
  $("#krlv").textContent = v("krl") + " ms";
}
function envUI() {
  const E = env(),
    f = (x) => (x < 1 ? Math.round(x * 1000) + " ms" : x.toFixed(1) + " s");
  $("#eav").textContent = f(E.a);
  $("#edv").textContent = f(E.d);
  $("#esv").textContent = Math.round(E.s * 100) + "%";
  $("#eyv").textContent = f(E.r);
  adsrDraw();
}
function envSet() {
  const e = INS[insIndexForProgram(currentProgram())].e,
    inv = (v, a, b) => Math.sqrt(Math.max(0, (v - a) / b));
  $("#ea").value = inv(e[0], 0.001, 0.6);
  $("#ed").value = inv(e[1], 0.05, 6);
  $("#es").value = e[2];
  $("#ey").value = inv(e[3], 0.02, 3);
  envUI();
}
function tone(m, t, d, v) {
  if (spessaCanPlay()) {
    spessaTone(m, t, d, v);
    return;
  }
  const ix = insIndexForProgram(currentProgram()),
    I = INS[ix],
    E = env(),
    f = 440 * 2 ** ((m - 69) / 12),
    g = ctx.createGain(),
    lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = Math.min(9000, f * I.lp);
  g.connect(lp);
  if (spatState.spread > 0) {
    const sp = ctx.createStereoPanner();
    sp.pan.value = Math.max(-0.9, Math.min(0.9, ((m - 60) / 36) * spatState.spread));
    lp.connect(sp);
    sp.connect(mg);
  } else {
    lp.connect(mg);
  }
  const tau = E.d / 3,
    gate = Math.max(d, E.a + 0.01),
    tg = t + gate,
    sl = Math.max(v * E.s, 1e-4),
    lv = sl + (v - sl) * Math.exp(-(gate - E.a) / tau);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + E.a);
  g.gain.setTargetAtTime(sl, t + E.a, tau);
  g.gain.setValueAtTime(Math.max(lv, 1e-4), tg);
  g.gain.exponentialRampToValueAtTime(1e-4, tg + E.r);
  (I.det ? [-I.det, I.det] : [0]).forEach((c) => {
    const o = ctx.createOscillator();
    o.setPeriodicWave(wave(ix));
    o.frequency.value = f;
    o.detune.value = c;
    o.connect(g);
    o.start(t);
    o.stop(tg + E.r + 0.1);
  });
}
function strike(i, t, d, len) {
  const n = [V[i].b, ...V[i].u],
    ap = $("#ap").value,
    fk = $("#fk").value,
    ph = $("#ph").value;
  if (ph) {
    const bt = 60 / +$("#bpm").value,
      bb = Math.round(Math.min(P[i].b, len / bt) * 1000) / 1000;
    phrasePat(i, n.length, bb, ph).forEach((e) =>
      e.n.forEach((j) =>
        tone(
          n[j],
          t + e.t * bt,
          Math.min(Math.max(e.d * bt * 3, 1.5), (bb - e.t) * bt + 0.15),
          0.36 / Math.sqrt(e.n.length),
        ),
      ),
    );
    return;
  }
  if (fk) {
    const bt = 60 / +$("#bpm").value,
      bb = Math.round(Math.min(P[i].b, len / bt) * 1000) / 1000,
      pt = funkPat(i, bb, fk, n.length),
      st = bt / 4,
      up = Math.max(1, n.length - 1);
    pt.ev.forEach((e) => {
      const tt = t + e.k * st + (e.k % 2 ? pt.sw * st : 0);
      e.n.forEach((j) =>
        j == 0
          ? tone(n[0], tt, 0.6, 0.3 * e.acc)
          : tone(n[j], tt, e.g, (0.4 * e.acc) / Math.sqrt(up)),
      );
    });
    return;
  }
  if (!ap) {
    n.forEach((m, k) =>
      tone(
        m,
        t + ($("#rl").checked ? k * 0.015 : 0),
        d,
        0.5 / Math.sqrt(n.length),
      ),
    );
    return;
  }
  const st = 60 / +$("#bpm").value / +$("#ar").value,
    cnt = Math.max(1, Math.round(len / st)),
    pt = arpPat(i, n.length, cnt);
  for (let k = 0; k < cnt; k++) tone(n[pt[k]], t + k * st, d, 0.3);
}
function pump() {
  if (!AUD.run || !AUD.timer) return;
  const now = ctx.currentTime;
  while (AUD.t < now + 0.5) {
    if (AUD.i >= P.length) {
      if ($("#lp").checked && P.length) {
        if (document.getElementById("rephrase")?.getAttribute("aria-checked") === "true") RP = {};
        AUD.i = 0;
      }
      else {
        AUD.fin = AUD.t;
        clearInterval(AUD.timer);
        AUD.timer = 0;
        return;
      }
    }
    const i = AUD.i,
      d = (P[i].b * 60) / +$("#bpm").value;
    strike(i, AUD.t, Math.min(4, d * 1.2), d);
    AUD.seg.push({ i, t0: AUD.t, t1: AUD.t + d });
    AUD.t += d;
    AUD.i++;
  }
}
function start() {
  if (!P.length) return;
  AC();
  if (AUD.run) {
    AUD.i = 0;
    AUD.fin = 0;
    if (!AUD.timer) {
      AUD.t = Math.max(AUD.t, ctx.currentTime + 0.08);
      AUD.timer = setInterval(pump, 40);
    }
    return;
  }
  RP = {};
  score();
  seqGrid();
  AUD.run = 1;
  AUD.i = 0;
  AUD.t = ctx.currentTime + 0.08;
  AUD.seg = [];
  AUD.fin = 0;
  AUD.timer = setInterval(pump, 40);
  pump();
  barUI();
  requestAnimationFrame(tick);
}
function barUI() {
  const p = $("#play");
  if (p) p.setAttribute("aria-pressed", AUD.run ? "true" : "false");
}
function stop() {
  AUD.run = 0;
  AUD.paused = false;
  barUI();
  AUD.seg = [];
  clearSpessaTimers();
  spessaAllNotesOff();
  if (AUD.timer) {
    clearInterval(AUD.timer);
    AUD.timer = 0;
  }
  if (mg) {
    const m = mg;
    m.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    setTimeout(() => m.disconnect(), 400);
    mg = null;
  }
}
function pause() {
  if (!AUD.run) return;
  // Find the chord sounding right now and resume from there
  const now = ctx.currentTime;
  const playing = [...AUD.seg].reverse().find((s) => s.t0 <= now);
  AUD.i = playing ? playing.i : Math.max(0, AUD.i - 1);
  // Silence everything
  if (AUD.timer) { clearInterval(AUD.timer); AUD.timer = 0; }
  clearSpessaTimers();
  spessaAllNotesOff();
  AUD.seg = [];
  AUD.run = 0;
  AUD.paused = true;
  barUI();
}
function resume() {
  if (AUD.run || !AUD.paused) return;
  AUD.paused = false;
  AUD.run = 1;
  AUD.t = ctx.currentTime + 0.08;
  AUD.fin = 0;
  AUD.timer = setInterval(pump, 40);
  pump();
  barUI();
  requestAnimationFrame(tick);
}
function tick() {
  if (!AUD.run) return;
  const now = ctx.currentTime;
  if (!AUD.timer && AUD.fin && now >= AUD.fin) {
    AUD.run = 0;
    barUI();
    return;
  }
  const sg = AUD.seg.find((x) => now >= x.t0 && now < x.t1);
  if (sg && sg.i < P.length) {
    if (sg.i != cur) show(sg.i);
    sqHead(sg.i, now - sg.t0);
  }
  while (AUD.seg.length > 2 && AUD.seg[0].t1 < now - 1) AUD.seg.shift();
  requestAnimationFrame(tick);
}
