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

$("#wl").onclick = (e) => {
  const wa = e.target.dataset.wa;
  if (wa != null) {
    const w = WIKI[wa],
      k = $("#wk").value,
      d = D();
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
    // If wiki play overrode chart, restore it before apply() calls it
    if (_wikiChartOrig) {
      chart = _wikiChartOrig;
      _wikiChartOrig = null;
      _wikiSnapDirty = true; // tell restore loop not to reset P/V/CS
    }
    apply(d, P.length);
    return;
  }
  const i = e.target.dataset.w;
  if (i == null) return;
  const w = WIKI[i],
    k = $("#wk").value;
  // Preview-only: play without touching the user's stored progression or chart
  const snap = { P: P.map((p) => ({ ...p })), V: JSON.parse(JSON.stringify(V)), CS: [...CS], cur };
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
$("#play").onclick = start;
$("#stop").onclick = stop;
$("#nt").onchange = () => {
  show(cur);
  buildQ();
};
$("#lb").onchange = () => show(cur);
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
].forEach((i) =>
  $("#" + i).addEventListener(i == "fz" ? "change" : "input", () => {
    if (i == "fz" && bus) bus.cv.buffer = mkIR(+$("#fz").value);
    applyFx();
    cmpUI();
  }),
);
cmpUI();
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
    note("Saved “" + nm + "”.");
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
      note("Loaded “" + a[+b.dataset.sl].name + "”.");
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
      note("Loaded " + f.name + ".");
    } catch (x) {
      note("Could not load this file: " + x.message);
    }
  };
  r.readAsText(f);
  e.target.value = "";
};

["ea", "ed", "es", "ey"].forEach((i) =>
  $("#" + i).addEventListener("input", envUI),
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
$("#ap2").onchange = syncPM;
$("#pdn").onchange = syncPM;
$("#fk2").onchange = syncPM;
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
  }),
);
$("#in").onchange = () => {
  envSet();
  if ($("#src").value == "spessa") spessaApplyProgram();
  if (P.length) {
    AC();
    strike(cur, ctx.currentTime + 0.02, 1.8, 120 / +$("#bpm").value);
  }
};
$("#src").onchange = async () => {
  syncSourceUi();
  try {
    await setSoundSource($("#src").value);
  } catch (e) {
    note("Could not switch sound source: " + (e?.message || "unknown error"));
  }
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
$("#bus-toggle").onclick = () => {
  const collapsed = document.body.classList.toggle("bus-collapsed");
  $("#bus-toggle").title = collapsed ? "Show master bus" : "Hide master bus";
};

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
wiki();
loadDoc();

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

document.addEventListener("mouseover", (e) => {
  const btn = e.target.closest(".tip");
  if (!btn) return;
  const r = btn.getBoundingClientRect();
  const tw = Math.min(380, window.innerWidth * 0.9);
  const ideal = r.left;
  const clamped = Math.max(8, Math.min(ideal, window.innerWidth - tw - 8));
  btn.style.setProperty("--tip-x", (clamped - r.left) + "px");
});
