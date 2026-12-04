function _syncH1Song() {
  const v = $("#sn")?.value?.trim();
  const el = document.getElementById("h1-song-name");
  if (el) el.textContent = v ? " — " + v : "";
}
document.getElementById("sn")?.addEventListener("input", () => { _syncH1Song(); gsave(); });

function showModal(msg) {
  const overlay = document.getElementById("modal-overlay");
  const title = document.getElementById("modal-title");
  if (!overlay || !title) return;
  title.textContent = msg;
  overlay.hidden = false;
  document.getElementById("modal-ok")?.focus();
}
document.getElementById("modal-ok")?.addEventListener("click", () => {
  document.getElementById("modal-overlay").hidden = true;
});
document.getElementById("modal-overlay")?.addEventListener("click", (e) => {
  if (e.target === e.currentTarget) e.currentTarget.hidden = true;
});

function runGen() {
  const N0 = +$("#gb").value,
    k = $("#gk").value,
    lastK = P.reduce((a, p, i) => (p.k ? i : a), -1),
    N = Math.max(N0, lastK + 1),
    cs = gen(+$("#sd").value || 1, N, +$("#gt").value),
    d = { s: [], b: [], k: [] };
  for (let i = 0; i < N; i++) {
    if (P[i] && P[i].k) {
      d.s.push(P[i].s);
      d.b.push(P[i].b);
      d.k.push(true);
    } else {
      d.s.push(rootName(k, cs[i].n, cs[i].semi) + cs[i].suf);
      d.b.push(4);
      d.k.push(false);
    }
  }
  $("#gtl").textContent = TL[+$("#gt").value];
  setProg(d.s, d.b, d.k);
}
function go() {
  try {
    $("#er").textContent = "";
    previewChord($("#cs").value.trim());
    syncCD();
  } catch (e) {
    $("#er").textContent = e.message;
  }
}
KEYS.forEach((k) => ["#wk", "#gk"].forEach((s) => $(s).add(new Option(k, k))));
const RA = [
    ["C", "C"],
    ["D", "D"],
    ["E", "E"],
    ["F", "F"],
    ["G", "G"],
    ["A", "A"],
    ["B", "B"],
  ],
  RB = [
    ["C♯", "C#"],
    ["D♭", "Db"],
    ["D♯", "D#"],
    ["E♭", "Eb"],
    ["F♯", "F#"],
    ["G♭", "Gb"],
    ["G♯", "G#"],
    ["A♭", "Ab"],
    ["A♯", "A#"],
    ["B♭", "Bb"],
  ],
  QG = [
    ["Triads", ["", "m", "dim", "aug", "sus2", "sus4"]],
    ["Sixths", ["6", "m6"]],
    ["Sevenths", ["maj7", "7", "m7", "m7b5", "dim7"]],
    ["Extended", ["maj9", "9", "m9", "13", "m11"]],
    [
      "Altered and other",
      ["7b9", "7#9", "7#11", "7alt", "7sus4", "add9", "maj7#11"],
    ],
  ],
  qk = (c) => c.T.map((t) => t.d + ":" + t.x).join(","),
  QK = {};
let CR = "C",
  CQ = "maj7";
QG.forEach((g) => g[1].forEach((q) => (QK[q] = qk(parse("C" + q)))));
const rb = (a) =>
  a
    .map(
      ([l, v]) =>
        `<button class="gb" data-r="${v}" aria-pressed="false">${l}</button>`,
    )
    .join("");
$("#rn").innerHTML =
  `<div class="rr">${rb(RA)}</div><div class="rr">${rb(RB)}</div>`;
function buildQ() {
  $("#qg").innerHTML = QG.map(
    (g) =>
      `<div class="m" style="margin:10px 0 4px">${g[0]}</div><div class="qs">${g[1]
        .map((q) => {
          const nm =
            CN[
              parse("C" + q)
                .T.map(lab)
                .join(" ")
            ] || "";
          return `<button data-q="${q}" aria-pressed="false" title="${nm}">${q === "" ? "major" : disp("C" + q).slice(1)}</button>`;
        })
        .join("")}</div>`,
  ).join("");
  syncCD();
}
function syncCD() {
  try {
    const v = $("#cs").value.trim().replace(/♯/g, "#").replace(/♭/g, "b"),
      r = pRoot(v);
    if (!r) return;
    const rs = v.slice(0, r.len),
      k = qk(parse(v)),
      hit = Object.keys(QK).find((q) => QK[q] == k);
    if (document.querySelector('[data-r="' + rs + '"]')) CR = rs;
    if (hit !== undefined) CQ = hit;
    document
      .querySelectorAll("[data-r]")
      .forEach((b) => b.setAttribute("aria-pressed", b.dataset.r == rs));
    document
      .querySelectorAll("[data-q]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", hit !== undefined && b.dataset.q == hit),
      );
  } catch (e) {}
}
$("#rn").onclick = (e) => {
  const b = e.target.closest("[data-r]");
  if (b) {
    CR = b.dataset.r;
    $("#cs").value = CR + CQ;
    $("#ch").click();
  }
};
$("#qg").onclick = (e) => {
  const b = e.target.closest("[data-q]");
  if (b) {
    CQ = b.dataset.q;
    $("#cs").value = CR + CQ;
    $("#ch").click();
  }
};
buildQ();
$("#cs").onkeydown = (e) => {
  if (e.key == "Enter") $("#ch").click();
};
let _dragSrc = -1, _dropIdx = -1;
function _clearDropIndicators() {
  document.querySelectorAll("#chartb .bc-drop-before, #chartb .bc-drop-after")
    .forEach((el) => el.classList.remove("bc-drop-before", "bc-drop-after"));
}
$("#chartb").addEventListener("dragstart", (e) => {
  const b = e.target.closest("[data-i]");
  if (!b) return;
  _dragSrc = +b.dataset.i;
  e.dataTransfer.effectAllowed = "move";
});
$("#chartb").addEventListener("dragover", (e) => {
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
  const b = e.target.closest("[data-i]");
  _clearDropIndicators();
  if (!b) return;
  const idx = +b.dataset.i;
  const rect = b.getBoundingClientRect();
  const isLeft = e.clientX < rect.left + rect.width / 2;
  _dropIdx = isLeft ? idx : idx + 1;
  const noOp = _dropIdx === _dragSrc || _dropIdx === _dragSrc + 1;
  if (!noOp) b.classList.add(isLeft ? "bc-drop-before" : "bc-drop-after");
});
$("#chartb").addEventListener("dragleave", (e) => {
  if (!$("#chartb").contains(e.relatedTarget)) {
    _clearDropIndicators();
    _dropIdx = -1;
  }
});
$("#chartb").addEventListener("drop", (e) => {
  e.preventDefault();
  _clearDropIndicators();
  const insertAt = _dropIdx;
  _dropIdx = -1;
  if (insertAt < 0 || insertAt === _dragSrc || insertAt === _dragSrc + 1) return;
  const d = D();
  ["s", "b", "k"].forEach((x) => {
    const item = d[x].splice(_dragSrc, 1)[0];
    const adj = _dragSrc < insertAt ? insertAt - 1 : insertAt;
    d[x].splice(adj, 0, item);
  });
  const finalIdx = _dragSrc < insertAt ? insertAt - 1 : insertAt;
  apply(d, finalIdx);
});
// Flags used to coordinate wiki play with "Add to progression"
let _wikiChartOrig = null; // the real chart fn, set while wiki is playing
let _wikiSnapDirty = false; // true when data-wa was clicked during wiki play
let _wikiSnap = null; // snapshot of real progression while wiki is playing

$("#wl").onclick = (e) => {
  const wa = e.target.dataset.wa;
  if (wa != null) {
    const w = WIKI[wa],
      k = $("#wk").value;
    // Always build on top of the real (pre-play) progression, not the
    // temporary wiki chords that may currently occupy P during playback.
    const base = _wikiSnap
      ? { s: _wikiSnap.P.map(p => p.s), b: _wikiSnap.P.map(p => p.b), k: _wikiSnap.P.map(p => p.k) }
      : D();
    const d = { s: [...base.s], b: [...base.b], k: [...base.k] };
    const insertAt = base.s.length; // cursor: first newly added chord
    w.s.forEach((x) => {
      d.s.push(degRoot(k, x[0]) + x[1]);
      d.b.push(x[2]);
      d.k.push(false);
    });
    if (d.s.length > 128) {
      $("#ed-err").textContent = "A progression can hold up to 128 chords.";
      return;
    }
    $("#ed-err").textContent = "";
    if (_wikiChartOrig) {
      chart = _wikiChartOrig;
      _wikiChartOrig = null;
      _wikiSnapDirty = true;
    }
    _wikiSnap = null;
    apply(d, insertAt);
    return;
  }
  const i = e.target.dataset.w;
  if (i == null) return;
  const w = WIKI[i],
    k = $("#wk").value;
  // Preview-only: play without touching the user's stored progression or chart
  const snap = { P: P.map((p) => ({ ...p })), V: JSON.parse(JSON.stringify(V)), CS: [...CS], cur };
  _wikiSnap = snap; // expose so "Add" handler can build on the real progression
  const userChartHtml = $("#chartb").innerHTML;
  // Freeze the play-bar chart so wiki chords don't overwrite it during playback
  const _chart = chart;
  _wikiChartOrig = _chart;
  _wikiSnapDirty = false;
  chart = () => { $("#chartb").innerHTML = userChartHtml; };
  const wSyms = w.s.map((x) => degRoot(k, x[0]) + x[1]);
  CS = wSyms.map(parse);
  P = wSyms.map((s, j) => ({ s, b: w.s[j][2], k: false }));
  V = lead(CS, $("#vt").value);
  cur = 0;
  const playBtn = e.target.closest("[data-w]");
  if (playBtn) {
    playBtn.classList.add("wi-playing");
    const det = playBtn.closest("details.wi");
    if (det) det.open = true;
  }
  start();
  const restore = () => {
    if (AUD.run) { requestAnimationFrame(restore); return; }
    if (playBtn) { playBtn.classList.remove("wi-playing"); playBtn.blur(); }
    chart = _chart;
    _wikiChartOrig = null;
    _wikiSnap = null;
    if (!_wikiSnapDirty) {
      P = snap.P; V = snap.V; CS = snap.CS; cur = snap.cur;
      show(cur);
    } else {
      _wikiSnapDirty = false;
      show(cur); // show the progression with newly added chords
    }
  };
  requestAnimationFrame(restore);
};
$("#play").onclick = () => {
  if (AUD.run) pause();
  else if (AUD.paused) resume();
  else start();
};
$("#stop").onclick = stop;
document.addEventListener("keydown", (e) => {
  if (e.code !== "Space") return;
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable) return;
  e.preventDefault();
  if (AUD.run) pause();
  else if (AUD.paused) resume();
  else start();
});
$("#nt").onchange = () => {
  show(cur);
  buildQ();
  gsave();
};
$("#lb").onchange = () => { show(cur); gsave(); };
$("#vt").onchange = () =>
  setProg(
    P.map((p) => p.s),
    P.map((p) => p.b),
    P.map((p) => p.k),
    { noHist: 1, cur },
  );
["gk", "gb", "gt", "sd"].forEach((i) => ($("#" + i).onchange = gsave));
$("#gn").onclick = runGen;
$("#ns").onclick = () => {
  $("#sd").value = Math.floor(Math.random() * 99999) + 1;
  runGen();
};
document.querySelectorAll(".tab").forEach(
  (b) =>
    (b.onclick = () => {
      if (!b.dataset.p) return;
      document
        .querySelectorAll(".tab")
        .forEach((t) => t.setAttribute("aria-selected", t == b));
      ["p1", "p2", "p3", "p4", "p5", "p6"].forEach(
        (p) => ($("#" + p).hidden = p != b.dataset.p),
      );
      document.body.dataset.tab = b.dataset.p;
      if (b.dataset.p == "p1" && !PV && P.length) {
        dict(CS[cur], V[cur], P[cur].s);
        $("#ddl").textContent =
          "Showing the current chord of your progression.";
      }
      if (b.dataset.p == "p3") genAnalysis();
      if (b.dataset.p == "p5") renderSaves();
    }),
);
$("#sd").value = Math.floor(Math.random() * 99999) + 1;
$("#gtl").textContent = TL[1];
[
  "fv",
  "fr",
  "fz",
  "fd",
  "ft",
  "ff",
  "fc",
  "fa",
  "fe",
  "re",
  "de",
  "ce",
  "kth",
  "kkn",
  "krt",
  "kat",
  "krl",
  "kon",
  "bpm",
  "eq-on",
  "eq0","eq1","eq2","eq3","eq4","eq5","eq6","eq7",
].forEach((i) => {
  const el = $("#" + i);
  const isBtn = el.tagName === "BUTTON";
  el.addEventListener(i === "fz" ? "change" : isBtn ? "click" : "input", () => {
    if (isBtn) el.setAttribute("aria-pressed", String(el.getAttribute("aria-pressed") !== "true"));
    if (i === "fz") setReverbSize(+$("#fz").value);
    applyFx();
    cmpUI();
    gsave();
  });
});
cmpUI();
function syncSpatial() {
  const on = $("#sp-on").getAttribute("aria-pressed") === "true";
  spatState.on = on;
  spatState.az = on ? +$("#sp-az").value : 0;
  spatState.dist = on ? +$("#sp-dist").value : 1;
  spatState.spread = on ? +$("#sp-spd").value : 0;
  spatState.apOn = $("#sp-ap").getAttribute("aria-pressed") === "true";
  spatState.apRate = +$("#sp-arate").value;
  spatState.apDepth = +$("#sp-adep").value;
  if (on && !Tone) {
    AC();
    loadTone().then(applySpatial).catch(console.error);
  } else if (ctx) {
    applySpatial();
  }
  gsave();
}
["sp-az", "sp-dist", "sp-spd", "sp-arate", "sp-adep"].forEach((id) =>
  document.getElementById(id).addEventListener("input", syncSpatial)
);
["sp-on", "sp-ap"].forEach((id) => {
  const el = document.getElementById(id);
  el.addEventListener("click", () => {
    el.setAttribute("aria-pressed", String(el.getAttribute("aria-pressed") !== "true"));
    syncSpatial();
  });
});
function copyProg() {
  const t = "[Chord Progression: " + P.map((p) => disp(p.s)).join(" - ") + "]",
    btn = $("#pb-copy"),
    done = () => {
      if (btn) {
        btn.textContent = "Copied!";
        setTimeout(() => (btn.textContent = "Copy Progression"), 1500);
      }
    },
    fb = () => {
      const a = document.createElement("textarea");
      a.value = t;
      document.body.appendChild(a);
      a.select();
      try {
        document.execCommand("copy");
      } catch (e) {}
      a.remove();
      done();
    };
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(t).then(done, fb);
  else fb();
}
$("#sv").onclick = () => {
  const nm = $("#sn").value.trim();
  if (!nm) {
    note("Enter a name first.");
    return;
  }
  const a = saves().filter((x) => x.name != nm);
  a.unshift({ name: nm, t: Date.now(), state: gstate() });
  try {
    localStorage.setItem(SV, JSON.stringify(a.slice(0, 50)));
    note(`Saved “${nm}”.`);
  } catch (x) {
    note("This browser would not store the save.");
  }
  renderSaves();
};
$("#sl").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const a = saves();
  if (b.dataset.sl != null) {
    try {
      gapply(a[+b.dataset.sl].state);
      _applyUiState();
      note(`Loaded “${a[+b.dataset.sl].name}”.`);
    } catch (x) {
      note(x.message);
    }
  } else if (b.dataset.sd != null) {
    a.splice(+b.dataset.sd, 1);
    try {
      localStorage.setItem(SV, JSON.stringify(a));
    } catch (x) {}
    renderSaves();
    note("Deleted.");
  }
};
$("#ex").onclick = async () => {
  const txt = JSON.stringify(gstate(), null, 2),
    fn =
      "jazz-generator-" + $("#gk").value + "-seed" + $("#sd").value + ".json";
  let d = null;
  try {
    d = window.claude && (await window.claude.use("downloads"));
  } catch (e) {}
  if (d) {
    try {
      await d.save({ filename: fn, data: txt });
      note("Saved " + fn);
    } catch (e) {
      if (e && e.code != "declined")
        note("Could not save the file (" + (e.code || "error") + ").");
    }
  } else {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "application/json" }));
    a.download = fn;
    document.body.appendChild(a);
    a.click();
    a.remove();
    note("Download started.");
  }
};
$("#imb").onclick = () => $("#im").click();
$("#im").onchange = (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      gapply(JSON.parse(r.result));
      _applyUiState();
      note("Loaded " + f.name + ".");
    } catch (x) {
      note("Could not load this file: " + x.message);
    }
  };
  r.readAsText(f);
  e.target.value = "";
};

["ea", "ed", "es", "ey"].forEach((i) =>
  $("#" + i).addEventListener("input", () => { envUI(); gsave(); }),
);
$("#er0").onclick = envSet;

(function buildInstrumentSelect() {
  const FAMILIES = [
    "Piano", "Chromatic Perc", "Organ", "Guitar", "Bass", "Strings",
    "Ensemble", "Brass", "Reed", "Pipe", "Synth Lead", "Synth Pad",
    "Synth Effects", "Ethnic", "Percussive", "Sound Effects",
  ];
  const NAMES = [
    "Acoustic Grand Piano","Bright Acoustic Piano","Electric Grand Piano","Honky-tonk Piano",
    "Electric Piano 1","Electric Piano 2","Harpsichord","Clavinet",
    "Celesta","Glockenspiel","Music Box","Vibraphone","Marimba","Xylophone","Tubular Bells","Dulcimer",
    "Drawbar Organ","Percussive Organ","Rock Organ","Church Organ","Reed Organ","Accordion","Harmonica","Tango Accordion",
    "Nylon Guitar","Steel Guitar","Jazz Guitar","Clean Electric Guitar","Muted Guitar","Overdriven Guitar","Distortion Guitar","Guitar Harmonics",
    "Acoustic Bass","Finger Bass","Pick Bass","Fretless Bass","Slap Bass 1","Slap Bass 2","Synth Bass 1","Synth Bass 2",
    "Violin","Viola","Cello","Contrabass","Tremolo Strings","Pizzicato Strings","Orchestral Harp","Timpani",
    "String Ensemble 1","String Ensemble 2","Synth Strings 1","Synth Strings 2","Choir Aahs","Voice Oohs","Synth Voice","Orchestra Hit",
    "Trumpet","Trombone","Tuba","Muted Trumpet","French Horn","Brass Section","Synth Brass 1","Synth Brass 2",
    "Soprano Sax","Alto Sax","Tenor Sax","Baritone Sax","Oboe","English Horn","Bassoon","Clarinet",
    "Piccolo","Flute","Recorder","Pan Flute","Blown Bottle","Shakuhachi","Whistle","Ocarina",
    "Lead: Square","Lead: Sawtooth","Lead: Calliope","Lead: Chiff","Lead: Charang","Lead: Voice","Lead: Fifths","Lead: Bass+Lead",
    "Pad: New Age","Pad: Warm","Pad: Polysynth","Pad: Choir","Pad: Bowed","Pad: Metallic","Pad: Halo","Pad: Sweep",
    "FX: Rain","FX: Soundtrack","FX: Crystal","FX: Atmosphere","FX: Brightness","FX: Goblins","FX: Echoes","FX: Sci-fi",
    "Sitar","Banjo","Shamisen","Koto","Kalimba","Bagpipe","Fiddle","Shanai",
    "Tinkle Bell","Agogo","Steel Drums","Woodblock","Taiko Drum","Melodic Tom","Synth Drum","Reverse Cymbal",
    "Guitar Fret Noise","Breath Noise","Seashore","Bird Tweet","Telephone Ring","Helicopter","Applause","Gunshot",
  ];
  const sel = $("#in");
  FAMILIES.forEach((fam, fi) => {
    const og = document.createElement("optgroup");
    og.label = fam;
    for (let i = 0; i < 8; i++) {
      const p = fi * 8 + i;
      const opt = new Option(`${NAMES[p]} (${p})`, p);
      og.appendChild(opt);
    }
    sel.appendChild(og);
  });
  sel.value = 0;
})();

envSet();
function syncSourceUi() {
  const sp = $("#src").value == "spessa";
  ["ea", "ed", "es", "ey", "er0"].forEach((id) => ($("#" + id).disabled = sp));
  const wrap = $("#adsr-wrap");
  if (wrap) wrap.classList.toggle("adsr-disabled", sp);
}
syncSourceUi();
setSoundSource($("#src").value).catch((e) => {
  syncSourceUi();
  console.error("SpessaSynth init failed:", e);
});
let PMODE = "chords";
const PMD = {
  chords: "Every note of the chord sounds together.",
  arp: "The notes of the chord sound one after another. The Score and the Sequencer grid show them.",
  phrase:
    "Free-rhythm phrases of one, two or three notes at a time, picked at random from the chord. Density sets how often two or three notes sound together. A new phrase each time you press Play. The Score and the Sequencer grid show the phrase.",
  funk: "Short, syncopated chord hits with random rhythm, swing and accents, so each Play is a new groove. The Score and the Sequencer grid show the rhythm. Swing is not written, and soft hits are lighter in the grid.",
};
function syncPM() {
  $("#ph").value = PMODE == "phrase" ? $("#pdn").value : "";
  $("#ap").value = PMODE == "arp" ? $("#ap2").value : "";
  $("#fk").value = PMODE == "funk" ? $("#fk2").value : "";
  RP = {};
  score();
  seqGrid();
  gsave();
}
function setPM(m) {
  PMODE = m;
  document
    .querySelectorAll("[data-pm]")
    .forEach((b) => b.setAttribute("aria-checked", b.dataset.pm == m));
  ["chords", "arp", "phrase", "funk"].forEach(
    (k) => ($("#pm-" + k).hidden = k != m),
  );
  $("#pmd").textContent = PMD[m];
  document.querySelector(".seg").title = PMD[m];
  syncPM();
}
document
  .querySelectorAll("[data-pm]")
  .forEach((b) => (b.onclick = () => setPM(b.dataset.pm)));
$("#rl").onchange = gsave;
$("#ap2").onchange = syncPM;
$("#pdn").onchange = syncPM;
$("#fk2").onchange = syncPM;
$("#rephrase").onclick = () => {
  const btn = $("#rephrase");
  const on = btn.getAttribute("aria-checked") !== "true";
  btn.setAttribute("aria-checked", String(on));
  gsave();
};
setPM("chords");
$("#ch").onclick = () => {
  try {
    const sym = $("#cs").value.trim();
    previewChord(sym);
    if (typeof syncCD === "function") syncCD();
    const c = parse(sym),
      v = lead([c], $("#vt").value)[0],
      n = [v.b, ...v.u];
    $("#er").textContent = "";
    AC();
    const t = ctx.currentTime + 0.02;
    n.forEach((m) => tone(m, t, 1.8, 0.5 / Math.sqrt(n.length)));
  } catch (e) {
    $("#er").textContent = e.message;
  }
};
$("#cr").onclick = () => {
  try {
    const sym = $("#cs").value.trim();
    parse(sym);
    $("#er").textContent = "";
    const d = D();
    d.s[cur] = sym;
    apply(d, cur);
  } catch (e) {
    $("#er").textContent = e.message;
  }
};
$("#ca").onclick = () => {
  try {
    const sym = $("#cs").value.trim();
    parse(sym);
    $("#er").textContent = "";
    const d = D();
    if (d.s.length >= 128)
      throw Error("A progression can hold up to 128 chords.");
    d.s.push(sym);
    d.b.push(4);
    d.k.push(false);
    apply(d, d.s.length - 1);
  } catch (e) {
    $("#er").textContent = e.message;
  }
};
$("#pvb").onclick = () => {
  if (P.length) show(cur);
};

$("#lpb").onclick = () => {
  const l = $("#lp");
  l.checked = !l.checked;
  $("#lpb").setAttribute("aria-pressed", l.checked);
  gsave();
};
$("#gan").onclick = (e) => {
  const b = e.target.closest("[data-goto]");
  if (!b) return;
  document.querySelector('[data-p="p2"]').click();
  const el = document.getElementById("wi-" + b.dataset.goto);
  if (el) {
    el.open = true;
    const d = el.querySelector("details");
    if (d) d.open = true;
    el.scrollIntoView({ block: "start" });
  }
};
$("#chartb").addEventListener("click", (e) => {
  const dx = e.target.closest("[data-del]");
  if (dx) {
    e.stopPropagation();
    const idx = +dx.dataset.del;
    if (P.length < 2) return;
    const d = D();
    ["s", "b", "k"].forEach((x) => d[x].splice(idx, 1));
    apply(d, Math.min(idx, d.s.length - 1));
    return;
  }
  const bx = e.target.closest("[data-beats]");
  if (bx) {
    e.stopPropagation();
    const idx = +bx.dataset.beats;
    const d = D();
    d.b[idx] = (d.b[idx] % 4) + 1;
    apply(d, cur);
    return;
  }
  const lk = e.target.closest("[data-lock]");
  if (lk) {
    e.stopPropagation();
    toggleKeep(+lk.dataset.lock);
    return;
  }
  const b = e.target.closest("[data-i]");
  if (!b) return;
  const i = +b.dataset.i;
  show(i);
  AC();
  strike(i, ctx.currentTime + 0.02, 1.8, 120 / +$("#bpm").value);
});
document.addEventListener("keydown", (e) => {
  const mod = e.metaKey || e.ctrlKey;
  if (mod) {
    if (e.key === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
    if ((e.key === "z" && e.shiftKey) || e.key === "y") { e.preventDefault(); redo(); }
    return;
  }
  if ((e.key === "Delete" || e.key === "Backspace") && !mod) {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (P.length < 2) return;
    e.preventDefault();
    const d = D();
    ["s", "b", "k"].forEach((x) => d[x].splice(cur, 1));
    apply(d, Math.min(cur, d.s.length - 1));
  }
});
if (window.ResizeObserver)
  new ResizeObserver(() =>
    document.documentElement.style.setProperty(
      "--pbh",
      $("#pb").offsetHeight + "px",
    ),
  ).observe($("#pb"));
const tp = (n) => {
  const d = D();
  d.s = d.s.map((x) => trs(x, n));
  apply(d, cur);
};
$("#wk").onchange = wiki;
["ap", "ar", "fk"].forEach((i) =>
  $("#" + i).addEventListener("change", () => {
    RP = {};
    score();
    seqGrid();
    gsave();
  }),
);
$("#in").onchange = () => {
  envSet();
  if ($("#src").value == "spessa") spessaApplyProgram();
  if (P.length) {
    AC();
    strike(cur, ctx.currentTime + 0.02, 1.8, 120 / +$("#bpm").value);
  }
  gsave();
};
$("#src").onchange = async () => {
  syncSourceUi();
  try {
    await setSoundSource($("#src").value);
  } catch (e) {
    note("Could not switch sound source: " + (e?.message || "unknown error"));
  }
  gsave();
};
$("#sf-load").onclick = () => $("#sf-file").click();
$("#sf-file").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    $("#src").value = "spessa";
    syncSourceUi();
    await spessaLoadSoundFont(f);
    await setSoundSource("spessa");
    if (P.length) {
      AC();
      strike(cur, ctx.currentTime + 0.02, 1.8, 120 / +$("#bpm").value);
    }
  } catch (x) {
    note("Could not load soundfont: " + x.message);
  } finally {
    e.target.value = "";
  }
};
$("#pb-copy").onclick = copyProg;
$("#pb-clear").onclick = () => { $("#clear-popover").hidden = false; };
$("#clear-cancel").onclick = () => { $("#clear-popover").hidden = true; };
$("#clear-confirm").onclick = () => {
  $("#clear-popover").hidden = true;
  setProg([], [], []);
};
$("#clear-popover").addEventListener("click", (e) => {
  if (e.target === $("#clear-popover")) $("#clear-popover").hidden = true;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#clear-popover").hidden) {
    e.preventDefault();
    $("#clear-popover").hidden = true;
  }
});
function toggleBus() {
  const collapsed = document.body.classList.toggle("bus-collapsed");
  $("#bus-toggle").title = collapsed ? "Show master bus" : "Hide master bus";
  const busTab = document.getElementById("bus-tab");
  if (busTab) busTab.setAttribute("aria-pressed", String(!collapsed));
}
$("#bus-toggle").onclick = toggleBus;
document.getElementById("bus-tab").onclick = toggleBus;

// Oscilloscope overlay
{
  const oscCanvas = document.createElement("canvas");
  oscCanvas.id = "osc-canvas";
  document.body.appendChild(oscCanvas);
  let oscRaf = null;
  let oscActive = false;

  function _oscResize() {
    const dpr = window.devicePixelRatio || 1;
    oscCanvas.width = window.innerWidth * dpr;
    oscCanvas.height = window.innerHeight * dpr;
    oscCanvas.style.width = window.innerWidth + "px";
    oscCanvas.style.height = window.innerHeight + "px";
  }
  window.addEventListener("resize", () => { if (oscActive) _oscResize(); });

  function _oscDraw() {
    if (!oscActive) return;
    oscRaf = requestAnimationFrame(_oscDraw);
    const dpr = window.devicePixelRatio || 1;
    const c = oscCanvas.getContext("2d");
    const W = oscCanvas.width, H = oscCanvas.height;

    const dark = document.documentElement.dataset.theme === "dark" ||
      (!document.documentElement.dataset.theme && window.matchMedia("(prefers-color-scheme: dark)").matches);

    // Fade trail
    c.fillStyle = dark ? "rgba(0, 2, 15, 0.35)" : "rgba(255, 255, 255, 0.4)";
    c.fillRect(0, 0, W, H);

    // Waveform — tap bus.an if available
    const an = typeof bus !== "undefined" && bus?.an;
    if (!an) return;
    const bufLen = an.frequencyBinCount;
    const data = new Uint8Array(bufLen);
    an.getByteTimeDomainData(data);

    c.shadowColor = dark ? "#60a5fa" : "#1d4ed8";
    c.shadowBlur = 18 * dpr;
    c.strokeStyle = dark ? "#93c5fd" : "#1d4ed8";
    c.lineWidth = 2.5 * dpr;
    c.beginPath();
    const slW = W / bufLen;
    for (let i = 0; i < bufLen; i++) {
      const v = data[i] / 128.0;
      const x = i * slW;
      const y = (v * H) / 2;
      i === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.stroke();
    c.shadowBlur = 0;
  }

  function _toggleOsc() {
    oscActive = !oscActive;
    if (oscActive) {
      _oscResize();
      oscCanvas.classList.add("osc-active");
      document.body.classList.add("osc-bg");
      $("#osc-toggle").classList.add("osc-on");
      $("#osc-toggle").title = "Hide oscilloscope";
      _oscDraw();
    } else {
      cancelAnimationFrame(oscRaf);
      oscCanvas.classList.remove("osc-active");
      document.body.classList.remove("osc-bg");
      $("#osc-toggle").classList.remove("osc-on");
      $("#osc-toggle").title = "Show oscilloscope";
    }
  }
  $("#osc-toggle").onclick = _toggleOsc;
}

// Theme toggle
function _applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const btn = $("#theme-toggle");
  btn.querySelector("span").textContent = theme === "dark" ? "light_mode" : "dark_mode";
  btn.title = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  try { localStorage.setItem("jhe-theme", theme); } catch (e) {}
}
{
  let saved;
  try { saved = localStorage.getItem("jhe-theme"); } catch (e) {}
  const sysDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  _applyTheme(saved || (sysDark ? "dark" : "light"));
}
$("#theme-toggle").onclick = () =>
  _applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");

// Fullscreen toggle
function _syncFs() {
  const full = !!document.fullscreenElement;
  const btn = $("#fs-toggle");
  btn.querySelector("span").textContent = full ? "fullscreen_exit" : "fullscreen";
  btn.title = full ? "Exit fullscreen" : "Enter fullscreen";
}
$("#fs-toggle").onclick = async () => {
  if (!document.fullscreenElement) {
    await document.documentElement.requestFullscreen().catch(() => {});
  } else {
    await document.exitFullscreen().catch(() => {});
  }
};
document.addEventListener("fullscreenchange", _syncFs);
_syncFs();
function _applyUiState() {
  applyFx();
  syncSourceUi();
  setSoundSource($("#src").value).catch(() => {}); // apply saved source to audio engine
  spessaApplyProgram();
  envUI();
  nvUpdate();
  _syncH1Song();
}

wiki();
loadDoc();
_applyUiState();
if (window._sharePending) {
  try { gapply(window._sharePending); _applyUiState(); } catch (e) {}
  delete window._sharePending;
}

function nvUpdate() {
  const fac = +$("#nv").value;
  const lo = +$("#nvlo").value;
  const hi = +$("#nvhi").value;
  $("#nvv").textContent = fac.toFixed(2) + "×";
  const loSign = lo < 1 ? "−" + Math.round((1 - lo) * 100) + "%" : "+" + Math.round((lo - 1) * 100) + "%";
  const hiSign = hi >= 1 ? "+" + Math.round((hi - 1) * 100) + "%" : "−" + Math.round((1 - hi) * 100) + "%";
  $("#nvrv").textContent = loSign + " / " + hiSign;
  const min = 0.5, max = 1.5, range = max - min;
  const lp = ((lo - min) / range) * 100;
  const hp = ((hi - min) / range) * 100;
  $("#nvr-fill").style.left = lp + "%";
  $("#nvr-fill").style.width = Math.max(0, hp - lp) + "%";
  gsave();
}
$("#nv").addEventListener("input", nvUpdate);
$("#nvlo").addEventListener("input", () => {
  if (+$("#nvlo").value > +$("#nvhi").value) $("#nvhi").value = $("#nvlo").value;
  nvUpdate();
});
$("#nvhi").addEventListener("input", () => {
  if (+$("#nvhi").value < +$("#nvlo").value) $("#nvlo").value = $("#nvhi").value;
  nvUpdate();
});
nvUpdate();

const _ct = $("#chord-toast");
let _ctLastChange = 0;
new MutationObserver(() => {
  _ctLastChange = Date.now();
  _ct.classList.add("ct-visible");
}).observe($("#cn"), { childList: true, subtree: true, characterData: true });
setInterval(() => {
  if (!AUD.run && Date.now() - _ctLastChange > 2000) {
    _ct.classList.remove("ct-visible");
  }
}, 300);

async function downloadScorePDF() {
  const svgEl = $("#sc");
  if (!svgEl || !P.length) return;

  const btn = $("#score-pdf");
  if (btn) { btn.disabled = true; btn.textContent = "…"; }
  const btn2 = $("#score-pdf-2");
  if (btn2) { btn2.disabled = true; btn2.textContent = "…"; }

  try {
    // Parse viewBox to get SVG intrinsic dimensions
    const vb = (svgEl.getAttribute("viewBox") || "0 0 800 246").split(" ").map(Number);
    const svgW = vb[2], svgH = vb[3];

    // Clone SVG and resolve CSS variables to light-mode values for printing
    const clone = svgEl.cloneNode(true);
    // Remove the current-chord highlight rectangle (not needed in print)
    clone.querySelectorAll('rect[opacity=".6"]').forEach((el) => el.remove());
    clone.setAttribute("width", svgW);
    clone.setAttribute("height", svgH);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const styleEl = document.createElementNS("http://www.w3.org/2000/svg", "style");
    styleEl.textContent =
      "* { --fg:#111; --bg:#fff; --mut:#5b5f66; --bd:#8b8f97; " +
      "--acc:#d32116; --root:#d32116; --line:#d6d8dd; }";
    clone.insertBefore(styleEl, clone.firstChild);
    // White background rect
    const bgRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    bgRect.setAttribute("width", svgW); bgRect.setAttribute("height", svgH);
    bgRect.setAttribute("fill", "#fff");
    clone.insertBefore(bgRect, clone.firstChild);

    // SVG → canvas (2× for sharpness)
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = svgW * scale; canvas.height = svgH * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, svgW, svgH);

    const svgData = new XMLSerializer().serializeToString(clone);
    const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const svgUrl = URL.createObjectURL(svgBlob);
    await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => { ctx.drawImage(img, 0, 0, svgW, svgH); resolve(); };
      img.onerror = reject;
      img.src = svgUrl;
    });
    URL.revokeObjectURL(svgUrl);

    // Build PDF — A4 landscape
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pageW = 297, pageH = 210, margin = 12;

    // Title — use song title if set, fall back to app name
    const songTitle = ($("#sn")?.value.trim()) || "Harmony Explorer";
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(songTitle, margin, margin + 5);

    // Subtitle
    const beats = P.reduce((a, p) => a + p.b, 0);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(91, 95, 102);
    doc.text(
      `${P.length} chord${P.length !== 1 ? "s" : ""}  ·  ${beats} beat${beats !== 1 ? "s" : ""}  ·  Harmony Explorer`,
      margin, margin + 11
    );
    doc.setTextColor(0);

    // Score image — fit within remaining space
    const imgY = margin + 16;
    const availW = pageW - margin * 2;
    const availH = pageH - imgY - margin;
    const aspect = svgW / svgH;
    let imgW = availW, imgH = imgW / aspect;
    if (imgH > availH) { imgH = availH; imgW = imgH * aspect; }

    doc.addImage(canvas.toDataURL("image/png"), "PNG", margin, imgY, imgW, imgH);
    doc.save("harmony-explorer-score.pdf");
  } catch (err) {
    console.error("PDF export failed:", err);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "↓ PDF"; }
    if (btn2) { btn2.disabled = false; btn2.textContent = "↓ Score PDF"; }
  }
}

["score-pdf", "score-pdf-2"].forEach((id) => {
  const el = $("#" + id);
  if (el) el.onclick = downloadScorePDF;
});

function _encodeWAV(leftChunks, rightChunks, sampleRate) {
  const totalSamples = leftChunks.reduce((s, c) => s + c.length, 0);
  const numCh = 2, bps = 16;
  const dataSize = totalSamples * numCh * 2;
  const buf = new ArrayBuffer(44 + dataSize);
  const v = new DataView(buf);
  const ws = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  ws(0, "RIFF"); v.setUint32(4, 36 + dataSize, true); ws(8, "WAVE");
  ws(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, numCh, true); v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * numCh * 2, true); v.setUint16(32, numCh * 2, true);
  v.setUint16(34, bps, true);
  ws(36, "data"); v.setUint32(40, dataSize, true);
  let off = 44;
  for (let i = 0; i < leftChunks.length; i++) {
    const L = leftChunks[i], R = rightChunks[i];
    for (let j = 0; j < L.length; j++) {
      v.setInt16(off, Math.max(-32768, Math.min(32767, L[j] * 32767)), true); off += 2;
      v.setInt16(off, Math.max(-32768, Math.min(32767, R[j] * 32767)), true); off += 2;
    }
  }
  return buf;
}

async function exportAudio() {
  if (!P.length) { note("Add chords to the progression first."); return; }
  if (AUD.run) { showModal("Audio export is disabled while playback is running. Stop the playback first, then export."); return; }

  AC();
  if (ctx.state === "suspended") { try { await ctx.resume(); } catch (e) {} }
  if (ctx.state !== "running") { note("Could not start audio. Tap the page and try again."); return; }

  // Temporarily force single-pass: loop would prevent AUD.run from ever going 0
  const lpEl = document.getElementById("lp");
  const wasLooping = lpEl?.checked;
  if (wasLooping) lpEl.checked = false;

  const _setBtns = (label, dis) => {
    ["audio-export", "audio-export-2"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.textContent = label; el.disabled = dis; }
    });
  };
  const _cleanup = () => {
    if (wasLooping && lpEl) lpEl.checked = true;
    _setBtns("↓ Audio", false);
  };

  // Try M4A via MediaRecorder (Safari); fall back to raw PCM → WAV
  const useM4A = typeof MediaRecorder !== "undefined" &&
    (MediaRecorder.isTypeSupported?.("audio/mp4;codecs=aac") ||
     MediaRecorder.isTypeSupported?.("audio/mp4"));

  _setBtns("● Rec…", true);

  if (useM4A) {
    // — M4A path —
    const msd = ctx.createMediaStreamDestination();
    bus.vol.connect(msd);
    const chunks = [];
    let rec;
    try {
      const m = MediaRecorder.isTypeSupported("audio/mp4;codecs=aac") ? "audio/mp4;codecs=aac" : "audio/mp4";
      rec = new MediaRecorder(msd.stream, { mimeType: m });
    } catch (e) {
      try { bus.vol.disconnect(msd); } catch {}
      _cleanup();
      note("M4A recording not available, please try again.");
      return;
    }
    rec.ondataavailable = (e) => { if (e.data?.size > 0) chunks.push(e.data); };
    rec.onerror = () => { _cleanup(); try { bus.vol.disconnect(msd); } catch {}  note("Recording error."); };
    rec.onstop = () => {
      try { bus.vol.disconnect(msd); } catch {}
      _cleanup();
      if (!chunks.length) { note("No audio captured — check that sound plays normally first."); return; }
      const blob = new Blob(chunks, { type: "audio/mp4" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = ($("#sn")?.value?.trim() || "harmony-explorer") + ".m4a";
      a.style.display = "none"; document.body.appendChild(a); a.click();
      setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
      note("Audio exported as .m4a");
    };
    rec.start(100);
    start();
    const poll = setInterval(() => {
      if (!AUD.run && !AUD.paused) {
        clearInterval(poll);
        setTimeout(() => { if (rec.state === "recording") rec.stop(); }, 1800);
      }
    }, 100);

  } else {
    // — WAV path: capture raw PCM via ScriptProcessorNode —
    const bufSize = 4096;
    const spn = ctx.createScriptProcessor(bufSize, 2, 2);
    const leftChunks = [], rightChunks = [];
    spn.onaudioprocess = (e) => {
      leftChunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      rightChunks.push(new Float32Array(e.inputBuffer.getChannelData(1)));
    };
    // ScriptProcessorNode must be connected downstream to fire; use a silent sink
    const sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);
    bus.vol.connect(spn); spn.connect(sink);

    start();
    const poll = setInterval(() => {
      if (!AUD.run && !AUD.paused) {
        clearInterval(poll);
        setTimeout(() => {
          try { bus.vol.disconnect(spn); spn.disconnect(); sink.disconnect(); } catch {}
          _cleanup();
          if (!leftChunks.length) { note("No audio captured — check that sound plays normally first."); return; }
          const wavBuf = _encodeWAV(leftChunks, rightChunks, ctx.sampleRate);
          const blob = new Blob([wavBuf], { type: "audio/wav" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url; a.download = ($("#sn")?.value?.trim() || "harmony-explorer") + ".wav";
          a.style.display = "none"; document.body.appendChild(a); a.click();
          setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
          note("Audio exported as .wav");
        }, 1800);
      }
    }, 100);
  }
}

["audio-export", "audio-export-2"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.onclick = exportAudio;
});

// ── MIDI export ──────────────────────────────────────────────────────────────
function _midiVarLen(n) {
  if (n < 0x80) return [n];
  const out = [n & 0x7F]; n >>= 7;
  while (n > 0) { out.unshift((n & 0x7F) | 0x80); n >>= 7; }
  return out;
}

function exportMIDI() {
  if (!P.length || !V.length) { note("No progression to export."); return; }

  const bpm    = +$("#bpm")?.value || 120;
  const ppq    = 480;
  const tempo  = Math.round(60000000 / bpm); // µs per beat
  const title  = $("#sn")?.value?.trim() || "";
  const prog   = typeof currentProgram === "function" ? currentProgram() : 0;

  // Build delta-time event list
  const evts = [];
  const push = (tick, bytes) => evts.push({ tick, bytes });

  // Meta: track name
  if (title) {
    const enc = new TextEncoder().encode(title);
    push(0, [0xFF, 0x03, ..._midiVarLen(enc.length), ...enc]);
  }
  // Meta: tempo
  push(0, [0xFF, 0x51, 0x03, (tempo >> 16) & 0xFF, (tempo >> 8) & 0xFF, tempo & 0xFF]);
  // Meta: time signature 4/4
  push(0, [0xFF, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08]);
  // Program change on ch 0
  push(0, [0xC0, prog & 0x7F]);

  let tick = 0;
  for (let i = 0; i < P.length; i++) {
    const v   = V[i];
    if (!v) continue;
    const dur = (P[i].b || 4) * ppq;
    // Collect all MIDI notes: bass + upper voices
    const notes = [];
    if (typeof v.b === "number" && v.b >= 0) notes.push(v.b);
    if (Array.isArray(v.u)) v.u.forEach(n => { if (typeof n === "number" && n >= 0) notes.push(n); });
    for (const n of notes) push(tick,       [0x90, n & 0x7F, 80]);
    for (const n of notes) push(tick + dur, [0x80, n & 0x7F, 0]);
    tick += dur;
  }
  // Meta: end of track
  push(tick, [0xFF, 0x2F, 0x00]);

  // Sort by tick, encode delta times
  evts.sort((a, b) => a.tick - b.tick);
  const trackData = [];
  let last = 0;
  for (const ev of evts) {
    trackData.push(..._midiVarLen(ev.tick - last), ...ev.bytes);
    last = ev.tick;
  }

  // Assemble file: MThd + MTrk
  const mthd = [
    0x4D,0x54,0x68,0x64, 0x00,0x00,0x00,0x06,  // "MThd" len=6
    0x00,0x00,                                   // format 0
    0x00,0x01,                                   // 1 track
    (ppq >> 8) & 0xFF, ppq & 0xFF,               // division
  ];
  const tlen = trackData.length;
  const mtrk = [
    0x4D,0x54,0x72,0x6B,                         // "MTrk"
    (tlen >> 24)&0xFF, (tlen >> 16)&0xFF, (tlen >> 8)&0xFF, tlen&0xFF,
    ...trackData,
  ];
  const bytes = new Uint8Array([...mthd, ...mtrk]);
  const blob = new Blob([bytes], { type: "audio/midi" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href = url;
  a.download = (title || "harmony-explorer") + ".mid";
  a.style.display = "none";
  document.body.appendChild(a); a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
  note("MIDI exported.");
}

["midi-export", "midi-export-2"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.onclick = exportMIDI;
});

// ── Share link ────────────────────────────────────────────────────────────────
function buildSharePayload() {
  return {
    app: "jazz-harmony-engine",
    v: 2,
    doc: P.map(p => ({ s: p.s, b: p.b, k: !!p.k })),
    gen: {
      key: $("#gk").value,
      bars: +$("#gb").value,
      temp: +$("#gt").value,
      seed: Math.max(1, Math.floor(+$("#sd").value) || 1),
    },
    ui: {
      bpm: +$("#bpm").value,
      lp: $("#lp").checked,
      rl: $("#rl").checked,
      pm: document.querySelector("[data-pm][aria-checked='true']")?.dataset.pm || "chords",
      ap2: $("#ap2").value,
      ar:  $("#ar").value,
      pdn: $("#pdn").value,
      fk2: $("#fk2").value,
      rephrase: document.getElementById("rephrase")?.getAttribute("aria-checked") === "true",
      nt: $("#nt").value,
      title: $("#sn")?.value || "",
    },
  };
}

function shareLink() {
  if (!P.length) { note("Add chords before sharing."); return; }
  try {
    const json = JSON.stringify(buildSharePayload());
    const encoded = btoa(encodeURIComponent(json));
    const url = location.origin + location.pathname + "?s=" + encoded;
    navigator.clipboard.writeText(url).then(() => {
      const btn = document.getElementById("share-link");
      if (btn) {
        btn.textContent = "Copied!";
        setTimeout(() => { btn.textContent = "Share link"; }, 2000);
      }
    }).catch(() => {
      // Fallback: show the URL in a modal so the user can copy manually
      showModal("Copy this link:\n\n" + url);
    });
  } catch (e) {
    note("Could not build share link.");
  }
}

document.getElementById("share-link")?.addEventListener("click", shareLink);

// Parse ?s= param on load and apply after localStorage restore
(function () {
  try {
    const param = new URLSearchParams(location.search).get("s");
    if (!param) return;
    const json = decodeURIComponent(atob(param));
    const state = JSON.parse(json);
    // Apply after the page has initialised (deferred to end of this script)
    window._sharePending = state;
  } catch (e) {}
})();

document.addEventListener("mouseover", (e) => {
  const btn = e.target.closest(".tip");
  if (!btn) return;
  const r = btn.getBoundingClientRect();

  // Horizontal: clamp to viewport (position: fixed uses viewport coords directly)
  const tw = Math.min(380, window.innerWidth - 16);
  const left = Math.max(8, Math.min(r.left, window.innerWidth - tw - 8));
  btn.style.setProperty("--tip-left", left + "px");

  // Vertical: show below when button is in the top half of the viewport
  if (r.top < window.innerHeight / 2) {
    btn.style.setProperty("--tip-top", (r.bottom + 10) + "px");
    btn.style.setProperty("--tip-bottom", "auto");
  } else {
    btn.style.setProperty("--tip-top", "auto");
    btn.style.setProperty("--tip-bottom", (window.innerHeight - r.top + 10) + "px");
  }
});
