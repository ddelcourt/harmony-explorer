const $ = (s) => document.querySelector(s),
  L = ["C", "D", "E", "F", "G", "A", "B"],
  NP = [0, 2, 4, 5, 7, 9, 11],
  KEYS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"],
  NAT = NP;
const ac = (n) => (n > 0 ? "#".repeat(n) : "b".repeat(-n));
const spell = (li, pc) => {
  let d = (((pc - NP[li % 7]) % 12) + 12) % 12;
  if (d > 6) d -= 12;
  return L[li % 7] + ac(d);
};
const pRoot = (s) => {
  const m = s.match(/^([A-G])(##|bb|#|b)?/);
  if (!m) return null;
  const li = L.indexOf(m[1]),
    a = m[2] ? (m[2][0] == "#" ? 1 : -1) * m[2].length : 0;
  return { li, pc: (((NP[li] + a) % 12) + 12) % 12, len: m[0].length };
};
function parse(str) {
  str = str
    .trim()
    .replace(/♯/g, "#")
    .replace(/♭/g, "b")
    .replace(/[()\s,]/g, "");
  const r = pRoot(str);
  if (!r) throw Error("Start with a root note A–G, for example Bbmaj7.");
  let s = str.slice(r.len),
    bass = null,
    i = s.indexOf("/");
  if (i >= 0) {
    bass = pRoot(s.slice(i + 1));
    if (!bass || bass.len != s.length - i - 1)
      throw Error("Bass note after / must be A–G with optional # or b.");
    s = s.slice(0, i);
  }
  let tri = "maj",
    half = 0,
    maj = 0,
    num = 0,
    sus = 0,
    alt = 0,
    al = [],
    ad = [],
    m;
  if ((m = s.match(/^(dim|°|o)/))) tri = "dim";
  else if ((m = s.match(/^ø/))) {
    tri = "min";
    half = 1;
  } else if ((m = s.match(/^(aug|\+)/))) tri = "aug";
  else if ((m = s.match(/^(min|mi|m(?!aj)|-)/))) tri = "min";
  if (m) s = s.slice(m[0].length);
  if ((m = s.match(/^(maj|M|Δ)/))) {
    maj = 1;
    s = s.slice(m[0].length);
  }
  if ((m = s.match(/^(13|11|9|7|6)/))) {
    num = +m[1];
    s = s.slice(m[0].length);
  }
  if (maj && !num) num = 7;
  while (s) {
    if ((m = s.match(/^sus(2|4)?/))) sus = +(m[1] || 4);
    else if ((m = s.match(/^alt/))) alt = 1;
    else if ((m = s.match(/^([b#])(5|9|11|13)/)))
      al.push([m[1] == "b" ? -1 : 1, +m[2]]);
    else if ((m = s.match(/^add(9|11|13|6)/))) ad.push(+m[1]);
    else throw Error('Not recognised: "' + s + '"');
    s = s.slice(m[0].length);
  }
  const T = [],
    rm = (d) => {
      for (let k = T.length; k--;) if (T[k].d == d) T.splice(k, 1);
    },
    put = (d, x) => {
      rm(d);
      T.push({ d, x });
    },
    px = (d, x) => T.push({ d, x });
  put(1, 0);
  put(
    sus == 2 ? 2 : sus == 4 ? 4 : 3,
    sus == 2 ? 2 : sus == 4 ? 5 : tri == "min" || tri == "dim" ? 3 : 4,
  );
  put(5, tri == "dim" ? 6 : tri == "aug" ? 8 : 7);
  if (half) put(5, 6);
  if (num == 6) put(6, 9);
  if (num >= 7) {
    put(7, maj ? 11 : tri == "dim" && !half ? 9 : 10);
    if (num >= 9) put(9, 14);
    if (num == 11) put(11, 17);
    if (num == 13) put(13, 21);
  }
  if (alt) {
    rm(5);
    px(5, 6);
    px(5, 8);
    put(9, 13);
    px(9, 15);
    if (!T.find((t) => t.d == 7)) put(7, 10);
  }
  al.forEach(([a, d]) => {
    if (d != 11) rm(d);
    px(d, { 5: 7, 9: 14, 11: 17, 13: 21 }[d] + a);
  });
  ad.forEach((d) => put(d, { 9: 14, 11: 17, 13: 21, 6: 9 }[d]));
  T.sort((a, b) => a.x - b.x);
  return { root: r, bass, T };
}
const lab = (t) => {
  const x = t.x - (NAT[(t.d - 1) % 7] + 12 * Math.floor((t.d - 1) / 7));
  return (x < 0 ? "b".repeat(-x) : "#".repeat(x)) + t.d;
};
const tn = (c, t) => spell(c.root.li + ((t.d - 1) % 7), (c.root.pc + t.x) % 12);
const stack = (p, s) => {
  const o = [s];
  for (let i = 1; i < p.length; i++) {
    let n = o[i - 1] + 1;
    while (n % 12 != p[i]) n++;
    o.push(n);
  }
  return o;
};
function cands(c, type) {
  const T = c.T,
    f = (d) => T.find((t) => t.d == d),
    third = T.find((t) => t.d == 3 || t.d == 4 || t.d == 2),
    sev = f(7) || f(6),
    five = f(5) || f(13),
    nine = f(9),
    pc = (t) => (c.root.pc + t.x) % 12;
  let o =
    type == "shell"
      ? [third, sev]
      : type == "rootlessA"
        ? [third, five, sev, nine]
        : type == "rootlessB"
          ? [sev, nine || five, third, f(13) || five]
          : T.filter((t) => t.d != 1);
  o = [...new Set(o.filter(Boolean))];
  if (!(sev && third) && !/close|drop2/.test(type))
    o = T.filter((t) => t.d != 1);
  const pcs = [...new Set(o.map(pc))],
    res = [];
  for (let s = 50; s <= 68; s++) {
    if (s % 12 != pcs[0]) continue;
    let u = stack(pcs, s);
    if (type == "drop2" && u.length >= 4) {
      u[u.length - 2] -= 12;
      u.sort((a, b) => a - b);
    }
    if (u[0] >= 48 && u[u.length - 1] <= 80) res.push(u);
  }
  if (!res.length) {
    let s = 55;
    while (s % 12 != pcs[0]) s++;
    res.push(stack(pcs, s));
  }
  const bp = c.bass ? c.bass.pc : c.root.pc,
    bs = [];
  for (let b = 36; b <= 55; b++) if (b % 12 == bp) bs.push(b);
  return res.flatMap((u) => bs.map((b) => ({ b, u })));
}
function lead(cs, type) {
  if (!cs.length) return [];
  const C = cs.map((c) => cands(c, type)),
    z = (u) => u.reduce((s, m) => s + Math.max(0, 52 - m, m - 67), 0),
    d = (a, b) => {
      let s = 0,
        n = Math.min(a.length, b.length);
      for (let i = 0; i < n; i++) s += Math.abs(a[i] - b[i]);
      return s + 4 * Math.abs(a.length - b.length);
    },
    cost = (p, q) => d(p.u, q.u) + 0.5 * Math.abs(p.b - q.b) + 0.3 * z(q.u),
    H = [C[0].map((x) => ({ c: 0.3 * z(x.u), p: -1 }))];
  for (let i = 1; i < C.length; i++)
    H.push(
      C[i].map((q) => {
        let m = 1e9,
          k = -1;
        C[i - 1].forEach((p, a) => {
          const v = H[i - 1][a].c + cost(p, q);
          if (v < m) {
            m = v;
            k = a;
          }
        });
        return { c: m, p: k };
      }),
    );
  let j = H[H.length - 1].reduce((a, x, i, r) => (x.c < r[a].c ? i : a), 0);
  const out = [];
  for (let i = C.length - 1; i >= 0; i--) {
    out[i] = C[i][j];
    j = H[i][j].p;
  }
  return out;
}
function roleOf(c, m) {
  const pc = m % 12,
    t = c.T.find((t) => (c.root.pc + t.x) % 12 == pc);
  if (t) {
    const d = t.d,
      l = lab(t);
    return {
      r:
        d == 1
          ? "root"
          : [2, 3, 4, 6, 7].includes(d) && !/^[b#]+(6|2|4)$/.test(l)
            ? "guide"
            : d == 5 && t.x == 7
              ? "oth"
              : "ext",
      l: d == 1 ? "R" : l,
      n: tn(c, t),
    };
  }
  return { r: "oth", l: "bass", n: c.bass ? spell(c.bass.li, pc) : "" };
}
const W = 22,
  H = 118,
  WH = [];
for (let m = 36; m <= 84; m++) if (NP.includes(m % 12)) WH.push(m);
function draw(c, v) {
  const act = {};
  if (v) [v.b, ...v.u].forEach((m) => (act[m] = roleOf(c, m)));
  const on = $("#lb").checked;
  const key = (m, x, w, h, k) => {
    const a = act[m];
    let t = "";
    if (a && on)
      t = `<text x="${x + w / 2}" y="${h - (k ? 36 : 30)}" text-anchor="middle" font-size="9" fill="var(--on)">${a.l}</text><text x="${x + w / 2}" y="${h - (k ? 20 : 12)}" text-anchor="middle" font-size="9" fill="var(--on)">${a.n}</text>`;
    return `<rect x="${x}" y="0" width="${w}" height="${h}" rx="0" fill="${a ? `var(--${a.r})` : k ? "var(--bk)" : "var(--wk)"}" stroke="var(--line)"/>${t}`;
  };
  let h = "";
  WH.forEach((m, i) => (h += key(m, i * W, W, H, 0)));
  for (let m = 36; m <= 84; m++)
    if (!NP.includes(m % 12))
      h += key(m, WH.indexOf(m - 1) * W + W - 6.5, 13, 72, 1);
  $("#pk").innerHTML = h;
  $("#pk").setAttribute(
    "aria-label",
    v
      ? "Piano showing " +
          [v.b, ...v.u]
            .map((m) => act[m].n + (Math.floor(m / 12) - 1))
            .join(" ")
      : "Piano",
  );
}
const rootName = (k, n, semi) => {
    const r = pRoot(k);
    return spell(r.li + n - 1, (r.pc + semi) % 12);
  },
  RN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7 };
const degRoot = (k, dg) => {
  const m = dg.match(/^([b#]?)([IV]+)$/),
    n = RN[m[2]];
  return rootName(k, n, NP[n - 1] + (m[1] == "b" ? -1 : m[1] == "#" ? 1 : 0));
};
function disp(s, st) {
  st = st || $("#nt").value;
  if (st == "std") return s;
  const m = s.match(/^([A-G](?:##|bb|#|b)?)(.*)$/);
  return (
    m[1] +
    m[2]
      .replace(/m7b5/, "ø7")
      .replace(/^dim/, "°")
      .replace(/^maj/, "Δ")
      .replace(/^m(?!aj)/, "-")
      .replace(/^aug/, "+")
  );
}
const CN = {
  "1 3 5": "major triad",
  "1 b3 5": "minor triad",
  "1 b3 b5": "diminished triad",
  "1 3 #5": "augmented triad",
  "1 2 5": "suspended second triad",
  "1 4 5": "suspended fourth triad",
  "1 3 5 9": "major add nine",
  "1 b3 5 9": "minor add nine",
  "1 3 5 6": "major sixth",
  "1 b3 5 6": "minor sixth",
  "1 3 5 7": "major seventh",
  "1 3 5 7 9": "major ninth",
  "1 3 5 7 9 13": "major thirteenth",
  "1 3 5 7 #11": "major seventh sharp eleven",
  "1 3 5 b7": "dominant seventh",
  "1 3 5 b7 9": "dominant ninth",
  "1 3 5 b7 9 13": "dominant thirteenth",
  "1 3 5 b7 b9": "dominant seventh flat nine",
  "1 3 5 b7 #9": "dominant seventh sharp nine",
  "1 3 5 b7 #11": "dominant seventh sharp eleven",
  "1 3 5 b7 b9 13": "dominant thirteenth flat nine",
  "1 3 b5 b7": "dominant seventh flat five",
  "1 3 #5 b7": "augmented seventh (dominant seventh sharp five)",
  "1 4 5 b7": "dominant seventh suspended fourth",
  "1 b3 5 b7": "minor seventh",
  "1 b3 5 b7 9": "minor ninth",
  "1 b3 5 b7 9 11": "minor eleventh",
  "1 b3 5 7": "minor-major seventh",
  "1 b3 b5 b7": "half-diminished seventh (minor seventh flat five)",
  "1 b3 b5 bb7": "diminished seventh",
  "1 3 b5 #5 b7 b9 #9": "altered dominant seventh",
};
const SC = {
  "1 3 5 7": "Ionian, Lydian",
  "1 3 5 7 9": "Ionian, Lydian",
  "1 3 5 7 9 13": "Ionian, Lydian",
  "1 3 5 7 #11": "Lydian",
  "1 3 5 6": "Ionian",
  "1 3 5 b7": "Mixolydian",
  "1 3 5 b7 9": "Mixolydian",
  "1 3 5 b7 9 13": "Mixolydian",
  "1 4 5 b7": "Mixolydian",
  "1 3 5 b7 #11": "Lydian dominant",
  "1 3 b5 b7": "Lydian dominant, whole-tone",
  "1 3 5 b7 b9": "Phrygian dominant, half–whole diminished",
  "1 3 5 b7 #9": "Half–whole diminished",
  "1 3 5 b7 b9 13": "Half–whole diminished",
  "1 3 b5 #5 b7 b9 #9": "Altered scale",
  "1 3 #5 b7": "Whole-tone",
  "1 b3 5 b7": "Dorian (also Aeolian or Phrygian, by function)",
  "1 b3 5 b7 9": "Dorian, Aeolian",
  "1 b3 5 b7 9 11": "Dorian, Aeolian",
  "1 b3 5 6": "Dorian, melodic minor",
  "1 b3 5 7": "Melodic minor, harmonic minor",
  "1 b3 b5 b7": "Locrian, Locrian natural 2",
  "1 b3 b5 bb7": "Whole–half diminished",
};
function dict(c, v, sym) {
  const kl = c.T.map(lab).join(" "),
    nm = CN[kl],
    rn = spell(c.root.li, c.root.pc),
    th = c.T.find((t) => [2, 3, 4].includes(t.d)),
    sv = c.T.find((t) => t.d == 7 || t.d == 6),
    ns = c.T.map((t) => tn(c, t));
  const all = v ? [v.b, ...v.u] : [],
    vo = all
      .map((m) => {
        const r = roleOf(c, m);
        return r.n + (Math.floor(m / 12) - 1);
      })
      .join(" ");
  const R = [
    [
      "Name",
      rn +
        " " +
        (nm || "chord (no standard name)") +
        (c.bass ? " over " + spell(c.bass.li, c.bass.pc) : ""),
    ],
    [
      "Written as",
      [...new Set([disp(sym, "std"), disp(sym, "sym")])].join(" · "),
    ],
    ["Formula", kl],
    ["Notes", ns.join(" ")],
    ["Semitones from root", c.T.map((t) => t.x).join(" ")],
    [
      "Gaps between notes",
      c.T.slice(1)
        .map((t, i) => t.x - c.T[i].x)
        .join(" · "),
    ],
    ["Pitch classes", c.T.map((t) => (c.root.pc + t.x) % 12).join(" ")],
    [
      "Guide tones",
      (th ? lab(th) + " = " + tn(c, th) : "") +
        (sv ? "  ·  " + lab(sv) + " = " + tn(c, sv) : ""),
    ],
    ["Chord-scale choices", SC[kl] || "Not listed for this chord"],
    ["Current voicing", vo + " (" + $("#vt").selectedOptions[0].text + ")"],
    ["MIDI notes", all.join(" ")],
  ];
  $("#dd").innerHTML =
    '<dl class="dl">' +
    R.map((r) => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join("") +
    "</dl>";
}
const GL = {
  restQuarter:
    "M0.311 0.153C0.375 0.233 0.433 0.308 0.483 0.392C0.492 0.408 0.508 0.439 0.508 0.447C0.508 0.453 0.508 0.461 0.503 0.464C0.497 0.481 0.481 0.483 0.461 0.483C0.444 0.483 0.411 0.475 0.397 0.472C0.392 0.472 0.383 0.472 0.381 0.472L0.347 0.461C0.139 0.461 0.003 0.647 0.003 0.844C0.003 1.044 0.175 1.239 0.467 1.464C0.5 1.489 0.539 1.5 0.572 1.5C0.6 1.5 0.628 1.492 0.633 1.475C0.636 1.464 0.639 1.456 0.639 1.447C0.639 1.411 0.608 1.381 0.575 1.353C0.525 1.353 0.481 1.244 0.472 1.208C0.461 1.175 0.456 1.139 0.456 1.103C0.456 0.939 0.539 0.811 0.708 0.811C0.825 0.811 0.956 0.856 1.025 0.881L1.028 0.883C1.044 0.889 1.053 0.889 1.061 0.889C1.072 0.889 1.081 0.883 1.081 0.872C1.081 0.825 0.975 0.692 0.933 0.644C0.781 0.461 0.656 0.311 0.656 0.089C0.656 0.083 0.656 0.081 0.656 0.075L0.661 0.047C0.661 0.044 0.661 0.039 0.661 0.036C0.675 -0.197 0.819 -0.389 0.925 -0.553C0.936 -0.572 0.939 -0.592 0.939 -0.611C0.939 -0.653 0.925 -0.689 0.925 -0.689C0.925 -0.689 0.333 -1.392 0.264 -1.461C0.244 -1.481 0.217 -1.492 0.192 -1.492C0.153 -1.492 0.111 -1.464 0.111 -1.408C0.111 -1.389 0.117 -1.367 0.128 -1.344C0.144 -1.3 0.372 -1.097 0.372 -0.808C0.372 -0.661 0.311 -0.489 0.133 -0.3C0.092 -0.261 0.075 -0.217 0.075 -0.183C0.075 -0.128 0.117 -0.089 0.117 -0.089Z",
  rest8th:
    "M0.536 -0.428C0.536 -0.575 0.417 -0.697 0.267 -0.697C0.119 -0.697 0 -0.575 0 -0.428C0 -0.344 0.047 -0.272 0.108 -0.225C0.172 -0.181 0.247 -0.156 0.325 -0.156C0.381 -0.156 0.436 -0.167 0.481 -0.183C0.536 -0.2 0.572 -0.217 0.625 -0.244C0.633 -0.247 0.639 -0.247 0.644 -0.247C0.661 -0.247 0.664 -0.233 0.664 -0.211C0.664 -0.2 0.664 -0.183 0.661 -0.167C0.647 -0.108 0.361 0.689 0.289 0.953C0.289 1 0.381 1.003 0.403 1.003C0.447 1.003 0.503 0.997 0.544 0.964C0.556 0.956 0.947 -0.447 0.947 -0.447C0.964 -0.519 0.983 -0.583 0.989 -0.603C0.989 -0.644 0.947 -0.664 0.939 -0.667C0.933 -0.667 0.919 -0.667 0.897 -0.653C0.867 -0.628 0.667 -0.389 0.536 -0.389Z",
  rest16th:
    "M0.833 -0.444C0.833 -0.597 0.711 -0.717 0.561 -0.717C0.411 -0.717 0.289 -0.597 0.289 -0.444C0.289 -0.281 0.456 -0.172 0.608 -0.172C0.717 -0.172 0.828 -0.208 0.919 -0.261C0.933 -0.264 0.939 -0.267 0.947 -0.267C0.961 -0.267 0.967 -0.261 0.967 -0.239C0.967 -0.175 0.764 0.419 0.736 0.481C0.703 0.556 0.597 0.603 0.539 0.603C0.544 0.589 0.544 0.575 0.544 0.564C0.544 0.411 0.419 0.292 0.272 0.292C0.119 0.292 0 0.411 0 0.564C0 0.728 0.167 0.836 0.319 0.836C0.425 0.836 0.528 0.8 0.619 0.753C0.628 0.753 0.636 0.761 0.636 0.775L0.633 0.781C0.633 0.783 0.633 0.783 0.633 0.783L0.253 1.917C0.253 1.917 0.253 1.919 0.253 1.919L0.247 1.925C0.247 1.961 0.283 2 0.372 2C0.489 2 0.508 1.953 0.525 1.908L0.989 0.383C1.092 0.044 1.167 -0.225 1.167 -0.225C1.167 -0.225 1.267 -0.575 1.275 -0.628C1.275 -0.636 1.281 -0.639 1.281 -0.644C1.281 -0.667 1.247 -0.683 1.239 -0.689C1.219 -0.689 1.208 -0.681 1.197 -0.672C1.167 -0.647 0.967 -0.408 0.833 -0.403Z",
  flag8thUp:
    "M0.953 3.161C0.953 3.161 1.056 2.781 1.056 2.467C1.056 1.967 0.847 1.497 0.597 1.097C0.392 0.781 0.225 0.436 0.161 0.053C0.147 -0.011 0.117 -0.036 0.075 -0.036C0.033 -0.036 0 -0.025 0 0.025L0 0.981C0.264 1.028 0.644 1.572 0.789 1.911C0.847 2.047 0.883 2.275 0.883 2.511C0.883 2.692 0.856 2.881 0.789 3.061C0.781 3.083 0.775 3.103 0.775 3.119C0.775 3.183 0.817 3.219 0.839 3.236C0.864 3.253 0.933 3.228 0.953 3.161Z",
  flag8thDown:
    "M0.961 -3.039C1.017 -2.872 1.044 -2.672 1.044 -2.492C1.044 -2.256 0.944 -1.919 0.883 -1.783C0.736 -1.447 0.536 -1.125 0 -0.944L0 -0.003C0 0.036 0.033 0.056 0.064 0.056C0.1 0.056 0.153 0.033 0.161 -0.033C0.228 -0.411 0.525 -0.761 0.728 -1.075C0.981 -1.472 1.225 -1.947 1.225 -2.447C1.225 -2.761 1.144 -3.044 1.111 -3.172C1.1 -3.217 1.075 -3.233 1.047 -3.233C0.989 -3.233 0.919 -3.156 0.961 -3.039Z",
  flag16thUp:
    "M1.089 3.183C1.103 3.164 1.117 2.936 1.117 2.744L1.117 2.656C1.117 2.489 1.072 2.325 1 2.175C1 2.164 0.997 2.156 0.997 2.139C0.997 2.133 0.997 2.125 1 2.111C1.011 2.089 1.1 1.847 1.1 1.603C1.1 1.553 1.097 1.508 1.089 1.461C1.047 1.189 0.944 1.075 0.656 0.764C0.439 0.533 0.217 0.467 0.147 0.044C0.139 0 0.092 -0.008 0.067 -0.008C0.044 -0.008 0 0.003 0 0.033L0 1.583L0.019 1.583C0.267 1.592 0.553 1.6 0.828 2.161C0.919 2.353 0.956 2.547 0.956 2.756C0.956 2.872 0.944 2.992 0.925 3.111C0.919 3.128 0.919 3.136 0.919 3.147C0.919 3.2 0.953 3.253 1.008 3.253C1.036 3.253 1.064 3.236 1.089 3.183ZM0.836 1.836C0.772 1.736 0.703 1.656 0.619 1.561C0.433 1.344 0.247 1.247 0.164 0.919C0.161 0.917 0.161 0.911 0.161 0.908C0.161 0.892 0.183 0.867 0.217 0.867L0.247 0.867C0.492 0.867 0.708 1.092 0.839 1.289C0.911 1.392 0.947 1.517 0.947 1.644C0.947 1.672 0.947 1.697 0.944 1.725C0.936 1.756 0.936 1.797 0.917 1.828C0.911 1.839 0.883 1.853 0.864 1.853C0.853 1.853 0.844 1.847 0.836 1.836Z",
  flag16thDown:
    "M0.961 -3.144C1.019 -2.808 1.019 -2.444 0.867 -2.133C0.592 -1.572 0.267 -1.561 0.019 -1.553L0 -1.553L0 -0.003C0 0.017 0.028 0.036 0.067 0.036C0.097 0.036 0.139 0.028 0.147 -0.017C0.244 -0.633 1.033 -0.803 1.128 -1.433C1.136 -1.475 1.139 -1.525 1.139 -1.575C1.139 -1.819 1.053 -2.061 1.039 -2.083C1.036 -2.092 1.036 -2.1 1.036 -2.111C1.036 -2.128 1.039 -2.136 1.039 -2.147C1.183 -2.447 1.189 -2.839 1.125 -3.161C1.103 -3.253 1.075 -3.247 1.028 -3.247C0.981 -3.244 0.947 -3.211 0.961 -3.144ZM0.903 -1.825C0.925 -1.825 0.953 -1.811 0.956 -1.797C0.975 -1.767 0.975 -1.728 0.983 -1.697C0.989 -1.667 0.989 -1.639 0.989 -1.617C0.989 -1.483 0.953 -1.364 0.881 -1.261C0.747 -1.064 0.492 -0.839 0.247 -0.839L0.217 -0.839C0.183 -0.839 0.161 -0.861 0.161 -0.881C0.161 -0.883 0.161 -0.889 0.164 -0.892C0.247 -1.219 0.472 -1.311 0.661 -1.533C0.744 -1.625 0.811 -1.703 0.875 -1.808C0.883 -1.819 0.892 -1.825 0.903 -1.825Z",
  gClef:
    "M1.503 -1.661C1.497 -1.708 1.503 -1.711 1.528 -1.736C1.961 -2.139 2.289 -2.647 2.289 -3.261C2.289 -3.608 2.192 -3.953 2.028 -4.192C1.967 -4.281 1.864 -4.392 1.819 -4.392C1.764 -4.392 1.639 -4.289 1.561 -4.2C1.264 -3.872 1.167 -3.372 1.167 -2.956C1.167 -2.725 1.197 -2.464 1.225 -2.3C1.233 -2.253 1.236 -2.244 1.189 -2.203C0.611 -1.728 0 -1.156 0 -0.347C0 0.347 0.475 1.008 1.456 1.008C1.547 1.008 1.653 1 1.733 0.983C1.775 0.975 1.783 0.972 1.792 1.019C1.839 1.289 1.9 1.636 1.9 1.825C1.9 2.417 1.5 2.489 1.264 2.489C1.047 2.489 0.944 2.425 0.944 2.372C0.944 2.344 0.981 2.333 1.072 2.303C1.197 2.267 1.339 2.161 1.339 1.928C1.339 1.708 1.2 1.519 0.956 1.519C0.689 1.519 0.528 1.733 0.528 1.981C0.528 2.239 0.683 2.633 1.289 2.633C1.556 2.633 2.075 2.511 2.075 1.833C2.075 1.603 2.003 1.225 1.961 0.975C1.953 0.928 1.956 0.933 2.011 0.908C2.417 0.747 2.683 0.408 2.683 -0.044C2.683 -0.556 2.308 -1.008 1.719 -1.008C1.617 -1.008 1.617 -1.008 1.603 -1.081ZM1.881 -3.772C2.011 -3.772 2.119 -3.664 2.119 -3.444C2.119 -3 1.739 -2.639 1.425 -2.364C1.397 -2.339 1.381 -2.344 1.372 -2.397C1.356 -2.5 1.347 -2.636 1.347 -2.764C1.347 -3.389 1.636 -3.772 1.881 -3.772ZM1.444 -1.047C1.456 -0.972 1.456 -0.975 1.383 -0.953C1.033 -0.833 0.803 -0.517 0.803 -0.175C0.803 0.183 0.992 0.439 1.264 0.533C1.297 0.544 1.344 0.556 1.372 0.556C1.403 0.556 1.419 0.536 1.419 0.511C1.419 0.483 1.389 0.472 1.361 0.461C1.192 0.389 1.072 0.217 1.072 0.033C1.072 -0.197 1.228 -0.367 1.472 -0.436C1.536 -0.453 1.544 -0.447 1.553 -0.403L1.753 0.789C1.761 0.833 1.756 0.833 1.697 0.844C1.633 0.856 1.553 0.864 1.472 0.864C0.772 0.864 0.319 0.475 0.319 -0.081C0.319 -0.317 0.361 -0.633 0.692 -1.008C0.933 -1.275 1.117 -1.425 1.303 -1.575C1.344 -1.608 1.353 -1.603 1.361 -1.561ZM1.719 -0.411C1.711 -0.461 1.717 -0.472 1.764 -0.467C2.089 -0.439 2.356 -0.167 2.356 0.183C2.356 0.436 2.203 0.639 1.981 0.753C1.933 0.775 1.925 0.775 1.917 0.728Z",
  fClef:
    "M1.008 -1.047C0.311 -1.047 0 -0.539 0 -0.156C0 0.164 0.167 0.439 0.492 0.439C0.744 0.439 0.917 0.264 0.917 0.017C0.917 -0.239 0.728 -0.4 0.533 -0.4C0.425 -0.4 0.383 -0.372 0.333 -0.372C0.281 -0.372 0.267 -0.403 0.267 -0.444C0.267 -0.603 0.508 -0.897 0.917 -0.897C1.339 -0.897 1.525 -0.481 1.525 0.147C1.525 1.264 0.972 1.889 0.039 2.419C0.003 2.439 -0.019 2.461 -0.019 2.492C-0.019 2.517 -0.003 2.539 0.033 2.539C0.053 2.539 0.075 2.533 0.1 2.519C1.083 2.039 2.125 1.328 2.125 0.111C2.125 -0.583 1.7 -1.047 1.008 -1.047ZM2.517 -0.719C2.392 -0.719 2.297 -0.625 2.297 -0.5C2.297 -0.375 2.392 -0.281 2.517 -0.281C2.639 -0.281 2.736 -0.375 2.736 -0.5C2.736 -0.625 2.639 -0.719 2.517 -0.719ZM2.519 0.283C2.397 0.283 2.303 0.375 2.303 0.5C2.303 0.625 2.397 0.717 2.519 0.717C2.644 0.717 2.736 0.625 2.736 0.5C2.736 0.375 2.644 0.283 2.519 0.283Z",
  accidentalSharp:
    "M0.947 -0.472C0.975 -0.483 0.997 -0.517 0.997 -0.539L0.997 -0.825C0.997 -0.844 0.983 -0.856 0.967 -0.856C0.961 -0.856 0.956 -0.856 0.947 -0.853C0.947 -0.853 0.867 -0.819 0.847 -0.817C0.819 -0.817 0.792 -0.836 0.792 -0.867L0.792 -1.356C0.792 -1.381 0.767 -1.4 0.736 -1.4C0.697 -1.4 0.672 -1.381 0.672 -1.356L0.672 -0.836C0.667 -0.797 0.656 -0.744 0.619 -0.719C0.572 -0.692 0.436 -0.636 0.367 -0.619C0.333 -0.619 0.319 -0.667 0.319 -0.7L0.319 -1.181C0.319 -1.203 0.292 -1.225 0.264 -1.225C0.225 -1.225 0.2 -1.203 0.2 -1.181L0.2 -0.639C0.2 -0.583 0.175 -0.544 0.153 -0.533C0.128 -0.519 0.047 -0.489 0.047 -0.489C0.019 -0.481 0 -0.447 0 -0.425L0 -0.139C0 -0.117 0.011 -0.103 0.036 -0.103L0.044 -0.108C0.047 -0.108 0.108 -0.133 0.139 -0.147L0.144 -0.153C0.175 -0.153 0.2 -0.111 0.2 -0.081L0.2 0.317C0.2 0.361 0.181 0.397 0.156 0.408C0.133 0.417 0.047 0.453 0.047 0.453C0.019 0.461 0 0.492 0 0.517L0 0.8C0 0.825 0.011 0.836 0.036 0.836L0.044 0.833C0.047 0.833 0.103 0.808 0.139 0.797C0.144 0.792 0.147 0.792 0.153 0.792C0.181 0.792 0.2 0.836 0.2 0.856L0.2 1.347C0.2 1.372 0.225 1.392 0.253 1.392C0.292 1.392 0.319 1.372 0.319 1.347L0.319 0.792C0.319 0.739 0.339 0.711 0.361 0.703L0.603 0.603C0.603 0.603 0.608 0.603 0.608 0.603L0.617 0.6C0.653 0.6 0.672 0.647 0.672 0.672L0.672 1.172C0.672 1.197 0.697 1.217 0.725 1.217C0.767 1.217 0.792 1.197 0.792 1.172L0.792 0.603C0.792 0.572 0.808 0.525 0.836 0.511C0.864 0.5 0.947 0.467 0.947 0.467C0.975 0.456 0.997 0.425 0.997 0.4L0.997 0.117C0.997 0.097 0.983 0.083 0.967 0.083C0.961 0.083 0.956 0.083 0.947 0.089L0.844 0.128C0.819 0.128 0.792 0.103 0.792 0.056L0.792 -0.317C0.792 -0.344 0.811 -0.419 0.844 -0.433ZM0.672 0.181C0.647 0.261 0.461 0.339 0.367 0.339C0.344 0.339 0.325 0.333 0.319 0.319C0.311 0.303 0.308 0.217 0.308 0.119C0.308 -0.003 0.311 -0.144 0.319 -0.175C0.328 -0.244 0.511 -0.328 0.611 -0.328C0.639 -0.328 0.664 -0.319 0.672 -0.303C0.681 -0.283 0.689 -0.183 0.689 -0.075C0.689 0.033 0.681 0.144 0.672 0.181Z",
  accidentalFlat:
    "M0.047 0.681C0.061 0.697 0.072 0.7 0.083 0.7C0.097 0.7 0.108 0.692 0.108 0.692C0.228 0.625 0.325 0.517 0.425 0.447C0.781 0.2 0.903 -0.044 0.903 -0.228C0.903 -0.456 0.728 -0.6 0.544 -0.611C0.475 -0.611 0.381 -0.581 0.325 -0.544C0.3 -0.525 0.256 -0.489 0.236 -0.489C0.228 -0.489 0.225 -0.489 0.217 -0.492C0.189 -0.503 0.172 -0.533 0.172 -0.561C0.175 -0.647 0.2 -1.608 0.2 -1.689C0.2 -1.733 0.164 -1.756 0.125 -1.756C0.067 -1.756 0.003 -1.717 0 -1.644C0 -1.644 0.017 0.639 0.047 0.681ZM0.189 0.325C0.189 0.325 0.175 0.083 0.175 -0.075C0.175 -0.139 0.181 -0.189 0.183 -0.203C0.211 -0.283 0.372 -0.4 0.464 -0.4C0.581 -0.4 0.628 -0.267 0.628 -0.167C0.628 0.047 0.444 0.264 0.272 0.372C0.256 0.381 0.244 0.383 0.233 0.383C0.197 0.383 0.189 0.344 0.189 0.325Z",
  accidentalNatural:
    "M0.564 -0.725C0.556 -0.725 0.553 -0.719 0.547 -0.719C0.547 -0.719 0.292 -0.628 0.189 -0.628C0.164 -0.628 0.147 -0.633 0.147 -0.647L0.147 -1.317C0.147 -1.344 0.125 -1.364 0.1 -1.364L0.047 -1.364C0.019 -1.364 0 -1.344 0 -1.317L0 0.744C0 0.767 0.011 0.781 0.036 0.781L0.044 0.775C0.047 0.775 0.056 0.775 0.061 0.772C0.117 0.747 0.339 0.653 0.456 0.653C0.497 0.653 0.525 0.664 0.525 0.697L0.525 1.292C0.525 1.319 0.544 1.339 0.572 1.339L0.625 1.339C0.647 1.339 0.672 1.319 0.672 1.292L0.672 -0.717C0.672 -0.736 0.656 -0.747 0.639 -0.747C0.636 -0.747 0.628 -0.747 0.625 -0.744ZM0.147 -0.156C0.147 -0.211 0.392 -0.317 0.489 -0.317C0.511 -0.317 0.525 -0.311 0.525 -0.297L0.525 0.117C0.525 0.189 0.297 0.281 0.197 0.281C0.167 0.281 0.147 0.272 0.147 0.256Z",
  accidentalDoubleSharp:
    "M0.761 0.128C0.717 0.103 0.572 0.025 0.572 -0.003C0.572 -0.061 0.703 -0.119 0.761 -0.139C0.764 -0.139 0.767 -0.139 0.772 -0.139L0.797 -0.136C0.844 -0.136 0.919 -0.144 0.961 -0.175C0.981 -0.197 0.989 -0.256 0.989 -0.319C0.989 -0.483 0.975 -0.508 0.811 -0.508C0.739 -0.508 0.667 -0.5 0.647 -0.481C0.633 -0.467 0.628 -0.397 0.628 -0.325C0.608 -0.281 0.544 -0.136 0.497 -0.136C0.439 -0.136 0.375 -0.267 0.361 -0.325C0.361 -0.392 0.347 -0.464 0.328 -0.481C0.311 -0.5 0.247 -0.508 0.183 -0.508C0.117 -0.508 0.044 -0.5 0.019 -0.481C0.008 -0.472 0 -0.403 0 -0.333C0 -0.261 0.008 -0.189 0.019 -0.175C0.047 -0.153 0.119 -0.136 0.189 -0.136C0.203 -0.136 0.217 -0.139 0.228 -0.139C0.272 -0.117 0.417 -0.036 0.417 -0.008C0.417 0.044 0.289 0.108 0.233 0.128L0.192 0.128C0.119 0.128 0.044 0.136 0.019 0.156C0.008 0.167 0 0.236 0 0.308C0 0.381 0.008 0.453 0.019 0.461C0.047 0.483 0.111 0.5 0.181 0.5C0.239 0.5 0.303 0.489 0.328 0.461C0.353 0.439 0.361 0.372 0.361 0.308C0.361 0.303 0.364 0.297 0.367 0.292C0.392 0.236 0.439 0.125 0.492 0.125C0.544 0.125 0.611 0.253 0.628 0.308C0.628 0.381 0.633 0.447 0.647 0.461C0.675 0.483 0.739 0.5 0.808 0.5C0.961 0.5 0.989 0.461 0.989 0.317C0.989 0.247 0.975 0.175 0.961 0.156C0.939 0.136 0.867 0.128 0.8 0.128Z",
  accidentalDoubleFlat:
    "M1.256 -0.603C1.183 -0.603 1.133 -0.575 1.067 -0.539C1.039 -0.525 1.008 -0.489 0.972 -0.489C0.964 -0.489 0.956 -0.489 0.953 -0.492C0.925 -0.5 0.911 -0.528 0.911 -0.561C0.911 -0.644 0.936 -1.608 0.936 -1.683C0.936 -1.728 0.9 -1.747 0.861 -1.747C0.808 -1.747 0.744 -1.711 0.736 -1.644C0.736 -1.644 0.739 -1.097 0.747 -0.539C0.689 -0.581 0.619 -0.603 0.544 -0.603L0.519 -0.603C0.444 -0.603 0.397 -0.575 0.333 -0.539C0.3 -0.525 0.272 -0.489 0.236 -0.489C0.228 -0.489 0.225 -0.489 0.217 -0.492C0.189 -0.5 0.172 -0.528 0.172 -0.561C0.172 -0.644 0.2 -1.608 0.2 -1.683C0.2 -1.728 0.164 -1.747 0.125 -1.747C0.067 -1.747 0.003 -1.711 0 -1.644C0 -1.644 0.019 0.644 0.047 0.681C0.061 0.697 0.072 0.7 0.083 0.7C0.097 0.7 0.108 0.692 0.108 0.692C0.233 0.628 0.333 0.517 0.425 0.447C0.572 0.344 0.683 0.236 0.761 0.139C0.767 0.439 0.775 0.667 0.789 0.681C0.8 0.697 0.811 0.7 0.819 0.7C0.833 0.7 0.844 0.692 0.844 0.692C0.967 0.628 1.064 0.517 1.156 0.453C1.517 0.2 1.644 -0.044 1.644 -0.228C1.644 -0.453 1.467 -0.6 1.281 -0.603ZM0.267 0.372C0.256 0.381 0.239 0.383 0.233 0.383C0.2 0.383 0.189 0.344 0.189 0.319C0.189 0.319 0.175 0.083 0.175 -0.072C0.175 -0.136 0.181 -0.183 0.183 -0.2C0.208 -0.281 0.372 -0.4 0.467 -0.4C0.589 -0.4 0.628 -0.264 0.628 -0.164C0.628 0.061 0.447 0.261 0.267 0.372ZM1.003 0.372C0.989 0.381 0.975 0.383 0.967 0.383C0.936 0.383 0.925 0.344 0.925 0.319C0.925 0.319 0.911 0.044 0.911 -0.108C0.911 -0.153 0.911 -0.189 0.917 -0.2C0.939 -0.281 1.108 -0.4 1.203 -0.4C1.244 -0.4 1.275 -0.389 1.3 -0.361C1.336 -0.311 1.361 -0.244 1.361 -0.164C1.361 0.061 1.183 0.261 1.003 0.372Z",
  noteheadWhole:
    "M0.864 -0.5C0.333 -0.5 0 -0.281 0 -0.008C0 0.261 0.228 0.5 0.825 0.5C1.481 0.5 1.689 0.272 1.689 -0.008C1.689 -0.292 1.236 -0.5 0.864 -0.5ZM0.444 -0.253C0.489 -0.392 0.636 -0.411 0.761 -0.411C1.036 -0.411 1.256 -0.117 1.256 0.125C1.256 0.247 1.203 0.361 1.072 0.392C1.033 0.403 0.989 0.408 0.947 0.408C0.803 0.408 0.656 0.311 0.572 0.2C0.492 0.108 0.433 -0.028 0.433 -0.156C0.433 -0.189 0.436 -0.219 0.444 -0.253Z",
  noteheadHalf:
    "M0.389 0.5C1.047 0.5 1.181 -0.036 1.181 -0.167C1.181 -0.372 1.017 -0.5 0.783 -0.5C0.189 -0.5 0 -0.039 0 0.167C0 0.381 0.167 0.5 0.389 0.5ZM0.3 0.347C0.217 0.347 0.167 0.303 0.139 0.256C0.128 0.233 0.117 0.203 0.117 0.175C0.117 -0.019 0.697 -0.336 0.883 -0.336C0.961 -0.336 1.003 -0.3 1.033 -0.253C1.044 -0.228 1.056 -0.203 1.056 -0.175C1.056 -0.003 0.492 0.347 0.3 0.347Z",
  noteheadBlack:
    "M0.389 0.5C0.744 0.5 1.181 0.172 1.181 -0.167C1.181 -0.372 1.019 -0.5 0.792 -0.5C0.353 -0.5 0 -0.175 0 0.167C0 0.375 0.172 0.5 0.389 0.5Z",
};
let RP = {};
function arpPat(i, n, cnt) {
  const ap = $("#ap").value;
  if (ap == "rnd") {
    const k = i + "_" + n + "_" + cnt;
    if (!RP[k]) {
      RP[k] = [];
      for (let j = 0; j < cnt; j++) RP[k].push(Math.floor(Math.random() * n));
    }
    return RP[k];
  }
  const M = Math.max(1, 2 * n - 2),
    o = [];
  for (let k = 0; k < cnt; k++)
    o.push(
      ap == "up"
        ? k % n
        : ap == "down"
          ? n - 1 - (k % n)
          : k % M < n
            ? k % M
            : M - (k % M),
    );
  return o;
}
function phrasePat(i, n, b, dn) {
  const key = "ph_" + i + "_" + n + "_" + b + "_" + dn;
  if (RP[key]) return RP[key];
  const pr = {
      light: [0.72, 0.22, 0.06],
      medium: [0.45, 0.4, 0.15],
      full: [0.2, 0.45, 0.35],
    }[dn] || [0.45, 0.4, 0.15],
    D = [0.25, 0.5, 0.5, 0.75, 1],
    ev = [];
  let t = 0,
    a = Math.floor(Math.random() * n);
  while (t < b - 1e-6) {
    const d = Math.min(D[Math.floor(Math.random() * D.length)], b - t);
    if (ev.length && Math.random() < 0.14) {
      t += d;
      continue;
    }
    const r = Math.random(),
      c = Math.min(r < pr[0] ? 1 : r < pr[0] + pr[1] ? 2 : 3, n);
    a = Math.max(0, Math.min(n - 1, a + Math.floor(Math.random() * 5) - 2));
    const set = [a];
    while (set.length < c) {
      const x = Math.floor(Math.random() * n);
      if (!set.includes(x)) set.push(x);
    }
    ev.push({ t, d, n: set.sort((x, y) => x - y) });
    t += d;
  }
  return (RP[key] = ev);
}
function funkPat(i, b, dn, nl) {
  const key = "fk_" + i + "_" + b + "_" + dn + "_" + nl;
  if (RP[key]) return RP[key];
  const dd = { sparse: 0.3, medium: 0.5, dense: 0.72 }[dn] || 0.5,
    cnt = Math.max(1, Math.round(b * 4)),
    hits = [];
  for (let k = 0; k < cnt; k++) {
    const p = k % 16,
      w = p == 0 ? 1 : [3, 6, 10, 13].includes(p) ? 0.8 : k % 2 ? 0.45 : 0.35;
    if (k > 0 && Math.random() > dd * w * 1.7) continue;
    const idx = [];
    for (let j = 1; j < nl; j++) idx.push(j);
    if (p == 0 || Math.random() < 0.15) idx.unshift(0);
    hits.push({
      k,
      t: k / 4,
      acc: p % 4 == 0 || Math.random() < 0.2 ? 1 : 0.55,
      n: idx,
      st: 1,
    });
  }
  hits.forEach((h, x) => {
    const nx = x + 1 < hits.length ? hits[x + 1].k : cnt;
    h.d = Math.min(1, (nx - h.k) / 4);
    h.g = 0.18 + Math.random() * 0.3 + Math.random() * 0.2;
  });
  return (RP[key] = { sw: Math.random() * 0.3, ev: hits });
}
function evs(i, nl, b) {
  const ph = $("#ph").value,
    fk = $("#fk").value;
  return ph ? phrasePat(i, nl, b, ph) : fk ? funkPat(i, b, fk, nl).ev : null;
}
function prepNote(c, ms, ac, d) {
  const ns = ms
      .map((m) => ({ m, ...stp(roleOf(c, m).n, m) }))
      .sort((a, b) => a.step - b.step || a.m - b.m),
    grp = [ns.filter((n) => n.m < 60), ns.filter((n) => n.m >= 60)];
  grp.forEach((G, gi) => {
    if (!G.length) return;
    G.down = G.reduce((a, n) => a + n.step, 0) / G.length >= (gi ? 34 : 22);
    G.forEach((n, k) => {
      n.dis = k > 0 && n.step - G[k - 1].step <= 1 && !G[k - 1].dis;
      n.dx = n.dis ? (G.down ? -1 : 1) * 1.18 * SS : 0;
    });
  });
  const an = ns
      .filter((n) => n.alt != (ac[n.key] || 0))
      .sort((a, b) => b.step - a.step),
    cols = [];
  an.forEach((n) => {
    let k = cols.findIndex((s) => s - n.step >= 6);
    if (k < 0) {
      k = cols.length;
      cols.push(n.step);
    } else cols[k] = n.step;
    n.acc = 1;
    n.col = k;
  });
  ns.forEach((n) => (ac[n.key] = n.alt));
  return {
    ns,
    grp,
    d,
    need:
      (cols.length ? cols.length * 13 + 4 : 0) +
      Math.max(0, -Math.min(0, ...ns.map((n) => n.dx))),
  };
}
function phraseSvg(IT, cx, g, ln, yy, tb, bb, col) {
  let o = "";
  const w1 = 1.18;
  IT.forEach((it) => {
    if (it.rest) {
      const x = cx + it.x;
      [tb - 2 * SS, bb - 2 * SS].forEach((y) => {
        o += g(it.rest, x, y);
        if (it.dot)
          o += `<circle cx="${x + (it.rest == "rest8th" ? 10 : 12)}" cy="${y - SS * 0.2}" r="1.5" fill="${col}"/>`;
      });
      return;
    }
    const nx = cx + it.nx,
      ns = it.ns;
    ns.forEach((n) => {
      n.x = nx + n.dx;
      n.y = yy(n.m, n.step);
    });
    const lx = Math.min(...ns.map((n) => n.x)),
      rx = Math.max(...ns.map((n) => n.x)) + w1 * SS;
    const led = (a, bot) => {
      const S = new Set();
      a.forEach((s) => {
        if (s < bot) for (let l = bot - 2; l >= s; l -= 2) S.add(l);
        if (s > bot + 8) for (let l = bot + 10; l <= s; l += 2) S.add(l);
      });
      return S;
    };
    led(
      it.grp[1].map((n) => n.step),
      30,
    ).forEach(
      (l) =>
        (o += ln(
          lx - 4,
          tb - ((l - 30) * SS) / 2,
          rx + 4,
          tb - ((l - 30) * SS) / 2,
        )),
    );
    led(
      it.grp[0].map((n) => n.step),
      18,
    ).forEach(
      (l) =>
        (o += ln(
          lx - 4,
          bb - ((l - 18) * SS) / 2,
          rx + 4,
          bb - ((l - 18) * SS) / 2,
        )),
    );
    ns.filter((n) => n.acc).forEach(
      (n) => (o += g(GN[n.alt], lx - 4 - n.col * 13 - AW[n.alt] * SS, n.y)),
    );
    ns.forEach((n) => {
      o += g("noteheadBlack", n.x, n.y);
      if (it.d == 0.75)
        o += `<circle cx="${n.x + (w1 + 0.45) * SS}" cy="${n.y - (n.step % 2 == 0 ? SS / 2 : 0)}" r="1.5" fill="${col}"/>`;
    });
    if (it.st)
      it.grp.forEach((G) => {
        if (!G.length) return;
        const lo = G[0],
          hi = G[G.length - 1];
        o += `<circle cx="${nx + (w1 * SS) / 2}" cy="${G.down ? hi.y - SS * 0.9 : lo.y + SS * 0.9}" r="1.6" fill="${col}"/>`;
      });
    const fl = it.d == 0.25 ? "flag16th" : it.d < 1 ? "flag8th" : null;
    it.grp.forEach((G) => {
      if (!G.length) return;
      const hi = G[G.length - 1],
        lo = G[0];
      if (!G.down) {
        const sx = nx + w1 * SS - 0.6,
          tip = hi.y - 3.5 * SS;
        o += ln(sx, lo.y, sx, tip, 1.2);
        if (fl) o += g(fl + "Up", sx - 0.6, tip);
      } else {
        const sx = nx + 0.6,
          tip = lo.y + 3.5 * SS;
        o += ln(sx, hi.y, sx, tip, 1.2);
        if (fl) o += g(fl + "Down", sx - 0.6, tip);
      }
    });
  });
  return o;
}
function arpSvg(L1, cx, rt, g, ln, yy, tb, bb, col) {
  let o = "";
  const w1 = 1.18;
  L1.forEach((q) => {
    q.y = yy(q.m, q.step);
    q.t = q.m >= 60;
    q.x = cx + q.nx;
  });
  L1.forEach((q) => {
    const bot = q.t ? 30 : 18,
      b0 = q.t ? tb : bb,
      S = new Set();
    if (q.step < bot) for (let l = bot - 2; l >= q.step; l -= 2) S.add(l);
    if (q.step > bot + 8) for (let l = bot + 10; l <= q.step; l += 2) S.add(l);
    S.forEach(
      (l) =>
        (o += ln(
          q.x - 4,
          b0 - ((l - bot) * SS) / 2,
          q.x + w1 * SS + 4,
          b0 - ((l - bot) * SS) / 2,
        )),
    );
    if (q.acc) o += g(GN[q.alt], cx + q.ax, q.y);
    o += g("noteheadBlack", q.x, q.y);
  });
  const gp = {};
  L1.forEach((q, k) => {
    const j = Math.floor(k / rt);
    (gp[j] = gp[j] || []).push(q);
  });
  Object.values(gp).forEach((G) => {
    const runs = [];
    G.forEach((q) => {
      const r = runs[runs.length - 1];
      if (r && r[0].t == q.t) r.push(q);
      else runs.push([q]);
    });
    let best = null;
    runs.forEach((R) => {
      const mid = R[0].t ? 34 : 22,
        down = R.reduce((a, q) => a + q.step, 0) / R.length >= mid,
        tip = down
          ? Math.max(...R.map((q) => q.y)) + 3.5 * SS
          : Math.min(...R.map((q) => q.y)) - 3.5 * SS;
      R.forEach((q) => {
        const sx = q.x + (down ? 0.6 : w1 * SS - 0.6);
        o += ln(sx, q.y, sx, tip, 1.2);
        q.sx = sx;
      });
      if (R.length > 1) {
        const x1 = R[0].sx,
          x2 = R[R.length - 1].sx,
          bh = 0.5 * SS,
          by = down ? tip - bh : tip;
        o += `<rect x="${x1 - 0.6}" y="${by}" width="${x2 - x1 + 1.2}" height="${bh}" fill="${col}"/>`;
        if (rt == 4)
          o += `<rect x="${x1 - 0.6}" y="${down ? by - 0.75 * SS : by + 0.75 * SS}" width="${x2 - x1 + 1.2}" height="${bh}" fill="${col}"/>`;
        if (!best || R.length > best.R.length) best = { R, down, tip };
      } else
        o += g(
          "flag" + (rt == 4 ? "16th" : "8th") + (down ? "Down" : "Up"),
          R[0].sx - 0.6,
          tip,
        );
    });
    if (rt == 3 && best) {
      const R = best.R,
        mx = (R[0].sx + R[R.length - 1].sx) / 2;
      o += `<text x="${mx}" y="${best.down ? best.tip + 15 : best.tip - 4}" font-size="11" font-style="italic" text-anchor="middle" fill="${col}">3</text>`;
    }
  });
  return o;
}
const SS = 9,
  GN = {
    1: "accidentalSharp",
    2: "accidentalDoubleSharp",
    0: "accidentalNatural",
    "-1": "accidentalFlat",
    "-2": "accidentalDoubleFlat",
  },
  AW = { 0: 0.67, 1: 1, 2: 1, "-1": 0.9, "-2": 1.64 };
function stp(nm, m) {
  const l = L.indexOf(nm[0]),
    a = nm.length == 1 ? 0 : (nm[1] == "#" ? 1 : -1) * (nm.length - 1),
    o = Math.floor((m - a) / 12) - 1;
  return { step: o * 7 + l, alt: a, key: l + "_" + o };
}
function score() {
  const el = $("#sc");
  if (!el) return;
  if (!P.length) {
    const col = "var(--fg)", tb = 98, bb = 188, W = 600, H = 246;
    const ln = (x1, y1, x2, y2, w) =>
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w || 1}"/>`;
    const g = (n, x, y) =>
      `<path transform="translate(${x} ${y}) scale(${SS})" d="${GL[n]}" fill="${col}"/>`;
    let o = "";
    [tb, bb].forEach(B => {
      for (let k = 0; k < 5; k++) o += ln(0, B - k * SS, W - 6, B - k * SS);
    });
    o += ln(1, tb - 4*SS, 1, bb, 1.5) + g("gClef", 8, tb - SS) + g("fClef", 8, bb - 3*SS);
    o += ln(W - 6, tb - 4*SS, W - 6, bb) + ln(W - 12, tb - 4*SS, W - 12, bb, 3);
    el.setAttribute("viewBox", `0 0 ${W} ${H}`);
    el.style.width = "100%"; el.style.maxWidth = W + "px"; el.style.height = "auto";
    el.innerHTML = o;
    return;
  }
  const u = 44,
    x0 = 40,
    tb = 98,
    bb = 188,
    col = "var(--fg)",
    NW = { noteheadWhole: 1.689, noteheadHalf: 1.18, noteheadBlack: 1.18 },
    yy = (m, s) =>
      m >= 60 ? tb - ((s - 30) * SS) / 2 : bb - ((s - 18) * SS) / 2,
    g = (n, x, y) =>
      `<path transform="translate(${x} ${y}) scale(${SS})" d="${GL[n]}" fill="${col}"/>`,
    ln = (x1, y1, x2, y2, w) =>
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w || 1}"/>`;
  const ar = $("#ap").value && !$("#fk").value,
    rt = +$("#ar").value,
    LY = [];
  if (ar) {
    let ac = {},
      b2 = -1,
      bt = 0;
    P.forEach((p, i) => {
      const nb = Math.floor(bt / 4);
      if (nb != b2) {
        ac = {};
        b2 = nb;
      }
      const c = CS[i],
        n = [V[i].b, ...V[i].u],
        cnt = Math.max(1, Math.round(p.b * rt)),
        pt = arpPat(i, n.length, cnt),
        sp = { 2: 20, 3: 16, 4: 14 }[rt],
        L1 = [];
      let r = 8;
      pt.forEach((j) => {
        const m = n[j],
          q = { m, ...stp(roleOf(c, m).n, m) };
        q.acc = q.alt != (ac[q.key] || 0);
        ac[q.key] = q.alt;
        if (q.acc) {
          q.ax = r;
          r += AW[q.alt] * SS + 3;
        }
        q.nx = r;
        r += sp;
        L1.push(q);
      });
      LY.push({ n: L1, w: r + 8 });
      bt += p.b;
    });
  }
  const phr = $("#ph").value || $("#fk").value;
  if (phr) {
    let ac = {},
      b2 = -1,
      bt = 0;
    P.forEach((p, i) => {
      const nb = Math.floor(bt / 4);
      if (nb != b2) {
        ac = {};
        b2 = nb;
      }
      const c = CS[i],
        n = [V[i].b, ...V[i].u],
        ev = evs(i, n.length, p.b),
        items = [];
      let r = 8,
        cc = 0;
      const rest = (len) => {
        while (len > 1e-6) {
          const v = [1, 0.75, 0.5, 0.25].find((x) => x <= len + 1e-6);
          items.push({
            rest: v == 1 ? "restQuarter" : v == 0.25 ? "rest16th" : "rest8th",
            dot: v == 0.75,
            d: v,
            x: r,
          });
          r += 14 + v * 14;
          len -= v;
        }
      };
      ev.forEach((e) => {
        if (e.t > cc + 1e-6) rest(e.t - cc);
        const it = prepNote(
          c,
          e.n.map((j) => n[j]),
          ac,
          e.d,
        );
        it.st = e.st;
        it.nx = r + it.need + 2;
        r = it.nx + 1.18 * SS + (e.d == 0.75 ? 8 : 0) + 6 + e.d * 22;
        items.push(it);
        cc = e.t + e.d;
      });
      if (cc < p.b - 1e-6) rest(p.b - cc);
      LY.push({ items, w: r + 10 });
      bt += p.b;
    });
  }
  const BARSPR = 8, ROW_H = 256;
  // Even bar widths: chord mode uses p.b * u exactly (no minimum); arp/phrase keeps content width
  const wd = P.map((p, i) => ar || phr ? LY[i].w : p.b * u);

  // Assign each chord to a row and compute its x within that row
  const chordRow = [], xs = [];
  const rPx = {};
  let bAcc = 0;
  P.forEach((p, i) => {
    const rIdx = Math.floor(Math.floor(bAcc / 4) / BARSPR);
    if (!(rIdx in rPx)) rPx[rIdx] = x0;
    chordRow.push(rIdx);
    xs.push(rPx[rIdx]);
    rPx[rIdx] += wd[i];
    bAcc += p.b;
  });
  const numRows = P.length ? Math.max(...chordRow) + 1 : 1;
  // Chord mode: all rows same fixed width (even bars, sheet-music style)
  const fixedRowW = (!ar && !phr) ? (x0 + BARSPR * 4 * u + 24) : null;
  const rowEndX = Array.from({ length: numRows }, (_, r) => fixedRowW || ((rPx[r] || x0) + 24));
  const W = Math.max(...rowEndX);
  const TOTAL_H = (numRows - 1) * ROW_H + 246;

  // Per-row SVG buffers
  const rowO = Array.from({ length: numRows }, () => "");

  // Draw staff, clef and end barline for each row
  for (let r = 0; r < numRows; r++) {
    const rw = rowEndX[r];
    [tb, bb].forEach((B) => {
      for (let k = 0; k < 5; k++)
        rowO[r] += ln(0, B - k * SS, rw - 6, B - k * SS);
    });
    rowO[r] +=
      ln(1, tb - 4 * SS, 1, bb, 1.5) +
      g("gClef", 8, tb - SS) +
      g("fClef", 8, bb - 3 * SS);
    if (r < numRows - 1)
      rowO[r] += ln(rw - 6, tb - 4 * SS, rw - 6, bb);
    else
      rowO[r] +=
        ln(rw - 12, tb - 4 * SS, rw - 12, bb) +
        ln(rw - 7, tb - 4 * SS, rw - 7, bb, 3);
  }

  // Draw internal barlines (at every 4-beat boundary that is not a row start)
  bAcc = 0;
  P.forEach((p, i) => {
    const beatInRow = bAcc - chordRow[i] * BARSPR * 4;
    if (bAcc > 0 && bAcc % 4 == 0 && beatInRow > 0)
      rowO[chordRow[i]] += ln(xs[i] - 3, tb - 4 * SS, xs[i] - 3, bb);
    bAcc += p.b;
  });

  // Draw chords into their row buffer
  let b = 0, acc = {}, bar = -1;
  P.forEach((p, i) => {
    const r = chordRow[i],
      cx = xs[i],
      c = CS[i],
      v = V[i],
      nb = Math.floor(b / 4);
    if (nb != bar) { acc = {}; bar = nb; }
    if (i == cur)
      rowO[r] += `<rect x="${cx}" y="6" width="${wd[i]}" height="${bb + 34}" fill="var(--line)" opacity=".6"/>`;
    if (phr) {
      rowO[r] +=
        phraseSvg(LY[i].items, cx, g, ln, yy, tb, bb, col) +
        `<text x="${cx + 4}" y="30" font-size="17" font-weight="600" fill="${col}">${disp(p.s)}</text>`;
      b += p.b;
      return;
    }
    if (ar) {
      rowO[r] +=
        arpSvg(LY[i].n, cx, rt, g, ln, yy, tb, bb, col) +
        `<text x="${cx + 4}" y="30" font-size="17" font-weight="600" fill="${col}">${disp(p.s)}</text>`;
      b += p.b;
      return;
    }
    const bs = p.b,
      nh =
        bs == 2 || bs == 3
          ? "noteheadHalf"
          : bs == 1
            ? "noteheadBlack"
            : "noteheadWhole",
      stem = bs >= 1 && bs < 4,
      w1 = NW[nh],
      nx = cx + 42;
    const ns = [v.b, ...v.u]
        .map((m) => ({ m, ...stp(roleOf(c, m).n, m) }))
        .sort((a, b) => a.step - b.step || a.m - b.m),
      grp = [ns.filter((n) => n.m < 60), ns.filter((n) => n.m >= 60)];
    grp.forEach((G, gi) => {
      if (!G.length) return;
      const mean = G.reduce((a, n) => a + n.step, 0) / G.length;
      G.down = mean >= (gi ? 34 : 22);
      G.forEach((n, k) => {
        n.dis = k > 0 && n.step - G[k - 1].step <= 1 && !G[k - 1].dis;
        n.x = nx + (n.dis ? (stem && G.down ? -1 : 1) * w1 * SS : 0);
        n.y = yy(n.m, n.step);
      });
    });
    const lx = Math.min(...ns.map((n) => n.x)),
      rx = Math.max(...ns.map((n) => n.x)) + w1 * SS;
    const led = (a, bot) => {
      const S = new Set();
      a.forEach((s) => {
        if (s < bot) for (let l = bot - 2; l >= s; l -= 2) S.add(l);
        if (s > bot + 8) for (let l = bot + 10; l <= s; l += 2) S.add(l);
      });
      return S;
    };
    led(grp[1].map((n) => n.step), 30).forEach(
      (l) => (rowO[r] += ln(lx - 5, tb - ((l - 30) * SS) / 2, rx + 5, tb - ((l - 30) * SS) / 2)),
    );
    led(grp[0].map((n) => n.step), 18).forEach(
      (l) => (rowO[r] += ln(lx - 5, bb - ((l - 18) * SS) / 2, rx + 5, bb - ((l - 18) * SS) / 2)),
    );
    const an = ns
        .filter((n) => n.alt != (acc[n.key] || 0))
        .sort((a, b) => b.step - a.step),
      cols = [];
    an.forEach((n) => {
      let k = cols.findIndex((s) => s - n.step >= 6);
      if (k < 0) { k = cols.length; cols.push(n.step); }
      else cols[k] = n.step;
      rowO[r] += g(GN[n.alt], lx - 4 - k * 13 - AW[n.alt] * SS, n.y);
    });
    ns.forEach((n) => (acc[n.key] = n.alt));
    ns.forEach((n) => {
      rowO[r] += g(nh, n.x, n.y);
      if (bs == 3)
        rowO[r] += `<circle cx="${n.x + (w1 + 0.45) * SS}" cy="${n.y - (n.step % 2 == 0 ? SS / 2 : 0)}" r="1.5" fill="${col}"/>`;
    });
    if (stem)
      grp.forEach((G) => {
        if (!G.length) return;
        const hi = G[G.length - 1], lo = G[0];
        if (!G.down) {
          const sx = nx + w1 * SS - 0.6;
          rowO[r] += ln(sx, lo.y, sx, hi.y - 3.5 * SS, 1.2);
        } else {
          const sx = nx + 0.6;
          rowO[r] += ln(sx, hi.y, sx, lo.y + 3.5 * SS, 1.2);
        }
      });
    rowO[r] += `<text x="${cx + 4}" y="30" font-size="17" font-weight="600" fill="${col}">${disp(p.s)}</text>`;
    b += p.b;
  });

  // Combine rows with vertical offset transforms
  const o = rowO.map((s, r) => `<g transform="translate(0,${r * ROW_H})">${s}</g>`).join("");
  el.setAttribute("viewBox", `0 0 ${W} ${TOTAL_H}`);
  el.style.width = "100%";
  el.style.maxWidth = W + "px";
  el.style.height = "auto";
  el.innerHTML = o;
}
let SQ = null;
const SK = "jhe:doc",
  SV = "jhe:saves",
  esc = (t) =>
    String(t).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );
function gstate() {
  return {
    app: "jazz-harmony-engine",
    v: 2,
    doc: P.map((p) => ({ s: p.s, b: p.b, k: !!p.k })),
    gen: {
      key: $("#gk").value,
      bars: +$("#gb").value,
      temp: +$("#gt").value,
      seed: Math.max(1, Math.floor(+$("#sd").value) || 1),
    },
    vel: {
      f: +($("#nv")?.value ?? 1.85),
      lo: +($("#nvlo")?.value ?? 0.85),
      hi: +($("#nvhi")?.value ?? 1.15),
    },
    ui: {
      re: $("#re").getAttribute("aria-pressed") === "true", fr: +$("#fr").value, fz: +$("#fz").value,
      de: $("#de").getAttribute("aria-pressed") === "true", fd: +$("#fd").value, ff: +$("#ff").value, ft: $("#ft").value,
      ce: $("#ce").getAttribute("aria-pressed") === "true", fc: +$("#fc").value, fa: +$("#fa").value, fe: +$("#fe").value,
      kon: $("#kon").getAttribute("aria-pressed") === "true", kth: +$("#kth").value, kkn: +$("#kkn").value,
      krt: +$("#krt").value, kat: +$("#kat").value, krl: +$("#krl").value,
      eqOn: $("#eq-on").getAttribute("aria-pressed") === "true",
      eq: [0,1,2,3,4,5,6,7].map((i) => +$("#eq"+i).value),
      fv: +$("#fv").value,
      src: $("#src").value, in: +$("#in").value, vt: $("#vt").value,
      ea: +$("#ea").value, ed: +$("#ed").value, es: +$("#es").value, ey: +$("#ey").value,
      bpm: +$("#bpm").value, lp: $("#lp").checked, rl: $("#rl").checked,
      ap2: $("#ap2").value, ar: $("#ar").value, pdn: $("#pdn").value, fk2: $("#fk2").value,
      pm: document.querySelector("[data-pm][aria-checked='true']")?.dataset.pm || "chords",
      rephrase: document.getElementById("rephrase")?.getAttribute("aria-checked") === "true",
      nt: $("#nt").value, lb: $("#lb").checked,
      title: $("#sn")?.value || "",
    },
  };
}
function gapply(s) {
  if (!s || s.app != "jazz-harmony-engine")
    throw Error("This is not a Harmony Explorer save.");
  const g = s.gen || s;
  if (
    !KEYS.includes(g.key) ||
    ![4, 8].includes(+g.bars) ||
    !(+g.temp >= 0 && +g.temp <= 3)
  )
    throw Error("This save has values the generator does not support.");
  let doc = Array.isArray(s.doc)
    ? s.doc.map((x) => ({ s: x && x.s, b: +(x && x.b), k: !!(x && x.k) }))
    : Array.isArray(s.prog)
      ? s.prog.map((x, i) => ({ s: x, b: 4, k: !!(s.locks && s.locks[i]) }))
      : [];
  if (
    doc.length > 128 ||
    doc.some((x) => {
      try {
        parse(x.s);
        return ![1, 2, 3, 4].includes(x.b);
      } catch (e) {
        return true;
      }
    })
  )
    throw Error("This save contains chords or lengths the app cannot read.");
  $("#gk").value = g.key;
  $("#gb").value = +g.bars;
  $("#gt").value = Math.round(+g.temp);
  $("#sd").value = Math.max(1, Math.floor(+g.seed) || 1);
  if (s.vel) {
    if ($("#nv") && s.vel.f) $("#nv").value = +s.vel.f;
    if ($("#nvlo") && s.vel.lo) $("#nvlo").value = +s.vel.lo;
    if ($("#nvhi") && s.vel.hi) $("#nvhi").value = +s.vel.hi;
  }
  if (s.ui) {
    const u = s.ui;
    const sv = (id, v) => { if (v !== undefined) { const e = document.getElementById(id); if (e) e.value = v; } };
    const sc = (id, v) => { if (v === undefined) return; const e = document.getElementById(id); if (!e) return; if (e.tagName === "BUTTON") e.setAttribute("aria-pressed", String(!!v)); else e.checked = !!v; };
    sc("re", u.re); sv("fr", u.fr); sv("fz", u.fz);
    sc("de", u.de); sv("fd", u.fd); sv("ff", u.ff); sv("ft", u.ft);
    sc("ce", u.ce); sv("fc", u.fc); sv("fa", u.fa); sv("fe", u.fe);
    sc("kon", u.kon); sv("kth", u.kth); sv("kkn", u.kkn);
    sv("krt", u.krt); sv("kat", u.kat); sv("krl", u.krl);
    sc("eq-on", u.eqOn !== undefined ? u.eqOn : true);
    if (Array.isArray(u.eq)) u.eq.forEach((v, i) => sv("eq" + i, v));
    sv("fv", u.fv);
    sv("src", u.src); sv("in", u.in); sv("vt", u.vt);
    sv("ea", u.ea); sv("ed", u.ed); sv("es", u.es); sv("ey", u.ey);
    sv("bpm", u.bpm); sc("rl", u.rl);
    sv("ap2", u.ap2); sv("ar", u.ar); sv("pdn", u.pdn); sv("fk2", u.fk2);
    sc("lb", u.lb); sv("nt", u.nt); sv("sn", u.title);
    if (u.lp !== undefined) {
      sc("lp", u.lp);
      const lpb = document.getElementById("lpb");
      if (lpb) lpb.setAttribute("aria-pressed", String(!!u.lp));
    }
    if (u.rephrase !== undefined) {
      const rpb = document.getElementById("rephrase");
      if (rpb) rpb.setAttribute("aria-checked", String(!!u.rephrase));
    }
    if (u.pm) document.querySelector('[data-pm="' + u.pm + '"]')?.click();
  }
  setProg(
    doc.map((x) => x.s),
    doc.map((x) => x.b),
    doc.map((x) => x.k),
  );
  gsave();
}
function gsave() {
  try {
    localStorage.setItem(SK, JSON.stringify(gstate()));
  } catch (e) {}
}
function saves() {
  try {
    return JSON.parse(localStorage.getItem(SV) || "[]");
  } catch (e) {
    return [];
  }
}
function note(m) {
  $("#ss").textContent = m;
}
function renderSaves() {
  const a = saves();
  $("#sl").innerHTML = a.length
    ? a
        .map((x, i) => {
          const g = x.state.gen || x.state,
            ch = x.state.doc ? x.state.doc.map((d) => d.s) : x.state.prog || [];
          return `<div class="wi r" style="justify-content:space-between"><div><b>${esc(x.name)}</b><div class="m">${esc(g.key)} · ${esc(g.bars)} bars · temperature ${esc(g.temp)} · seed ${esc(g.seed)}${ch.length ? " · " + esc(ch.join(" | ")) : ""}</div></div><div class="g"><button data-sl="${i}">Load</button><button data-sd="${i}">Delete</button></div></div>`;
        })
        .join("")
    : '<p class="m">No named saves yet.</p>';
}
function seqGrid() {
  const el = $("#sq");
  if (!el) return;
  if (!P.length) {
    const lw = 54, sw = 13, hh = 34, beats = 32, W = lw + beats * sw + 16, H = 50;
    const ln = (x1, y1, x2, y2, col, w) =>
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w || 1}"/>`;
    let o = ln(lw, hh, lw + beats * sw, hh, "var(--line)") +
            ln(lw, hh + 16, lw + beats * sw, hh + 16, "var(--line)");
    for (let k = 0; k <= beats; k++)
      o += ln(lw + k * sw, hh, lw + k * sw, hh + 16,
        k % 16 === 0 ? "var(--fg)" : k % 4 === 0 ? "var(--bd)" : "var(--line)",
        k % 16 === 0 ? 1.4 : 1);
    el.setAttribute("viewBox", `0 0 ${W} ${H}`);
    el.style.width = "100%"; el.style.maxWidth = W + "px"; el.style.height = "auto";
    el.innerHTML = o; SQ = null; return;
  }
  const sw = 13,
    rh = 17,
    lw = 54,
    hh = 34,
    rt = +$("#ar").value,
    ar = $("#ap").value && !$("#fk").value,
    ph = $("#ph").value,
    ev = [],
    rows = new Map(),
    st = [];
  let s0 = 0;
  P.forEach((p, i) => {
    const c = CS[i],
      n = [V[i].b, ...V[i].u],
      cnt = Math.max(1, Math.round(p.b * 4)),
      add = (m, a, b, o) => {
        const r = roleOf(c, m),
          q = stp(r.n, m);
        if (!rows.has(m)) rows.set(m, r.n + (Math.floor((m - q.alt) / 12) - 1));
        ev.push({ m, a, b, r: r.r, o: o || 1 });
      };
    const E = evs(i, n.length, p.b);
    if (E) {
      E.forEach((e) =>
        e.n.forEach((j) =>
          add(n[j], s0 + e.t * 4, s0 + (e.t + e.d) * 4, e.acc),
        ),
      );
    } else if (ar) {
      const k = Math.max(1, Math.round(p.b * rt)),
        pt = arpPat(i, n.length, k),
        d = 4 / rt;
      pt.forEach((j, x) => add(n[j], s0 + x * d, s0 + (x + 1) * d));
    } else n.forEach((m) => add(m, s0, s0 + cnt));
    st.push(s0);
    s0 += cnt;
  });
  const ms = [...rows.keys()].sort((a, b) => b - a);
  const BARSPR_SQ = 8;
  const UPR = BARSPR_SQ * 16; // sixteenth-note units per row
  const numR = Math.max(1, Math.ceil(s0 / UPR));
  const rowH = hh + ms.length * rh + 8;
  const GAP = 20;
  const STRIDE = rowH + GAP;
  const rowW = lw + UPR * sw + 16;
  const X = (k) => lw + k * sw; // x within a row
  const rowBufs = Array.from({ length: numR }, () => "");

  // Per-row: pitch labels, background shading, grid lines
  for (let r = 0; r < numR; r++) {
    const rStart = r * UPR;
    const rEnd = Math.min(s0, rStart + UPR);
    const rW = X(rEnd - rStart) + 16;
    ms.forEach((m, k) => {
      if ([1, 3, 6, 8, 10].includes(m % 12))
        rowBufs[r] += `<rect x="${lw}" y="${hh + k * rh}" width="${(rEnd - rStart) * sw}" height="${rh}" fill="var(--line)" opacity=".5"/>`;
      rowBufs[r] += `<text x="${lw - 8}" y="${hh + k * rh + rh / 2 + 4}" font-size="11" text-anchor="end" fill="var(--mut)">${rows.get(m)}</text>`;
    });
    for (let k = 0; k <= ms.length; k++)
      rowBufs[r] += `<line x1="${lw}" x2="${rW}" y1="${hh + k * rh}" y2="${hh + k * rh}" stroke="var(--line)"/>`;
    for (let k = rStart; k <= rEnd; k++) {
      const kx = k - rStart;
      rowBufs[r] += `<line x1="${X(kx)}" x2="${X(kx)}" y1="${hh}" y2="${rowH - 8}" stroke="${k % 16 == 0 ? "var(--fg)" : k % 4 == 0 ? "var(--bd)" : "var(--line)"}" stroke-width="${k % 16 == 0 ? 1.4 : 1}"/>`;
    }
  }

  // Chord highlights and labels
  P.forEach((p, i) => {
    const r = Math.floor(st[i] / UPR);
    const xInR = st[i] - r * UPR;
    if (i == cur)
      rowBufs[r] += `<rect x="${X(xInR)}" y="0" width="${p.b * 4 * sw}" height="${rowH}" fill="var(--line)" opacity=".55"/>`;
    rowBufs[r] += `<text x="${X(xInR) + 4}" y="20" font-size="14" font-weight="600" fill="var(--fg)">${disp(p.s)}</text>`;
  });

  // Note events (split across rows if needed)
  ev.forEach((e) => {
    const rA = Math.floor(e.a / UPR);
    const rB = Math.min(numR - 1, Math.floor((e.b - 0.001) / UPR));
    const ky = hh + ms.indexOf(e.m) * rh + 2;
    if (rA === rB) {
      const xA = X(e.a - rA * UPR), xB = X(e.b - rA * UPR);
      rowBufs[rA] += `<rect x="${xA + 1}" y="${ky}" width="${Math.max(3, xB - xA - 2)}" height="${rh - 4}" fill="var(--${e.r})" opacity="${e.o}"/>`;
    } else {
      const xA = X(e.a - rA * UPR), xEndA = X(UPR);
      rowBufs[rA] += `<rect x="${xA + 1}" y="${ky}" width="${Math.max(3, xEndA - xA - 2)}" height="${rh - 4}" fill="var(--${e.r})" opacity="${e.o}"/>`;
      const xB = X(e.b - rB * UPR);
      rowBufs[rB] += `<rect x="${lw + 1}" y="${ky}" width="${Math.max(3, xB - lw - 2)}" height="${rh - 4}" fill="var(--${e.r})" opacity="${e.o}"/>`;
    }
  });

  // Combine rows; playhead as absolute top-level element
  const curSt = st[Math.min(cur, st.length - 1)] || 0;
  const hRow = Math.floor(curSt / UPR);
  const hX = X(curSt - hRow * UPR);
  const hY1 = hRow * STRIDE + hh - 6, hY2 = hRow * STRIDE + rowH - 8;
  const combined =
    rowBufs.map((b, r) => `<g transform="translate(0,${r * STRIDE})">${b}</g>`).join("") +
    `<line id="sqh" x1="${hX}" x2="${hX}" y1="${hY1}" y2="${hY2}" stroke="var(--acc)" stroke-width="2"/>`;
  SQ = { lw, sw, n: s0, st, UPR, STRIDE, hh, rowH };
  el.setAttribute("viewBox", `0 0 ${rowW} ${numR * STRIDE}`);
  el.style.width = "100%";
  el.style.maxWidth = rowW + "px";
  el.style.height = "auto";
  el.innerHTML = combined;
}
function sqHead(i, dt) {
  const h = document.getElementById("sqh");
  if (!h || !SQ || i >= SQ.st.length || !P[i]) return;
  const absU = SQ.st[i] + Math.min(dt / (60 / +$("#bpm").value / 4), P[i].b * 4);
  const r = Math.floor(absU / SQ.UPR);
  const x = SQ.lw + (absU - r * SQ.UPR) * SQ.sw;
  const y1 = r * SQ.STRIDE + SQ.hh - 6;
  const y2 = r * SQ.STRIDE + SQ.rowH - 8;
  h.setAttribute("x1", x); h.setAttribute("x2", x);
  h.setAttribute("y1", y1); h.setAttribute("y2", y2);
}
let PV = null;
function previewChord(sym) {
  const c = parse(sym),
    v = lead([c], $("#vt").value)[0];
  PV = { c, v, s: sym };
  draw(c, v);
  $("#cn").textContent = disp(sym);
  $("#info").innerHTML = c.T.map(
    (t) => `<span class="tn"><b>${tn(c, t)}</b> ${lab(t)}</span>`,
  ).join("");
  dict(c, v, sym);
  guitar(c);
  $("#ddl").textContent = "Previewing. Your progression is unchanged.";
  $("#pvn").hidden = false;
}
const HI = [],
  RO = [],
  snap = () => ({ d: P.map((p) => ({ s: p.s, b: p.b, k: !!p.k })), cur });
function updUR() {
  const u = $("#undo"),
    r = $("#redo");
  if (u) u.disabled = !HI.length;
  if (r) r.disabled = !RO.length;
}
function pushHist() {
  if (!P.length) return;
  HI.push(snap());
  if (HI.length > 60) HI.shift();
  RO.length = 0;
  updUR();
}
function undo() {
  if (!HI.length) return;
  RO.push(snap());
  const h = HI.pop();
  setProg(
    h.d.map((x) => x.s),
    h.d.map((x) => x.b),
    h.d.map((x) => x.k),
    { noHist: 1, cur: h.cur },
  );
  updUR();
}
function redo() {
  if (!RO.length) return;
  HI.push(snap());
  const h = RO.pop();
  setProg(
    h.d.map((x) => x.s),
    h.d.map((x) => x.b),
    h.d.map((x) => x.k),
    { noHist: 1, cur: h.cur },
  );
  updUR();
}
const D = () => ({
    s: P.map((p) => p.s),
    b: P.map((p) => p.b),
    k: P.map((p) => p.k),
  }),
  apply = (d, c) => setProg(d.s, d.b, d.k, { cur: c });
const FL = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"],
  SH = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
function trs(sym, n) {
  const t = sym.trim().replace(/♯/g, "#").replace(/♭/g, "b"),
    r = pRoot(t);
  if (!r) return sym;
  const L = /#/.test(t.slice(0, r.len)) ? SH : FL;
  let rest = t.slice(r.len),
    bass = "";
  const sl = rest.indexOf("/");
  if (sl >= 0) {
    const bs = rest.slice(sl + 1),
      b = pRoot(bs);
    if (b) {
      bass =
        "/" +
        (/#/.test(bs.slice(0, b.len)) ? SH : FL)[(b.pc + n + 120) % 12] +
        bs.slice(b.len);
    }
    rest = rest.slice(0, sl);
  }
  return L[(r.pc + n + 120) % 12] + rest + bass;
}
function edSync() {}
function toggleKeep(i) {
  pushHist();
  P[i].k = !P[i].k;
  chart();
  edSync();
  gsave();
}
function loadDoc() {
  let ok = 0;
  try {
    const r = localStorage.getItem(SK) || localStorage.getItem("jhe:generator");
    if (r) {
      gapply(JSON.parse(r));
      ok = 1;
      if (P.length) note("Restored your last session.");
    }
  } catch (e) {}
  if (!ok) {
    try {
      const r = JSON.parse(localStorage.getItem("jhe:prog") || "null");
      if (
        r &&
        Array.isArray(r.s) &&
        Array.isArray(r.b) &&
        r.s.length &&
        r.s.length == r.b.length &&
        r.s.length <= 32 &&
        r.b.every((x) => [1, 2, 3, 4].includes(x))
      ) {
        r.s.forEach(parse);
        setProg(r.s, r.b, [], { noHist: 1 });
        ok = 1;
      }
    } catch (e) {}
  }
  if (!ok) setProg(["Dm7", "G7", "Cmaj7"], [2, 2, 4], [], { noHist: 1 });
  renderSaves();
  genAnalysis();
  updUR();
}
const dsemi = (dg) => {
  const m = dg.match(/^([b#]?)([IV]+)$/),
    n = RN[m[2]];
  return (
    (((NP[n - 1] + (m[1] == "b" ? -1 : m[1] == "#" ? 1 : 0)) % 12) + 12) % 12
  );
};
function famOK(suf, c) {
  const L = new Set(c.T.map(lab)),
    h = (x) => L.has(x),
    m7 = h("b7"),
    M7 = h("7");
  switch (suf) {
    case "m7":
      return h("b3") && m7 && h("5");
    case "7":
      return h("3") && m7;
    case "maj7":
      return h("3") && M7;
    case "m7b5":
      return h("b3") && h("b5") && m7;
    case "7b9":
      return h("3") && m7 && h("b9");
    case "m6":
      return h("b3") && h("6") && !m7 && !M7;
    case "m":
      return h("b3") && L.size == 3 && h("5");
    case "mmaj7":
      return h("b3") && M7;
  }
  return false;
}
function findPatterns(syms0, circ) {
  const mx = Math.max(...WIKI.map((w) => w.s.length)),
    syms = circ ? syms0.concat(syms0.slice(0, mx - 1)) : syms0,
    cs = syms.map((x) => {
      try {
        return parse(x);
      } catch (e) {
        return null;
      }
    }),
    out = [];
  WIKI.forEach((w, wi) => {
    const n = w.s.length;
    for (let i = 0; i + n <= cs.length && i < syms0.length; i++) {
      const c0 = cs[i];
      if (!c0) continue;
      const t = (((c0.root.pc - dsemi(w.s[0][0])) % 12) + 12) % 12;
      let ok = true;
      for (let k = 0; k < n && ok; k++) {
        const c = cs[i + k];
        ok =
          !!c &&
          c.root.pc == (t + dsemi(w.s[k][0])) % 12 &&
          famOK(w.s[k][1], c);
      }
      if (ok) {
        const ti = w.s.findIndex((x) => x[0] == "I"),
          r = ti >= 0 ? cs[i + ti].root : null;
        out.push({
          wi,
          from: i,
          to: i + n - 1,
          wrap: i + n > syms0.length,
          tonic: r ? spell(r.li, r.pc) : "",
          syms: syms.slice(i, i + n),
        });
      }
    }
  });
  return out.sort((a, b) => a.from - b.from || b.to - a.to);
}
function genAnalysis() {
  const el = $("#gan");
  if (!el) return;
  const GP = P.map((p) => p.s);
  if (!GP.length) {
    el.innerHTML = "";
    return;
  }
  const f = findPatterns(GP, true),
    N = GP.length;
  if (!f.length) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML =
    '<h3 style="margin:22px 0 6px">Wiki patterns found in your progression <button class="tip" data-tip="Patterns are matched by chord roots and chord types, in any key, and only exact matches are listed. The generator ends on V so that a loop returns to the first chord, so matches that wrap around the loop are included.">i</button></h3>' +
    f
      .map(
        (x) =>
          `<div class="wi"><div class="r"><b>${WIKI[x.wi].t}</b>${x.tonic ? `<span class="bd">in ${esc(x.tonic)}</span>` : ""}<span class="bd">chord${x.from == x.to ? " " + (x.from + 1) : "s " + (x.from + 1) + "–" + ((x.to % N) + 1)}</span>${x.wrap ? '<span class="bd">wraps around the loop</span>' : ""}<button data-goto="${x.wi}">Show in wiki</button></div><p class="m">${x.syms.map((y) => esc(disp(y))).join(" | ")}</p><p>${WIKI[x.wi].d}</p></div>`,
      )
      .join("");
}
const GT = [40, 45, 50, 55, 59, 64],
  GM = {};
function gtrEval(cur, wt, bp) {
  const so = [];
  cur.forEach((f, i) => {
    if (f !== null) so.push({ i, f, pc: (GT[i] + f) % 12 });
  });
  if (so.length < 3) return -1e9;
  let pen = 0;
  const fr = so.filter((x) => x.f > 0);
  if (fr.length) {
    const m = Math.min(...fr.map((x) => x.f)),
      atM = fr.filter((x) => x.f == m),
      bar = atM.length >= 2,
      fingers = (bar ? 1 : atM.length) + fr.filter((x) => x.f > m).length;
    if (fingers > 4) return -1e9;
    if (bar) {
      const l = Math.min(...atM.map((x) => x.i)),
        h = Math.max(...atM.map((x) => x.i));
      for (let i = l; i <= h; i++)
        if (cur[i] === null || cur[i] < m) return -1e9;
    }
    pen -=
      0.25 * m + 0.45 * (Math.max(...fr.map((x) => x.f)) - m) + 0.2 * fingers;
  }
  const lo = so[0].i,
    hi = so[so.length - 1].i;
  pen -= 7 * cur.slice(lo, hi + 1).filter((f) => f === null).length;
  pen += so.filter((x) => x.f == 0).length * 0.3;
  const seen = new Set();
  let cov = 0;
  so.forEach((x) => {
    if (!seen.has(x.pc)) {
      seen.add(x.pc);
      cov += wt[x.pc];
    }
  });
  return pen + (so[0].pc == bp ? 0 : -12) + cov + so.length * 0.3;
}
function gtrVoice(c) {
  const key =
    c.root.pc +
    "|" +
    (c.bass ? c.bass.pc : "") +
    "|" +
    c.T.map((t) => t.d + ":" + t.x).join(",");
  if (key in GM) return GM[key];
  const bp = c.bass ? c.bass.pc : c.root.pc,
    wt = {};
  c.T.forEach((t) => {
    const pc = (c.root.pc + t.x) % 12,
      d = t.d;
    wt[pc] = Math.max(
      wt[pc] || 0,
      d == 1 || [2, 3, 4, 7].includes(d)
        ? 10
        : d == 6
          ? 8
          : d == 5 && t.x == 7
            ? 1
            : 4,
    );
  });
  wt[bp] = Math.max(wt[bp] || 0, 10);
  let best = null,
    bs = -1e8;
  for (let p = 0; p <= 10; p++) {
    const lo = Math.max(1, p),
      hi = p + 3,
      fl = [];
    if (p <= 4) fl.push(0);
    for (let f = lo; f <= hi; f++) fl.push(f);
    const opts = GT.map((b) => [
        null,
        ...fl.filter((f) => wt[(b + f) % 12] !== undefined),
      ]),
      cur = Array(6).fill(null);
    (function rec(i) {
      if (i == 6) {
        const r = gtrEval(cur, wt, bp);
        if (r > bs) {
          bs = r;
          best = cur.slice();
        }
        return;
      }
      for (const f of opts[i]) {
        cur[i] = f;
        rec(i + 1);
      }
    })(0);
  }
  return (GM[key] = best);
}
function guitar(c) {
  const el = $("#gtr");
  if (!el) return;
  const v = c ? gtrVoice(c) : null,
    Y = (i) => 34 + (5 - i) * 28,
    on = $("#lb").checked,
    tx = (x, y, t, sz, col, a, ex) =>
      `<text x="${x}" y="${y}" font-size="${sz}" fill="${col}" text-anchor="${a || "start"}" ${ex || ""}>${t}</text>`;
  let o =
    tx(50, 14, "Tab", 12, "var(--mut)", "start", 'font-weight="600"') +
    tx(246, 14, "Fretboard", 12, "var(--mut)", "start", 'font-weight="600"');
  ["E", "A", "D", "G", "B", "e"].forEach(
    (n, i) =>
      (o +=
        tx(34, Y(i) + 4, n, 12, "var(--mut)", "end") +
        `<line x1="50" x2="210" y1="${Y(i)}" y2="${Y(i)}" stroke="var(--bd)"/>`),
  );
  const fr = v ? v.filter((f) => f > 0) : [],
    minF = fr.length ? Math.min(...fr) : 1,
    maxF = fr.length ? Math.max(...fr) : 1,
    st = maxF <= 5 ? 1 : minF,
    N = Math.max(5, maxF - st + 1),
    cw = 62,
    bx0 = 272,
    bx1 = bx0 + N * cw;
  for (let i = 0; i < 6; i++)
    o += `<line x1="${bx0}" x2="${bx1}" y1="${Y(i)}" y2="${Y(i)}" stroke="var(--bd)"/>`;
  for (let k = 0; k <= N; k++) {
    const nut = k == 0 && st == 1;
    o += `<line x1="${bx0 + k * cw}" x2="${bx0 + k * cw}" y1="${Y(5)}" y2="${Y(0)}" stroke="${nut ? "var(--fg)" : "var(--bd)"}" stroke-width="${nut ? 4 : 1}"/>`;
  }
  for (let k = 0; k < N; k++)
    o += tx(
      bx0 + k * cw + cw / 2,
      Y(0) + 24,
      st + k,
      11,
      "var(--mut)",
      "middle",
    );
  if (v)
    v.forEach((f, i) => {
      if (f === null) {
        o +=
          tx(112, Y(i) + 5, "×", 15, "var(--mut)", "middle") +
          tx(bx0 - 16, Y(i) + 5, "×", 15, "var(--mut)", "middle");
        return;
      }
      const r = roleOf(c, GT[i] + f);
      o +=
        `<circle cx="112" cy="${Y(i)}" r="12" fill="var(--${r.r})"/>` +
        tx(112, Y(i) + 5, f, 15, "var(--on)", "middle", 'font-weight="600"');
      if (on) o += tx(134, Y(i) + 4, r.n, 12, "var(--mut)");
      if (f == 0)
        o += `<circle cx="${bx0 - 16}" cy="${Y(i)}" r="8" fill="none" stroke="var(--${r.r})" stroke-width="2.5"/>`;
      else {
        const x = bx0 + (f - st + 0.5) * cw;
        o += `<circle cx="${x}" cy="${Y(i)}" r="12" fill="var(--${r.r})"/>`;
        if (on)
          o += tx(
            x,
            Y(i) + 4,
            r.l,
            11,
            "var(--on)",
            "middle",
            'font-weight="600"',
          );
      }
    });
  el.innerHTML = o;
  const gtxEl = $("#gtx");
  if (gtxEl) gtxEl.textContent = !c ? "" : v
    ? "Frets, low E to high e: " + v.map((f) => (f === null ? "x" : f)).join(" ") + "."
    : "No simple guitar voicing was found for this chord.";
}
let P = [],
  CS = [],
  V = [],
  cur = 0,
  mode = "p1",
  LK = [];
function setProg(syms, beats, kept, opt) {
  opt = opt || {};
  if (!opt.noHist) pushHist();
  RP = {};
  const cs = syms.map(parse);
  CS = cs;
  P = syms.map((x, i) => ({ s: x, b: beats[i], k: !!(kept && kept[i]) }));
  V = lead(cs, $("#vt").value);
  cur = P.length ? Math.max(0, Math.min(opt.cur || 0, P.length - 1)) : 0;
  show(cur);
  updUR();
  if (!$("#p3").hidden) genAnalysis();
  gsave();
}
function chart() {
  const bx = $("#chartb");
  bx.innerHTML = P.map(
    (p, i) =>
      `<button class="bcell${i == cur ? " cur" : ""}${p.k ? " kept" : ""}" data-i="${i}" draggable="true" aria-label="Chord ${i + 1}: ${disp(p.s)}, ${p.b} beat${p.b > 1 ? "s" : ""}${p.k ? ", kept" : ""}"><span class="bcell-name">${disp(p.s)}</span><span class="bcell-b" data-beats="${i}" title="Click to change beat count">${p.b} beat${p.b > 1 ? "s" : ""}</span><span class="bcell-x" data-del="${i}" aria-label="Remove chord">×</span><span class="bcell-lock${p.k ? " locked" : ""}" data-lock="${i}" role="button" aria-pressed="${p.k ? "true" : "false"}" title="${p.k ? "Release" : "Keep"}">Keep</span></button>`,
  ).join("");
  requestAnimationFrame(() => {
    const cc = bx.querySelector(".cur");
    if (cc)
      bx.scrollLeft = Math.max(
        0,
        cc.offsetLeft - bx.clientWidth / 2 + cc.offsetWidth / 2,
      );
  });
}
function delChord(i) {
  if (P.length < 2) return;
  const d = D();
  ["s", "b", "k"].forEach((x) => d[x].splice(i, 1));
  apply(d, Math.min(i, d.s.length - 1));
}
function show(i) {
  cur = i;
  PV = null;
  $("#pvn").hidden = true;
  if (!P.length) {
    chart();
    $("#cn").textContent = "";
    $("#info").innerHTML = "";
    draw(null, null);
    guitar(null);
    score();
    seqGrid();
    return;
  }
  const c = CS[i];
  draw(c, V[i]);
  chart();
  $("#cn").textContent = disp(P[i].s);
  if (!$("#p1").hidden) {
    dict(c, V[i], P[i].s);
    $("#ddl").textContent = "Showing the current chord of your progression.";
  }
  const csEl = $("#cs");
  if (csEl && csEl !== document.activeElement) {
    csEl.value = P[i].s;
    if (typeof syncCD === "function") syncCD();
  }
  score();
  seqGrid();
  guitar(c);
  edSync();
  $("#info").innerHTML = c.T.map(
    (t) => `<span class="tn"><b>${tn(c, t)}</b> ${lab(t)}</span>`,
  ).join("");
}

// ── Progression wiki ────────────────────────────────────────────────────────
const WIKI = [
  {
    t: "Major ii–V–I",
    rn: "iim7 – V7 – Imaj7",
    s: [
      ["II", "m7", 2, "iim7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
      ["I", "maj7", 4, "Imaj7", "Tonic"],
    ],
    d: "The basic cadence of jazz harmony: a minor seventh chord on the second degree moves to a dominant seventh, which resolves to the tonic.",
    vl: "Guide tones: the seventh of the ii chord falls by a half step to the third of the V chord, and the seventh of the V chord falls by a half step to the third of the tonic chord.",
    ex: "Examples to verify: Autumn Leaves, All the Things You Are.",
    links: [
      { t: "▶ Autumn Leaves – Miles Davis/Cannonball", u: "https://www.youtube.com/results?search_query=Autumn+Leaves+Miles+Davis+Cannonball+Adderley+1958" },
      { t: "▶ All the Things You Are – Charlie Parker", u: "https://www.youtube.com/results?search_query=All+the+Things+You+Are+Charlie+Parker" },
    ],
  },
  {
    t: "Minor ii–V–i",
    rn: "iiø7 – V7b9 – im6",
    s: [
      ["II", "m7b5", 2, "iiø7", "Subdominant"],
      ["V", "7b9", 2, "V7b9", "Dominant"],
      ["I", "m6", 4, "im6", "Tonic"],
    ],
    d: "A half-diminished chord on the second degree, a dominant with a flat ninth, then a minor tonic. The tonic is minor, so enter the minor key as the key.",
    vl: "Guide tones: the seventh of the iiø7 chord falls by a half step to the third of V7b9, and the seventh of V7b9 falls by a whole step to the minor third of the tonic chord.",
    ex: "Examples to verify: Blue Bossa, Autumn Leaves (minor section).",
    links: [
      { t: "▶ Blue Bossa – Joe Henderson", u: "https://www.youtube.com/results?search_query=Blue+Bossa+Joe+Henderson+Page+One" },
      { t: "▶ Blue Bossa – Kenny Dorham", u: "https://www.youtube.com/results?search_query=Blue+Bossa+Kenny+Dorham" },
    ],
  },
  {
    t: "Tritone substitution",
    rn: "iim7 – bII7 – Imaj7",
    s: [
      ["II", "m7", 2, "iim7", "Subdominant"],
      ["bII", "7", 2, "bII7", "Substitute dominant"],
      ["I", "maj7", 4, "Imaj7", "Tonic"],
    ],
    d: "The V7 is replaced by the dominant seventh a tritone away. Both chords share the same two guide tones, and the bass moves down by a half step into the tonic.",
    vl: "The third and seventh of bII7 are the seventh and third of V7, swapped.",
    ex: "Used widely as a reharmonisation of V7. Examples still to be sourced.",
  },
  {
    t: "Backdoor progression",
    rn: "ivm7 – bVII7 – Imaj7",
    s: [
      ["IV", "m7", 2, "ivm7", "Subdominant (minor)"],
      ["bVII", "7", 2, "bVII7", "Backdoor dominant"],
      ["I", "maj7", 4, "Imaj7", "Tonic"],
    ],
    d: "A minor iv chord and a dominant seventh a whole step below the tonic lead into I instead of the usual V7.",
    vl: "",
    ex: "Examples still to be sourced.",
  },
  {
    t: "Tadd Dameron turnaround",
    rn: "Imaj7 – bIIImaj7 – bVImaj7 – bIImaj7",
    s: [
      ["I", "maj7", 2, "Imaj7", "Tonic"],
      ["bIII", "maj7", 2, "bIIImaj7", "Borrowed from the parallel minor"],
      ["bVI", "maj7", 2, "bVImaj7", "Borrowed from the parallel minor"],
      ["bII", "maj7", 2, "bIImaj7", "Neapolitan chord"],
    ],
    d: "Four major seventh chords on I, bIII, bVI and bII, used as a turnaround. The link to Tadd Dameron and Lady Bird still needs a source.",
    vl: "",
    ex: "Example to verify: Lady Bird.",
  },
  {
    t: "Minor line cliché",
    rn: "im – im(maj7) – im7 – im6",
    s: [
      ["I", "m", 2, "im", "Tonic (static)"],
      ["I", "mmaj7", 2, "im(maj7)", "Tonic (static)"],
      ["I", "m7", 2, "im7", "Tonic (static)"],
      ["I", "m6", 2, "im6", "Tonic (static)"],
    ],
    d: "A minor tonic chord is held while one voice descends chromatically: the root, the major seventh, the minor seventh, then the sixth.",
    vl: "",
    ex: "Example to verify: the opening of My Funny Valentine.",
    links: [
      { t: "▶ My Funny Valentine – Chet Baker", u: "https://www.youtube.com/results?search_query=My+Funny+Valentine+Chet+Baker+1954" },
      { t: "▶ My Funny Valentine – Miles Davis", u: "https://www.youtube.com/results?search_query=My+Funny+Valentine+Miles+Davis" },
    ],
  },
  {
    t: "Diatonic circle of fifths",
    rn: "iim7 – V7 – Imaj7 – IVmaj7 – viiø7 – III7 – vim7",
    s: [
      ["II", "m7", 2, "iim7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
      ["I", "maj7", 2, "Imaj7", "Tonic"],
      ["IV", "maj7", 2, "IVmaj7", "Subdominant"],
      ["VII", "m7b5", 2, "viiø7", "Dominant function"],
      ["III", "7", 2, "III7", "Secondary dominant (V7 of vi)"],
      ["VI", "m7", 2, "vim7", "Tonic substitute"],
    ],
    d: "Roots fall by fifths through the key, ending on vi. Tunes such as Autumn Leaves are commonly given as examples.",
    vl: "",
    ex: "Examples to verify: Autumn Leaves, Fly Me to the Moon.",
    links: [
      { t: "▶ Autumn Leaves – Cannonball Adderley", u: "https://www.youtube.com/results?search_query=Autumn+Leaves+Cannonball+Adderley+Miles+Davis" },
      { t: "▶ Fly Me to the Moon – Tony Bennett/Bill Evans", u: "https://www.youtube.com/results?search_query=Fly+Me+to+the+Moon+Tony+Bennett+Bill+Evans" },
    ],
  },
  {
    t: "I–VI–II–V turnaround",
    rn: "Imaj7 – VIm7 – IIm7 – V7",
    s: [
      ["I", "maj7", 2, "Imaj7", "Tonic"],
      ["VI", "m7", 2, "VIm7", "Tonic substitute"],
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
    ],
    d: "The most common four-bar turnaround in jazz. VIm7 substitutes for the tonic (sharing two common tones with Imaj7), while IIm7–V7 cadences back to I. Almost every AABA standard ends each A section with this gesture.",
    vl: "Bass falls in thirds: 1–6–2–5. The inner voices move in contrary motion.",
    ex: "Fly Me to the Moon, Misty, Autumn Leaves, Take the A Train — thousands of standards.",
    links: [
      { t: "▶ Fly Me to the Moon – Frank Sinatra/Basie", u: "https://www.youtube.com/results?search_query=Fly+Me+to+the+Moon+Frank+Sinatra+Count+Basie" },
    ],
  },
  {
    t: "Bebop turnaround",
    rn: "Imaj7 – VI7 – II7 – V7",
    s: [
      ["I", "maj7", 2, "Imaj7", "Tonic"],
      ["VI", "7", 2, "VI7", "V7 of II"],
      ["II", "7", 2, "II7", "V7 of V"],
      ["V", "7", 2, "V7", "Dominant"],
    ],
    d: "A bebop intensification of the I–VI–II–V turnaround. VIm7 becomes VI7 (a secondary dominant pointing to IIm) and IIm7 becomes II7 (pointing to V). Every chord now has dominant function, creating relentless forward motion through tritone resolutions.",
    vl: "Three consecutive tritone intervals (3rd and 7th of each dominant) drive the resolution. Bass still falls in thirds.",
    ex: "Rhythm Changes, Anthropology (Charlie Parker), Dexterity, bebop heads generally.",
    links: [
      { t: "▶ Anthropology – Charlie Parker/Gillespie", u: "https://www.youtube.com/results?search_query=Anthropology+Charlie+Parker+Dizzy+Gillespie" },
    ],
  },
  {
    t: "III–VI–II–V substitution",
    rn: "IIIm7 – VIm7 – IIm7 – V7",
    s: [
      ["III", "m7", 2, "IIIm7", "Tonic substitute (mediant)"],
      ["VI", "m7", 2, "VIm7", "Tonic substitute (submediant)"],
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
    ],
    d: "IIIm7 replaces Imaj7 as the opening tonic since they share two common tones (the 3rd and 5th of I are the root and 5th of III). The resulting iii–vi–ii–V is smoother and more sophisticated than I–VI–II–V.",
    vl: "Bass descends through consecutive diatonic thirds, creating stepwise contrary motion in the upper voices.",
    ex: "Common bebop substitution. Used in the A section of All the Things You Are.",
    links: [
      { t: "▶ All the Things You Are – Bird/Diz", u: "https://www.youtube.com/results?search_query=All+the+Things+You+Are+Charlie+Parker+Dizzy+Gillespie" },
    ],
  },
  {
    t: "Deceptive cadence",
    rn: "IIm7 – V7 – VIm7",
    s: [
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
      ["VI", "m7", 4, "VIm7", "Tonic substitute (deceptive)"],
    ],
    d: "V7 resolves to VIm7 instead of Imaj7. The ear is set up to expect I but lands on the relative minor, creating surprise or emotional ambiguity. Often followed by a fresh ii–V–I to reach the actual tonic.",
    vl: "The leading tone in V7 still resolves up by half step; only the bass moves unexpectedly to VI.",
    ex: "Misty, When Sunny Gets Blue, gospel-influenced ballads and many standards.",
  },
  {
    t: "Chromatic passing diminished",
    rn: "Imaj7 – #Idim7 – IIm7 – V7",
    s: [
      ["I", "maj7", 2, "Imaj7", "Tonic"],
      ["#I", "dim7", 2, "#Idim7", "Chromatic passing"],
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 4, "V7", "Dominant"],
    ],
    d: "A passing diminished seventh chord on the raised root (#I) fills the half-step gap between I and II, with the bass ascending chromatically: 1–#1–2. The diminished seventh is enharmonically equivalent to the diminished sevenths built on bVII, bII, IV, and VI.",
    vl: "Bass ascends by half step I → #I → II. Inner voices hold as much as possible, making the passing chord feel weightless.",
    ex: "Body and Soul, Stardust, Sophisticated Lady. Common in Tin Pan Alley and stride piano.",
    links: [
      { t: "▶ Body and Soul – Coleman Hawkins (1939)", u: "https://www.youtube.com/results?search_query=Body+and+Soul+Coleman+Hawkins+1939" },
      { t: "▶ Stardust – Nat King Cole", u: "https://www.youtube.com/results?search_query=Stardust+Nat+King+Cole+jazz" },
    ],
  },
  {
    t: "12-bar jazz blues",
    rn: "I7 – IV7 – I7 – V7 – IV7 – I7 – V7 (quick change)",
    s: [
      ["I", "7", 4, "I7", "Tonic blues (bar 1)"],
      ["IV", "7", 4, "IV7", "Quick change (bar 2)"],
      ["I", "7", 4, "I7", "Tonic blues (bar 3)"],
      ["I", "7", 4, "I7", "Tonic blues (bar 4)"],
      ["IV", "7", 4, "IV7", "Subdominant blues (bar 5)"],
      ["IV", "7", 4, "IV7", "Subdominant blues (bar 6)"],
      ["I", "7", 4, "I7", "Tonic blues (bar 7)"],
      ["I", "7", 4, "I7", "Tonic blues (bar 8)"],
      ["V", "7", 4, "V7", "Dominant blues (bar 9)"],
      ["IV", "7", 4, "IV7", "Subdominant blues (bar 10)"],
      ["I", "7", 4, "I7", "Tonic blues (bar 11)"],
      ["V", "7", 4, "V7", "Turnaround dominant (bar 12)"],
    ],
    d: "The 12-bar jazz blues with quick change (IV7 in bar 2). All three chords are dominant sevenths — the mixture of major chord tones with blue notes (b3, b5, b7) is the defining sound. Bar 12 is the turnaround dominant sending the form back to bar 1.",
    vl: "",
    ex: "Now's the Time, Billie's Bounce, Straight No Chaser, Bag's Groove, Blues by Five.",
    links: [
      { t: "▶ Now's the Time – Charlie Parker", u: "https://www.youtube.com/results?search_query=Nows+the+Time+Charlie+Parker" },
      { t: "▶ Billie's Bounce – Charlie Parker", u: "https://www.youtube.com/results?search_query=Billies+Bounce+Charlie+Parker" },
      { t: "▶ Straight No Chaser – Thelonious Monk", u: "https://www.youtube.com/results?search_query=Straight+No+Chaser+Thelonious+Monk" },
    ],
  },
  {
    t: "Bird blues (bebop blues)",
    rn: "Imaj7 – VIIø7 – III7b9 – VIm7 – II7 – Vm7 – I7 – IV7 – IVm7 – bVII7 – IIIm7 – VI7 – bIIIm7 – bVI7 – IIm7 – V7",
    s: [
      ["I", "maj7", 4, "Imaj7", "Tonic (bar 1)"],
      ["VII", "m7b5", 2, "VIIø7", "Half-dim (bar 2)"],
      ["III", "7b9", 2, "III7b9", "V7 of VIm (bar 2)"],
      ["VI", "m7", 2, "VIm7", "Submediant minor (bar 3)"],
      ["II", "7", 2, "II7", "V7 of Vm (bar 3)"],
      ["V", "m7", 2, "Vm7", "Minor dominant pivot (bar 4)"],
      ["I", "7", 2, "I7", "Dominant of IV (bar 4)"],
      ["IV", "7", 4, "IV7", "Subdominant blues (bars 5–6)"],
      ["IV", "m7", 2, "IVm7", "Borrowed subdominant (bar 6)"],
      ["bVII", "7", 2, "bVII7", "Backdoor dominant (bar 6)"],
      ["III", "m7", 2, "IIIm7", "Mediant minor (bar 7)"],
      ["VI", "7", 2, "VI7", "V7 of IIm (bar 7)"],
      ["bIII", "m7", 2, "bIIIm7", "Chromatic ii (bar 8)"],
      ["bVI", "7", 2, "bVI7", "Tritone sub of III7 (bar 8)"],
      ["II", "m7", 4, "IIm7", "Subdominant (bars 9–10)"],
      ["V", "7", 4, "V7", "Dominant (bars 9–10)"],
      ["I", "maj7", 2, "Imaj7", "Tonic (bar 11)"],
      ["VI", "m7", 2, "VIm7", "Tonic sub (bar 11)"],
      ["II", "m7", 2, "IIm7", "Subdominant (bar 12)"],
      ["V", "7", 2, "V7", "Turnaround (bar 12)"],
    ],
    d: "The bebop blues form associated with Charlie Parker (Blues for Alice, 1951). Bar 1 starts on Imaj7 (not I7), and the following bars cascade through secondary ii–Vs (bars 2–4), a brief visit to IV (bars 5–6), then a chain of chromatic ii–Vs (bars 7–8) before the standard turnaround. Every ii–V pair resolves a fifth down.",
    vl: "Bars 7–8 feature bIIIm7–bVI7, the tritone-substitute ii–V of I. Bass moves in half steps: 3→b3→b7→b6→2→5→1.",
    ex: "Blues for Alice (Charlie Parker, 1951), Freight Trane (John Coltrane), Joy Spring (Clifford Brown).",
    links: [
      { t: "▶ Blues for Alice – Charlie Parker", u: "https://www.youtube.com/results?search_query=Blues+for+Alice+Charlie+Parker+1951" },
      { t: "▶ Joy Spring – Clifford Brown/Max Roach", u: "https://www.youtube.com/results?search_query=Joy+Spring+Clifford+Brown+Max+Roach" },
    ],
  },
  {
    t: "Minor blues",
    rn: "Im7 – IVm7 – V7b9 – bVI7",
    s: [
      ["I", "m7", 4, "Im7", "Tonic minor (bars 1–4)"],
      ["I", "m7", 4, "Im7", "Tonic minor"],
      ["I", "m7", 4, "Im7", "Tonic minor"],
      ["I", "m7", 4, "Im7", "Tonic minor"],
      ["IV", "m7", 4, "IVm7", "Subdominant minor (bars 5–6)"],
      ["IV", "m7", 4, "IVm7", "Subdominant minor"],
      ["I", "m7", 4, "Im7", "Tonic minor (bars 7–8)"],
      ["I", "m7", 4, "Im7", "Tonic minor"],
      ["V", "7b9", 4, "V7b9", "Dominant (bar 9)"],
      ["bVI", "7", 4, "bVI7", "Backdoor dominant (bar 10)"],
      ["I", "m7", 4, "Im7", "Tonic minor (bar 11)"],
      ["V", "7b9", 4, "V7b9", "Turnaround dominant (bar 12)"],
    ],
    d: "The 12-bar minor blues. Im7 and IVm7 replace the dominant-seventh tonic and subdominant of the major blues. V7b9 is the natural dominant of harmonic minor. The bVI7 in bar 10 is a backdoor dominant borrowed from the parallel major, adding a Mixolydian colour.",
    vl: "",
    ex: "Mr. P.C. (John Coltrane, 1959), Equinox (John Coltrane), Footprints (Wayne Shorter).",
    links: [
      { t: "▶ Mr. P.C. – John Coltrane", u: "https://www.youtube.com/results?search_query=Mr+PC+John+Coltrane+Giant+Steps+1959" },
      { t: "▶ Equinox – John Coltrane", u: "https://www.youtube.com/results?search_query=Equinox+John+Coltrane" },
    ],
  },
  {
    t: "Rhythm changes A section",
    rn: "I6 – VI7 – IIm7 – V7 – Vm7 – I7 – IVmaj7 – #IVdim7 – IIIm7 – VI7 – IIm7 – V7",
    s: [
      ["I", "6", 2, "I6", "Tonic"],
      ["VI", "7", 2, "VI7", "V7 of II"],
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
      ["I", "6", 2, "I6", "Tonic"],
      ["VI", "7", 2, "VI7", "V7 of II"],
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
      ["V", "m7", 2, "Vm7", "Minor dominant (pivot to IV)"],
      ["I", "7", 2, "I7", "Dominant of IV"],
      ["IV", "maj7", 2, "IVmaj7", "Subdominant"],
      ["#IV", "dim7", 2, "#IVdim7", "Chromatic passing"],
      ["III", "m7", 2, "IIIm7", "Mediant minor"],
      ["VI", "7", 2, "VI7", "V7 of II"],
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
    ],
    d: "The 8-bar A section of George Gershwin's I Got Rhythm (1930), template for hundreds of bebop contrafacts. Bars 1–4 and 5–8 each cycle I–VI–II–V. Bars 9–12 briefly tonicize IV via the minor dominant pivot (Vm7–I7–IVmaj7), with a chromatic passing diminished (#IVdim7) on the way back.",
    vl: "The #IVdim7 is a chromatic passing chord between IVmaj7 and IIIm7, with the bass ascending chromatically: 4→#4→5.",
    ex: "I Got Rhythm (Gershwin, 1930), Anthropology, Oleo, Dexterity, Moose the Mooche, Salt Peanuts.",
    links: [
      { t: "▶ Anthropology – Charlie Parker", u: "https://www.youtube.com/results?search_query=Anthropology+Charlie+Parker+Dizzy+Gillespie" },
      { t: "▶ Oleo – Sonny Rollins", u: "https://www.youtube.com/results?search_query=Oleo+Sonny+Rollins" },
    ],
  },
  {
    t: "Rhythm changes bridge",
    rn: "III7 – VI7 – II7 – V7",
    s: [
      ["III", "7", 4, "III7", "V7 of VI (bar 1)"],
      ["III", "7", 4, "III7", "V7 of VI (bar 2)"],
      ["VI", "7", 4, "VI7", "V7 of II (bar 3)"],
      ["VI", "7", 4, "VI7", "V7 of II (bar 4)"],
      ["II", "7", 4, "II7", "V7 of V (bar 5)"],
      ["II", "7", 4, "II7", "V7 of V (bar 6)"],
      ["V", "7", 4, "V7", "Dominant (bar 7)"],
      ["V", "7", 4, "V7", "Dominant (bar 8)"],
    ],
    d: "The 8-bar B section (bridge) of Rhythm Changes. Four secondary dominants descend by fifths: III7→VI, VI7→II, II7→V, V7→I. Each is held for two bars. This relentless circle-of-fifths cascade is one of the most practiced improvisational gauntlets in bebop.",
    vl: "Each chord's guide tones (3rd and 7th) become the 7th and 3rd of the next chord, offset by a half step each time.",
    ex: "I Got Rhythm bridge, Anthropology, Oleo, and all Rhythm Changes contrafacts.",
    links: [
      { t: "▶ Oleo – Miles Davis Quintet", u: "https://www.youtube.com/results?search_query=Oleo+Miles+Davis+Cookin" },
    ],
  },
  {
    t: "So What modal vamp",
    rn: "Im7 – bIIm7 – Im7",
    s: [
      ["I", "m7", 4, "Im7", "Dorian modal center"],
      ["I", "m7", 4, "Im7", "Dorian modal center"],
      ["bII", "m7", 4, "bIIm7", "Upper neighbour (half step up)"],
      ["I", "m7", 4, "Im7", "Dorian modal center"],
    ],
    d: "Miles Davis's modal approach from Kind of Blue (1959). D Dorian (all white keys from D) is the tonal center for 16 bars, then shifts up a half step to Eb Dorian for 8 bars before returning. There is no functional harmony — scales and colour replace chord function entirely.",
    vl: "Miles's arrangement used voicings stacked in fourths (the So What chord). The half-step shift up and back is the entire harmonic narrative of the head.",
    ex: "So What (Miles Davis, 1959), Impressions (John Coltrane, 1961).",
    links: [
      { t: "▶ So What – Miles Davis (Kind of Blue)", u: "https://www.youtube.com/results?search_query=So+What+Miles+Davis+Kind+of+Blue+1959" },
      { t: "▶ Impressions – John Coltrane", u: "https://www.youtube.com/results?search_query=Impressions+John+Coltrane" },
      { t: "Discogs: Kind of Blue", u: "https://www.discogs.com/search/?q=Kind+of+Blue+Miles+Davis&type=release" },
    ],
  },
  {
    t: "Phrygian cadence",
    rn: "bII7 – Im7",
    s: [
      ["bII", "7", 4, "bII7", "Phrygian dominant"],
      ["I", "m7", 4, "Im7", "Tonic minor"],
    ],
    d: "The Phrygian or Andalusian cadence: bII7 resolves down by a half step to the minor tonic. The bII7 is built on the second degree of the Phrygian scale and is enharmonically equivalent to the tritone substitute of V7b9. The bass movement (b2→1) is the reverse of leading-tone motion.",
    vl: "Bass descends by half step. The 7th of bII7 is enharmonically the leading tone of Im. Voice leading is smooth despite the distant root.",
    ex: "Caravan (Juan Tizol/Duke Ellington), A Night in Tunisia (Dizzy Gillespie), Nardis (Miles Davis).",
    links: [
      { t: "▶ Caravan – Duke Ellington", u: "https://www.youtube.com/results?search_query=Caravan+Duke+Ellington+Juan+Tizol" },
      { t: "▶ Nardis – Bill Evans", u: "https://www.youtube.com/results?search_query=Nardis+Bill+Evans" },
    ],
  },
  {
    t: "A Night in Tunisia vamp",
    rn: "bIImaj7 – Im7",
    s: [
      ["bII", "maj7", 2, "bIImaj7", "Lydian neighbour"],
      ["I", "m7", 2, "Im7", "Tonic minor"],
      ["bII", "maj7", 2, "bIImaj7", "Lydian neighbour"],
      ["I", "m7", 2, "Im7", "Tonic minor"],
    ],
    d: "The two-bar vamp that opens A Night in Tunisia (Dizzy Gillespie, 1942). bIImaj7 (Eb major in the key of D) alternates with the minor tonic without functional resolution. The major seventh on bII adds Lydian brightness to what would otherwise be a straight Phrygian shift.",
    vl: "Bass rocks between b2 and 1 by half step. The oscillation creates a characteristic North African modal atmosphere.",
    ex: "A Night in Tunisia (Dizzy Gillespie, 1942).",
    links: [
      { t: "▶ A Night in Tunisia – Dizzy Gillespie", u: "https://www.youtube.com/results?search_query=A+Night+in+Tunisia+Dizzy+Gillespie+1942" },
      { t: "▶ A Night in Tunisia – Art Blakey Jazz Messengers", u: "https://www.youtube.com/results?search_query=A+Night+in+Tunisia+Art+Blakey+Jazz+Messengers" },
    ],
  },
  {
    t: "Dorian IV vamp",
    rn: "Im7 – IV7",
    s: [
      ["I", "m7", 4, "Im7", "Dorian tonic"],
      ["IV", "7", 4, "IV7", "Dorian subdominant"],
      ["I", "m7", 4, "Im7", "Dorian tonic"],
      ["IV", "7", 4, "IV7", "Dorian subdominant"],
    ],
    d: "The defining harmonic sound of Dorian mode. The natural 6th of Dorian produces a major IV chord (IV7 instead of IVm7 as in natural minor). The Im7→IV7 oscillation is used throughout modal jazz, funk, and R&B as a stable two-chord vamp with an open, minor-but-not-dark quality.",
    vl: "",
    ex: "Impressions (Coltrane), Maiden Voyage (Herbie Hancock), many Wayne Shorter compositions and soul jazz.",
    links: [
      { t: "▶ Impressions – John Coltrane", u: "https://www.youtube.com/results?search_query=Impressions+John+Coltrane+1961" },
      { t: "▶ Maiden Voyage – Herbie Hancock", u: "https://www.youtube.com/results?search_query=Maiden+Voyage+Herbie+Hancock+1965" },
    ],
  },
  {
    t: "Suspended dominant vamp",
    rn: "I7sus4 – bIII7sus4 – bVI7sus4 – bVII7sus4",
    s: [
      ["I", "7sus4", 4, "I7sus4", "Suspended tonic"],
      ["bIII", "7sus4", 4, "bIII7sus4", "Suspended mediant"],
      ["bVI", "7sus4", 4, "bVI7sus4", "Suspended submediant"],
      ["bVII", "7sus4", 4, "bVII7sus4", "Suspended subtonic"],
    ],
    d: "Herbie Hancock's Maiden Voyage (1965) uses four suspended dominant chords, each a minor third or major second apart, with no functional resolution between them. Sus4 chords avoid the definitive major or minor third, creating an ambiguous, floating quality associated with the post-bop era.",
    vl: "No traditional voice leading — each chord is a pure colour change. The sus4 avoids the tritone, so there is no dominant tension or directed resolution.",
    ex: "Maiden Voyage (Herbie Hancock, 1965), Footprints (Wayne Shorter).",
    links: [
      { t: "▶ Maiden Voyage – Herbie Hancock", u: "https://www.youtube.com/results?search_query=Maiden+Voyage+Herbie+Hancock+1965+full+album" },
      { t: "Discogs: Maiden Voyage (album)", u: "https://www.discogs.com/search/?q=Maiden+Voyage+Herbie+Hancock&type=release" },
    ],
  },
  {
    t: "Coltrane changes",
    rn: "Imaj7 – bIII7 – bVImaj7 – VII7 – IIImaj7 – bVIIm7 – bIII7 – bVImaj7 – VII7 – IIImaj7 – V7 – Imaj7",
    s: [
      ["I", "maj7", 2, "Imaj7", "Tonic (key I)"],
      ["bIII", "7", 2, "bIII7", "V7 of bVI"],
      ["bVI", "maj7", 2, "bVImaj7", "Tonic (key bVI)"],
      ["VII", "7", 2, "VII7", "V7 of III"],
      ["III", "maj7", 4, "IIImaj7", "Tonic (key III)"],
      ["bVII", "m7", 2, "bVIIm7", "ii of bVI"],
      ["bIII", "7", 2, "bIII7", "V7 of bVI"],
      ["bVI", "maj7", 2, "bVImaj7", "Tonic (key bVI)"],
      ["VII", "7", 2, "VII7", "V7 of III"],
      ["III", "maj7", 2, "IIImaj7", "Tonic (key III)"],
      ["V", "7", 2, "V7", "Dominant of I"],
      ["I", "maj7", 4, "Imaj7", "Home tonic"],
    ],
    d: "John Coltrane's cycle from Giant Steps (1960) divides the octave into three equal major thirds, cycling through three tonal centres (I, bVI, III). Each new tonic is approached by its own dominant seventh a fifth above. Despite rapid modulation through three keys, smooth guide-tone voice leading keeps the motion coherent.",
    vl: "Guide tones (3rd and 7th of each dominant) move by half step into the 3rd and root of the following tonic chord. No voice moves more than a whole step across the entire sequence.",
    ex: "Giant Steps (John Coltrane, 1960), Countdown, Satellite, 26-2.",
    links: [
      { t: "▶ Giant Steps – John Coltrane", u: "https://www.youtube.com/results?search_query=Giant+Steps+John+Coltrane+1960" },
      { t: "Discogs: Giant Steps (album)", u: "https://www.discogs.com/search/?q=Giant+Steps+John+Coltrane&type=release" },
    ],
  },
  {
    t: "Coltrane substitution",
    rn: "IIm7 – V7 – bVIm7 – bII7 – Imaj7",
    s: [
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
      ["bVI", "m7", 2, "bVIm7", "Tritone-sub ii"],
      ["bII", "7", 2, "bII7", "Tritone substitute of V7"],
      ["I", "maj7", 4, "Imaj7", "Tonic"],
    ],
    d: "A tritone-substitute ii–V is added before the resolution. bVIm7–bII7 is the ii–V a tritone away from the original IIm7–V7. The result approaches Imaj7 from both sides: V7 from above (a fifth away) and bII7 from below (a half step away). John Coltrane used this device in Countdown.",
    vl: "V7 and bII7 share the same guide tones (3rd↔7th swapped). The resolution to Imaj7 is approached chromatically from both angles simultaneously.",
    ex: "Countdown (John Coltrane), 26-2, standard reharmonisation technique in bebop and post-bop.",
    links: [
      { t: "▶ Countdown – John Coltrane (Giant Steps)", u: "https://www.youtube.com/results?search_query=Countdown+John+Coltrane+Giant+Steps+album" },
    ],
  },
  {
    t: "Modal interchange chain",
    rn: "Imaj7 – IVm7 – bVIImaj7 – bIII7 – Imaj7",
    s: [
      ["I", "maj7", 2, "Imaj7", "Major tonic"],
      ["IV", "m7", 2, "IVm7", "Borrowed from parallel minor"],
      ["bVII", "maj7", 2, "bVIImaj7", "Borrowed Mixolydian chord"],
      ["bIII", "7", 2, "bIII7", "Back-resolution dominant"],
      ["I", "maj7", 4, "Imaj7", "Major tonic"],
    ],
    d: "IVm7 and bVIImaj7 are borrowed from the parallel minor/Dorian modes. The chain dips into the parallel minor world (IVm7) then returns via bVIImaj7 and bIII7, which acts as a backdoor dominant (a whole step below I). Modal interchange is a central technique of 1960s jazz and pop harmony.",
    vl: "",
    ex: "Influences felt in Wayne Shorter, Herbie Hancock, and later in pop harmony. bIII7→I is the backdoor resolution.",
  },
  {
    t: "Full circle of secondary dominants",
    rn: "I7 – IV7 – VII7 – III7 – VI7 – II7 – V7 – Imaj7",
    s: [
      ["I", "7", 2, "I7", "Dominant of IV"],
      ["IV", "7", 2, "IV7", "Dominant of bVII"],
      ["VII", "7", 2, "VII7", "Dominant of III"],
      ["III", "7", 2, "III7", "Dominant of VI"],
      ["VI", "7", 2, "VI7", "Dominant of II"],
      ["II", "7", 2, "II7", "Dominant of V"],
      ["V", "7", 2, "V7", "Dominant of I"],
      ["I", "maj7", 2, "Imaj7", "Tonic"],
    ],
    d: "Starting from I7, each chord is the dominant seventh of the next, descending by fifths through every diatonic root back to I. This is the full unbroken circle of dominant sevenths — a theoretical and improvisational exercise that exposes the dominant function of every scale degree.",
    vl: "Each guide-tone tritone (3rd and 7th) resolves by half step into the 3rd and 7th of the next chord, creating a chain of interlocking tritone resolutions.",
    ex: "Used as an exercise and compositional device in bebop and hard bop. See also the bridge of Rhythm Changes.",
  },
  {
    t: "Autumn Leaves opening phrase",
    rn: "IIm7 – V7 – Imaj7 – IVmaj7 – VIIø7 – III7b9 – VIm7",
    s: [
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
      ["I", "maj7", 2, "Imaj7", "Tonic"],
      ["IV", "maj7", 2, "IVmaj7", "Subdominant"],
      ["VII", "m7b5", 2, "VIIø7", "Half-diminished pivot"],
      ["III", "7b9", 2, "III7b9", "Dominant of VIm"],
      ["VI", "m7", 4, "VIm7", "Relative minor tonic"],
    ],
    d: "Johnny Mercer/Joseph Kosma's Autumn Leaves (1945) opens with a perfect diatonic circle of fifths in the major key (bars 1–4), then pivots to the relative minor with its own ii–V–i (bars 5–7). Every root falls a fifth: II→V→I→IV→VII→III→VI.",
    vl: "Bass descends by perfect fifths throughout. Voice leading is entirely diatonic — a textbook demonstration of how the circle of fifths generates functional harmony.",
    ex: "Autumn Leaves (Mercer/Kosma, 1945). One of the most-taught tunes in jazz education for this reason.",
    links: [
      { t: "▶ Autumn Leaves – Miles Davis/Cannonball (1958)", u: "https://www.youtube.com/results?search_query=Autumn+Leaves+Miles+Davis+Cannonball+Adderley+Somethin+Else" },
      { t: "▶ Autumn Leaves – Bill Evans (Village Vanguard)", u: "https://www.youtube.com/results?search_query=Autumn+Leaves+Bill+Evans+Village+Vanguard" },
    ],
  },
  {
    t: "All the Things You Are (opening phrase)",
    rn: "IIIm7 – VIm7 – IIm7 – V7 – Imaj7 – IVmaj7 – #IVø7 – VII7b9 – IIImaj7",
    s: [
      ["III", "m7", 2, "IIIm7", "Mediant minor"],
      ["VI", "m7", 2, "VIm7", "Submediant minor"],
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
      ["I", "maj7", 4, "Imaj7", "Tonic (home key)"],
      ["IV", "maj7", 4, "IVmaj7", "Subdominant"],
      ["#IV", "m7b5", 2, "#IVø7", "Half-dim of III"],
      ["VII", "7b9", 2, "VII7b9", "Dominant of III"],
      ["III", "maj7", 4, "IIImaj7", "Mediant major (new tonic)"],
    ],
    d: "Jerome Kern's All the Things You Are (1939) opens with iii–vi–ii–V–I in the home key (Ab), immediately moves to IV, then pivots to the mediant key (C major from Ab) via its own ii–V. The tune continues modulating through further key areas, foreshadowing Coltrane's major-third cycle. Set the app key to Ab for authentic chord names.",
    vl: "The first ii–V–I is in Ab; the second (bars 6–9) moves to C major. The pivot #IVø7–VII7b9 is the ii–V of IIImaj7.",
    ex: "All the Things You Are (Jerome Kern/Oscar Hammerstein II, 1939).",
    links: [
      { t: "▶ All the Things You Are – Charlie Parker", u: "https://www.youtube.com/results?search_query=All+the+Things+You+Are+Charlie+Parker" },
      { t: "▶ All the Things You Are – Clifford Brown", u: "https://www.youtube.com/results?search_query=All+the+Things+You+Are+Clifford+Brown" },
    ],
  },
  {
    t: "Stella by Starlight (opening)",
    rn: "VIIø7 – III7b9 – VIm7 – II7b9 – IVmaj7 – VII7 – Imaj7",
    s: [
      ["VII", "m7b5", 2, "VIIø7", "Half-diminished opener"],
      ["III", "7b9", 2, "III7b9", "Dominant of VIm"],
      ["VI", "m7", 2, "VIm7", "Submediant minor"],
      ["II", "7b9", 2, "II7b9", "V7 of Vm"],
      ["IV", "maj7", 4, "IVmaj7", "Subdominant"],
      ["VII", "7", 2, "VII7", "Leading dominant"],
      ["I", "maj7", 2, "Imaj7", "Tonic"],
    ],
    d: "Victor Young's Stella by Starlight (1944) opens on a half-diminished chord with no prior tonic context — maximum harmonic ambiguity at the outset. The progression moves through secondary ii–V type resolutions before landing on IVmaj7 and resolving to I. The opening viiø7 without its dominant V7 leaves the ear searching for home.",
    vl: "Opening on a half-diminished chord is a signature Victor Young gesture. VIIø7 functions as a leading chord without the supporting dominant.",
    ex: "Stella by Starlight (Victor Young, 1944). One of the most harmonically sophisticated standards.",
    links: [
      { t: "▶ Stella by Starlight – Miles Davis", u: "https://www.youtube.com/results?search_query=Stella+by+Starlight+Miles+Davis" },
      { t: "▶ Stella by Starlight – Bill Evans", u: "https://www.youtube.com/results?search_query=Stella+by+Starlight+Bill+Evans" },
    ],
  },
  {
    t: "Descending ii–V chain",
    rn: "IIIm7 – VI7 – IIm7 – V7 – Im7 – IV7 – bVIIm7 – bIII7",
    s: [
      ["III", "m7", 2, "IIIm7", "ii of VI"],
      ["VI", "7", 2, "VI7", "V7 of II"],
      ["II", "m7", 2, "IIm7", "ii of V"],
      ["V", "7", 2, "V7", "V7 of I"],
      ["I", "m7", 2, "Im7", "ii of IV (pivot to minor)"],
      ["IV", "7", 2, "IV7", "V7 of bVII"],
      ["bVII", "m7", 2, "bVIIm7", "ii of bIII"],
      ["bIII", "7", 2, "bIII7", "V7 / resolution"],
    ],
    d: "A chain of ii–V pairs descending by whole steps, a common bebop device. Each ii–V resolves a fifth down to become the ii of the next pair. The chain passes through the major tonic (bars 3–4) and continues into borrowed territory. Charlie Parker used this in Confirmation and other bebop heads.",
    vl: "Voice leading is consistent throughout: each pair's guide tones resolve by half step into the root and 5th of the next ii chord.",
    ex: "Confirmation (Charlie Parker), All the Things You Are (second half), standard bebop vocabulary.",
  },
  {
    t: "Bossa nova cadence",
    rn: "Imaj7 – VIm7 – IIm7 – bII7 – Imaj7",
    s: [
      ["I", "maj7", 4, "Imaj7", "Tonic"],
      ["VI", "m7", 4, "VIm7", "Tonic substitute"],
      ["II", "m7", 4, "IIm7", "Subdominant"],
      ["bII", "7", 4, "bII7", "Tritone substitute dominant"],
      ["I", "maj7", 4, "Imaj7", "Tonic"],
    ],
    d: "A bossa nova refinement of the I–VI–II–V–I cadence. The V7 is replaced by its tritone substitute (bII7), which approaches the tonic from a half step below. Brazilian composers favoured this chromatic bass approach. The smooth half-step resolution (b2→1 in the bass) is a hallmark of Jobim's harmonic language.",
    vl: "The tritone substitute (bII7) moves the bass by half step down to I. The 3rd and 7th of bII7 are the same pitch classes as the 7th and 3rd of V7.",
    ex: "Corcovado, Wave, How Insensitive (Antônio Carlos Jobim). The tritone-sub dominant is a hallmark of Brazilian jazz harmony.",
    links: [
      { t: "▶ Corcovado – João Gilberto/Jobim", u: "https://www.youtube.com/results?search_query=Corcovado+Jobim+Joao+Gilberto" },
      { t: "▶ Wave – Antonio Carlos Jobim", u: "https://www.youtube.com/results?search_query=Wave+Antonio+Carlos+Jobim" },
      { t: "▶ How Insensitive – Stan Getz/Jobim", u: "https://www.youtube.com/results?search_query=How+Insensitive+Stan+Getz+Jobim" },
    ],
  },
  {
    t: "Chromatic planing",
    rn: "Imaj7 – bIImaj7 – Imaj7 – bVIImaj7",
    s: [
      ["I", "maj7", 2, "Imaj7", "Tonic plane"],
      ["bII", "maj7", 2, "bIImaj7", "Upper half-step"],
      ["I", "maj7", 2, "Imaj7", "Tonic plane"],
      ["bVII", "maj7", 2, "bVIImaj7", "Lower whole-step"],
    ],
    d: "Planing moves a single chord type (here major seventh) in parallel, maintaining chord quality while shifting the root chromatically or by constant intervals. There is no functional relationship between the chords — the colour is constant, only the pitch level changes. Associated with impressionist jazz, Herbie Hancock, and McCoy Tyner.",
    vl: "All voices move in strict parallel motion. No traditional voice leading — the interval structure is preserved exactly.",
    ex: "Lush Life (Billy Strayhorn), Infant Eyes (Wayne Shorter), post-bop and ECM-era jazz.",
    links: [
      { t: "▶ Lush Life – John Coltrane/Billy Strayhorn", u: "https://www.youtube.com/results?search_query=Lush+Life+John+Coltrane+Billy+Strayhorn" },
      { t: "▶ Infant Eyes – Wayne Shorter", u: "https://www.youtube.com/results?search_query=Infant+Eyes+Wayne+Shorter+Speak+No+Evil" },
    ],
  },
  {
    t: "Minor ii–V–i with line cliché",
    rn: "IIø7 – V7b9 – im – im(maj7) – im7 – im6",
    s: [
      ["II", "m7b5", 2, "IIø7", "Half-diminished"],
      ["V", "7b9", 2, "V7b9", "Dominant b9"],
      ["I", "m", 2, "im", "Minor tonic"],
      ["I", "mmaj7", 2, "im(maj7)", "Descending cliché step 1"],
      ["I", "m7", 2, "im7", "Descending cliché step 2"],
      ["I", "m6", 2, "im6", "Descending cliché step 3"],
    ],
    d: "The standard minor ii–V–i resolved directly into the minor line cliché. After the half-diminished/dominant cadence, one inner voice descends chromatically from the root: 1→maj7→b7→6. The four-chord cliché section is harmonically static — only one voice moves.",
    vl: "Upper voice descends by half step across four chords; all other voices hold. The root stays in the bass throughout the cliché.",
    ex: "My Funny Valentine (opening), Softly as in a Morning Sunrise, most minor-key ballads.",
    links: [
      { t: "▶ My Funny Valentine – Chet Baker Quartet", u: "https://www.youtube.com/results?search_query=My+Funny+Valentine+Chet+Baker+Quartet" },
      { t: "▶ Softly as in a Morning Sunrise – Coltrane", u: "https://www.youtube.com/results?search_query=Softly+as+in+a+Morning+Sunrise+John+Coltrane" },
    ],
  },
  {
    t: "Wayne Shorter non-functional harmony",
    rn: "Im7 – bIIImaj7 – bVImaj7 – bVIImaj7",
    s: [
      ["I", "m7", 2, "Im7", "Tonic minor"],
      ["bIII", "maj7", 2, "bIIImaj7", "Upper minor third"],
      ["bVI", "maj7", 2, "bVImaj7", "Upper tritone from bIII"],
      ["bVII", "maj7", 2, "bVIImaj7", "Borrowed Mixolydian"],
    ],
    d: "Wayne Shorter favoured non-functional major seventh chords moving by minor third or whole step, avoiding traditional dominant resolutions entirely. These progressions drift through harmonic space without anchoring to a tonic, creating the floating, ambiguous quality of Shorter's writing for the Miles Davis Quintet and his own Blue Note albums.",
    vl: "No traditional voice leading — these chords are related by colour and register rather than function. Inner voices often sustain across chord changes.",
    ex: "Infant Eyes, Nefertiti, E.S.P. (Wayne Shorter compositions, 1964–67).",
    links: [
      { t: "▶ Infant Eyes – Wayne Shorter (Speak No Evil)", u: "https://www.youtube.com/results?search_query=Infant+Eyes+Wayne+Shorter+Speak+No+Evil+1964" },
      { t: "▶ Nefertiti – Miles Davis Quintet", u: "https://www.youtube.com/results?search_query=Nefertiti+Miles+Davis+Quintet+Wayne+Shorter" },
    ],
  },
  {
    t: "Augmented sixth approach",
    rn: "IIm7 – #IVdim7 – V7 – Imaj7",
    s: [
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["#IV", "dim7", 2, "#IVdim7", "Augmented-sixth function"],
      ["V", "7", 2, "V7", "Dominant"],
      ["I", "maj7", 4, "Imaj7", "Tonic"],
    ],
    d: "A passing diminished seventh chord on #IV intensifies the approach to V7. This chord (in Classical harmony called the German augmented sixth) has an augmented sixth interval that expands outward to the octave on V. In jazz, it appears as a chromatic passing chord between the ii and V, adding momentum to the cadence.",
    vl: "Bass ascends chromatically: 2→#4→5→1. The diminished seventh on #IV resolves outward: the note below V's root (from below) and above (from the leading tone) converge on the dominant.",
    ex: "Body and Soul, Stardust, Sophisticated Lady. Stride and swing-era pianists used this frequently.",
    links: [
      { t: "▶ Body and Soul – Coleman Hawkins (1939)", u: "https://www.youtube.com/results?search_query=Body+and+Soul+Coleman+Hawkins+1939" },
      { t: "▶ Sophisticated Lady – Duke Ellington", u: "https://www.youtube.com/results?search_query=Sophisticated+Lady+Duke+Ellington" },
    ],
  },
  {
    t: "Misty opening phrase",
    rn: "Imaj7 – Vm7 – I7 – IVmaj7 – IVm7 – bVII7 – Imaj7 – VIm7 – IIm7 – V7",
    s: [
      ["I", "maj7", 4, "Imaj7", "Tonic"],
      ["V", "m7", 2, "Vm7", "Minor dominant (pivot to IV)"],
      ["I", "7", 2, "I7", "Dominant of IV"],
      ["IV", "maj7", 4, "IVmaj7", "Subdominant"],
      ["IV", "m7", 2, "IVm7", "Borrowed subdominant"],
      ["bVII", "7", 2, "bVII7", "Backdoor dominant"],
      ["I", "maj7", 2, "Imaj7", "Tonic"],
      ["VI", "m7", 2, "VIm7", "Tonic substitute"],
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
    ],
    d: "Erroll Garner's Misty (1954) opens with I briefly tonicizing IV (Vm7–I7–IVmaj7), then uses the backdoor progression IVm7–bVII7 (borrowed from the parallel minor) to return to the tonic, closing with the standard I–VI–II–V turnaround.",
    vl: "The Vm7–I7–IVmaj7 motion is a brief IV-area tonicization: Vm7 is ii of IV, I7 is V of IV. IVm7–bVII7–Imaj7 is the backdoor resolution.",
    ex: "Misty (Erroll Garner, 1954). One of the most beloved jazz ballads.",
    links: [
      { t: "▶ Misty – Erroll Garner", u: "https://www.youtube.com/results?search_query=Misty+Erroll+Garner+1954" },
      { t: "▶ Misty – Sarah Vaughan", u: "https://www.youtube.com/results?search_query=Misty+Sarah+Vaughan" },
    ],
  },
  {
    t: "Early jazz turnaround (I–III7–VI7–II7–V7)",
    rn: "I6 – III7 – VI7 – II7 – V7",
    s: [
      ["I", "6", 2, "I6", "Tonic"],
      ["III", "7", 2, "III7", "V7 of VIm"],
      ["VI", "7", 2, "VI7", "V7 of IIm"],
      ["II", "7", 2, "II7", "V7 of V"],
      ["V", "7", 2, "V7", "Dominant"],
    ],
    d: "An extended five-chord turnaround popular in swing and early bebop. Each chord is a secondary dominant pointing to the next: III7→VI, VI7→II, II7→V, V7→I. This five-chord chain was a staple of arrangers like Count Basie and Benny Goodman, and became the template for Rhythm Changes.",
    vl: "Bass falls in thirds: 1–3–6–2–5–(1). The inner voice tritones interlock in a smooth chain of resolutions.",
    ex: "Sweet Georgia Brown, Indiana, and many Tin Pan Alley and swing-era standards.",
    links: [
      { t: "▶ Sweet Georgia Brown – jazz classic", u: "https://www.youtube.com/results?search_query=Sweet+Georgia+Brown+jazz+classic" },
    ],
  },
  {
    t: "Satin Doll A section",
    rn: "IIm7 – V7 – IIIm7 – VI7 – VIm7 – II7 – bVIm7 – bII7 – Imaj7",
    s: [
      ["II", "m7", 2, "IIm7", "ii of I"],
      ["V", "7", 2, "V7", "V of I"],
      ["III", "m7", 2, "IIIm7", "ii of II (up a whole step)"],
      ["VI", "7", 2, "VI7", "V of II"],
      ["VI", "m7", 2, "VIm7", "ii of V"],
      ["II", "7", 2, "II7", "V of V (secondary dominant)"],
      ["bVI", "m7", 2, "bVIm7", "Tritone-sub ii"],
      ["bII", "7", 2, "bII7", "Tritone substitute of V7"],
      ["I", "maj7", 4, "Imaj7", "Tonic"],
    ],
    d: "Billy Strayhorn/Duke Ellington's Satin Doll (1953) features ii–V pairs moving up by a whole step: IIm7–V7 → IIIm7–VI7, then another secondary ii–V (VIm7–II7), and finally a tritone-substitute ii–V (bVIm7–bII7) closes the progression. The whole-step ii–V chain gives the A section its relaxed, swinging character.",
    vl: "Moving the ii–V up a whole step transposes the guide tones two semitones higher. The bVI–bII pair approaches Imaj7 by half step from below — a smooth bass motion into the tonic.",
    ex: "Satin Doll (Duke Ellington/Billy Strayhorn, 1953).",
    links: [
      { t: "▶ Satin Doll – Duke Ellington", u: "https://www.youtube.com/results?search_query=Satin+Doll+Duke+Ellington+original" },
      { t: "▶ Satin Doll – Oscar Peterson Trio", u: "https://www.youtube.com/results?search_query=Satin+Doll+Oscar+Peterson+Trio" },
    ],
  },
  {
    t: "Take the A Train A section",
    rn: "Imaj7 – II7#11 – IIm7 – V7 – Imaj7",
    s: [
      ["I", "maj7", 2, "Imaj7", "Tonic"],
      ["II", "7#11", 2, "II7#11", "Lydian dominant"],
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
      ["I", "maj7", 4, "Imaj7", "Tonic"],
    ],
    d: "Billy Strayhorn's Take the A Train (1941), theme of the Duke Ellington Orchestra, is defined by the II7#11 — a dominant seventh with a raised eleventh on the second scale degree. The #11 (tritone above the root) creates a whole-tone flavor and sets the tune's signature sound. The chord functions as both a secondary dominant (V7/V) and a tritone substitute of bVI7, before yielding to the standard IIm7–V7–I cadence.",
    vl: "The resolution II7#11 → IIm7 lowers the third by a half step — the most prominent voice in the opening melody. II7#11 and bVI7 share the same tritone (guide tones swap).",
    ex: "Take the A Train (Billy Strayhorn, 1941). Named after the C/D express subway to Harlem.",
    links: [
      { t: "▶ Take the A Train – Duke Ellington", u: "https://www.youtube.com/results?search_query=Take+the+A+Train+Duke+Ellington+1941" },
      { t: "▶ Take the A Train – Ella Fitzgerald", u: "https://www.youtube.com/results?search_query=Take+the+A+Train+Ella+Fitzgerald" },
    ],
  },
  {
    t: "Lady Bird (Tadd Dameron)",
    rn: "Imaj7 – IVmaj7 – IVm7 – bVII7 – bVImaj7 – bII7 – IIm7 – V7",
    s: [
      ["I", "maj7", 4, "Imaj7", "Tonic (bars 1–2)"],
      ["I", "maj7", 4, "Imaj7", "Tonic"],
      ["IV", "maj7", 4, "IVmaj7", "Subdominant (bars 3–4)"],
      ["IV", "maj7", 4, "IVmaj7", "Subdominant"],
      ["IV", "m7", 2, "IVm7", "Borrowed subdominant"],
      ["bVII", "7", 2, "bVII7", "Backdoor dominant"],
      ["bVI", "maj7", 4, "bVImaj7", "Chromatic third (bar 6)"],
      ["bVI", "maj7", 2, "bVImaj7", "Chromatic third (bar 7)"],
      ["bII", "7", 2, "bII7", "Tritone sub of V7"],
      ["II", "m7", 2, "IIm7", "Subdominant"],
      ["V", "7", 2, "V7", "Dominant"],
    ],
    d: "Tadd Dameron's Lady Bird (1947) is a 16-bar form. After two bars of I and two bars of IV, the minor subdominant and backdoor dominant arrive from the parallel minor (IVm7–bVII7), touching down on bVImaj7 — a chord a major third below I, sharing two notes with Imaj7. The bVImaj7→bII7 gesture is the original 'Lady Bird turnaround'; it resolves through IIm7–V7 back to Imaj7.",
    vl: "Bass: 1→4→4→bVII→bVI→bVI→bII→2→5→1. The chromatic bVI→bII bass step is the signature movement. bVImaj7 and Imaj7 share two common tones (the major third and fifth of bVI become the fifth and major seventh of I).",
    ex: "Lady Bird (Tadd Dameron, 1947). Set app key to C (or Bb, the common performance key) to play the full 16-bar A section.",
    links: [
      { t: "▶ Lady Bird – Tadd Dameron", u: "https://www.youtube.com/results?search_query=Lady+Bird+Tadd+Dameron+1947" },
      { t: "▶ Lady Bird – John Coltrane & Tadd Dameron", u: "https://www.youtube.com/results?search_query=Lady+Bird+John+Coltrane+Tadd+Dameron" },
    ],
  },
  {
    t: "My Favorite Things modal vamp",
    rn: "Im7 (static) – Imaj7 (static)",
    s: [
      ["I", "m7", 4, "Im7", "Minor modal center (A section)"],
      ["I", "m7", 4, "Im7", "Minor modal center"],
      ["I", "m7", 4, "Im7", "Minor modal center"],
      ["I", "m7", 4, "Im7", "Minor modal center"],
      ["I", "maj7", 4, "Imaj7", "Major modal center (B section)"],
      ["I", "maj7", 4, "Imaj7", "Major modal center"],
      ["I", "maj7", 4, "Imaj7", "Major modal center"],
      ["I", "maj7", 4, "Imaj7", "Major modal center"],
    ],
    d: "John Coltrane's 1960 recording of Richard Rodgers's waltz transforms it into a modal improvisation. Each section is a static vamp: the A section centres on the minor tonic (E Dorian, the original minor waltz) and the B section shifts to the major tonic (E major/Lydian). Coltrane improvised over these sustained modal areas for extended periods, using pentatonic scales and quartal voicings rather than functional harmony.",
    vl: "No harmonic motion — these are colour states rather than functional chords. The minor-to-major shift (Im7→Imaj7) on the same root is the entire harmonic narrative. McCoy Tyner's piano voicings stack perfect fourths from the root.",
    ex: "My Favorite Things (John Coltrane, 1960). One of Coltrane's most famous recordings, transforming the Sound of Music showstopper into post-bop modalism.",
    links: [
      { t: "▶ My Favorite Things – John Coltrane", u: "https://www.youtube.com/results?search_query=My+Favorite+Things+John+Coltrane+1960" },
      { t: "Discogs: My Favorite Things (album)", u: "https://www.discogs.com/search/?q=My+Favorite+Things+John+Coltrane&type=release" },
    ],
  },
  {
    t: "Constant structure (parallel fourths)",
    rn: "Im7 – IVm7 – bVIIm7 – bIIIm7",
    s: [
      ["I", "m7", 2, "Im7", "Minor tonic"],
      ["IV", "m7", 2, "IVm7", "Up a perfect fourth"],
      ["bVII", "m7", 2, "bVIIm7", "Up a perfect fourth"],
      ["bIII", "m7", 2, "bIIIm7", "Up a perfect fourth"],
    ],
    d: "McCoy Tyner's signature technique: a single chord quality moves in strict parallel motion through a cycle of perfect fourths, with no functional resolution. The same harmonic shape is preserved exactly — only the pitch level changes. Combined with quartal voicings (chords built in stacked fourths) and pentatonic improvisation, this creates the dense, polytonal sound of post-Coltrane jazz.",
    vl: "No traditional voice leading — strict parallel motion. The ear perceives harmonic motion as colour change rather than functional progression. Use quartal voicings (stack of three or four perfect fourths from the root) for authentic McCoy Tyner sound.",
    ex: "McCoy Tyner's work with the John Coltrane Quartet (1960–65), particularly A Love Supreme and Crescent. Also characteristic of Chick Corea and other post-bop pianists.",
    links: [
      { t: "▶ A Love Supreme – John Coltrane", u: "https://www.youtube.com/results?search_query=A+Love+Supreme+John+Coltrane+full+album" },
      { t: "▶ McCoy Tyner – solo piano", u: "https://www.youtube.com/results?search_query=McCoy+Tyner+solo+piano+jazz" },
      { t: "Discogs: A Love Supreme", u: "https://www.discogs.com/search/?q=A+Love+Supreme+John+Coltrane&type=release" },
    ],
  },
  {
    t: "Footprints (minor blues in 6/4)",
    rn: "Im7 – IVm7 – Im7 – bVI7 – V7#5 – Im7 – V7#5",
    s: [
      ["I", "m7", 3, "Im7", "Minor tonic (bars 1–4)"],
      ["I", "m7", 3, "Im7", "Minor tonic"],
      ["I", "m7", 3, "Im7", "Minor tonic"],
      ["I", "m7", 3, "Im7", "Minor tonic"],
      ["IV", "m7", 3, "IVm7", "Subdominant (bars 5–6)"],
      ["IV", "m7", 3, "IVm7", "Subdominant"],
      ["I", "m7", 3, "Im7", "Minor tonic (bars 7–8)"],
      ["I", "m7", 3, "Im7", "Minor tonic"],
      ["bVI", "7", 3, "bVI7", "Backdoor dominant (bar 9)"],
      ["V", "7#5", 3, "V7#5", "Augmented dominant (bar 10)"],
      ["I", "m7", 3, "Im7", "Minor tonic (bar 11)"],
      ["V", "7#5", 3, "V7#5", "Turnaround (bar 12)"],
    ],
    d: "Wayne Shorter's Footprints (1966) is a 12-bar minor blues in 6/4 time. The 3-beat chord durations here simulate one 6/4 bar each. The extended tonic (four bars of Im7) gives the tune its hypnotic quality. The augmented dominant V7#5 in bars 10 and 12 adds colorful tension — the raised fifth (augmented fifth) creates a whole-tone sound before the minor tonic resolution.",
    vl: "V7#5 (the augmented dominant) has an augmented fifth — enharmonically the minor sixth — creating symmetrical whole-tone tension. The bVI7 in bar 9 is the same backdoor dominant as in minor blues.",
    ex: "Footprints (Wayne Shorter, on Miles Davis Quintet's Miles Smiles, 1966). One of Shorter's most covered compositions.",
    links: [
      { t: "▶ Footprints – Miles Davis Quintet", u: "https://www.youtube.com/results?search_query=Footprints+Miles+Davis+Quintet+Miles+Smiles+1966" },
      { t: "▶ Footprints – Wayne Shorter Quartet", u: "https://www.youtube.com/results?search_query=Footprints+Wayne+Shorter" },
    ],
  },
];
function wiki() {
  const k = $("#wk").value;
  $("#wl").innerHTML = WIKI.map((w, i) => {
    const rows = w.s
      .map((x) => {
        const sym = degRoot(k, x[0]) + x[1],
          c = parse(sym),
          th = c.T.find((t) => [2, 3, 4].includes(t.d)),
          sv = c.T.find((t) => t.d == 7 || t.d == 6);
        return `<tr><td>${x[3]}</td><td><b>${disp(sym)}</b></td><td>${c.T.map((t) => tn(c, t)).join(" ")}</td><td>${x[4]}</td><td>${th ? tn(c, th) : ""} / ${sv ? tn(c, sv) : ""}</td><td>${SC[c.T.map(lab).join(" ")] || ""}</td><td>${x[2]}</td></tr>`;
      })
      .join("");
    return `<details class="wi" id="wi-${i}"><summary class="wi-sum"><div class="wi-hd"><h3>${w.t}</h3><div class="wi-acts"><button class="p" data-w="${i}">▶ Play</button><button data-wa="${i}">Add to progression</button></div></div></summary><p class="m"><span class="bd">Draft</span> ${w.rn} · ${w.s.reduce((a, x) => a + x[2], 0)} beats</p><p>${w.d}</p><details open><summary>Chords, notes and scales in ${k}</summary><div class="tw"><table><thead><tr><th>Numeral</th><th>Chord</th><th>Notes</th><th>Function</th><th>Guide tones (3rd / 7th)</th><th>Scale choices</th><th>Beats</th></tr></thead><tbody>${rows}</tbody></table></div>${w.vl ? `<p>${w.vl}</p>` : ""}</details><p class="m">${w.ex}</p>${w.links?.length ? `<div class="wi-links">${w.links.map(l => `<a href="${l.u}" target="_blank" rel="noopener noreferrer">${l.t}</a>`).join("")}</div>` : ""}</details>`;
  }).join("");
}

// ── Chord generator ──────────────────────────────────────────────────────────
const TL = ["Diatonic", "Functional", "Colourful", "Adventurous"];
function rng(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gen(seed, N, T) {
  const r = rng(seed),
    pk = (a) => a[Math.floor(r() * a.length)];
  const D = {
      I: [1, 0, "maj7"],
      ii: [2, 2, "m7"],
      iii: [3, 4, "m7"],
      IV: [4, 5, "maj7"],
      V: [5, 7, "7"],
      vi: [6, 9, "m7"],
      vii: [7, 11, "m7b5"],
    },
    nx = {
      I: ["IV", "vi", "ii", "iii", "IV"],
      ii: ["V", "V", "vii"],
      iii: ["vi", "IV", "ii"],
      IV: ["V", "ii", "I", "ii"],
      V: ["I", "vi", "IV"],
      vi: ["ii", "ii", "IV", "V"],
      vii: ["iii", "I"],
    };
  const q = [
      T >= 2 ? ["7", "9", "13", "7b9", "7#9", "7alt"] : ["7", "7", "9"],
    ].flat(),
    sq = [];
  let s = ["I"];
  for (let i = 1; i < N; i++) s.push(pk(nx[s[i - 1]]));
  s[N - 1] = "V";
  s[N - 2] = pk(["ii", "ii", "IV"]);
  let c = s.map((k) => ({ n: D[k][0], semi: D[k][1], suf: D[k][2] }));
  if (N == 4) c[0].suf = pk(["maj7", "maj7", "6"]);
  c.forEach((x) => {
    if (x.suf == "7") x.suf = pk(q);
  });
  if (T >= 1)
    for (let i = 1; i < N - 1; i++)
      if (!/^(I|vii)$/.test(s[i]) && r() < 0.35) {
        const t = c[i],
          tr = T >= 2 && r() < 0.4;
        c[i - 1] = tr
          ? { n: (t.n % 7) + 1, semi: (t.semi + 1) % 12, suf: "7" }
          : { n: ((t.n + 3) % 7) + 1, semi: (t.semi + 7) % 12, suf: pk(q) };
      }
  if (T >= 2)
    for (let i = 1; i < N - 1; i++) {
      if (s[i] == "IV" && r() < 0.3) c[i] = { n: 4, semi: 5, suf: "m7" };
      else if (r() < 0.12) c[i] = { n: 7, semi: 10, suf: "7" };
    }
  if (T >= 3)
    for (let i = 1; i < N - 1; i++)
      if (r() < 0.35)
        c[i] = {
          ...pk([
            { n: 3, semi: 3 },
            { n: 6, semi: 8 },
            { n: 2, semi: 1 },
          ]),
          suf: "maj7",
        };
  return c;
}
