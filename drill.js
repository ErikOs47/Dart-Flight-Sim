/* Dart-App – Checkout-Karteikarten: Logik ohne DOM (läuft auch in Node).
   1. variants(): die 1–3 üblichen Wege für einen Rest (Standard-Weg zuerst, dann Alternativen nach Regeln).
   2. Karteikasten nach Leitner: jede Zahl liegt in einem Fach 0–5 (0 = neu). „Gewusst“ schiebt ein Fach weiter,
      „Nicht gewusst“ zurück in Fach 1. Nicht gewusste Zahlen werden häufiger gezogen als sichere.
   Oberfläche: drill-ui.js. Wege und Chancen: checkout.js. */
(function (root) {
  'use strict';
  const CO = typeof module !== 'undefined' && module.exports ? require('./checkout.js') : root.DartCheckout;

  /* ---------- 1. Übliche Wege ---------- */
  // Die Alternativen stammen NICHT aus einer Tabelle (die Quellen sind hier nicht erreichbar), sondern aus Regeln, die
  // übliche Praxis abbilden; innerhalb der Regeln entscheidet die Chance im Modell von checkout.js:
  //  - Weg 1 ist immer der Standard-Weg der Tabelle in checkout.js.
  //  - Weitere Wege brauchen höchstens so viele Darts wie der Standard-Weg.
  //  - Aufbau-Darts bei 3-Dart-Wegen: Treble 20/19/18/17 (auch doppelt, z. B. T19 T19 Bull) oder 16/15 (einmal).
  //    Bei Wegen mit höchstens 2 Darts ist jedes Treble oder Single als Aufbau erlaubt, solange danach ein gängiges
  //    Doppel bleibt (so entstehen Wege wie T10 D20 für 70). Nie ein Doppel oder Bull als Aufbau.
  //  - Letzter Dart: ein gängiges Doppel (D20, D16, D8, D10, D12, D18, D4, D14); Bull nur nach Treble-Aufbau oder allein.
  //  - Zuerst Alternativen mit anderem Doppel, danach auch gleiches Doppel mit anderem Aufbau.
  const BIG = ['T20', 'T19', 'T18', 'T17'], SECOND = ['T16', 'T15'];
  const DBL = ['D20', 'D16', 'D8', 'D10', 'D12', 'D18', 'D4', 'D14', 'Bull'];
  const key = ids => ids.slice(0, -1).slice().sort().join(',') + '|' + ids[ids.length - 1];

  function variants(s, skill, want) {
    want = want || 3;
    if (!(s >= 2 && s <= CO.MAX && s === Math.round(s))) return [];
    const std = CO.standard(s);
    if (!std) return [];
    const all = CO.routes(s, 3, skill || 'mid');
    const stdRoute = all.find(r => key(r.darts) === key(std));
    if (!stdRoute) return [];
    const out = [Object.assign({}, stdRoute, { kind: 'Standard' })];
    const trebles = new Set(BIG.concat(SECOND));
    const ok = r => {
      if (r.n > std.length || key(r.darts) === key(std) || !DBL.includes(r.finish)) return false;
      const prep = r.darts.slice(0, -1);
      if (r.finish === 'Bull' && prep.some(id => id[0] !== 'T')) return false;
      const seen = {};
      return prep.every(id => {
        if (id[0] === 'T') { if ((r.n > 2 && !trebles.has(id)) || (seen[id] && !BIG.includes(id))) return false; seen[id] = 1; return true; }
        return id[0] === 'S' && id !== '25' && r.n <= 2;   // Single nur als Aufbau vor dem Doppel
      });
    };
    const pool = all.filter(ok);
    const used = new Set([std[std.length - 1]]);
    for (let pass = 0; pass < 2 && out.length < want; pass++) {
      for (const r of pool) {
        if (out.length >= want) break;
        if (out.some(o => key(o.darts) === key(r.darts))) continue;
        if (pass === 0 && used.has(r.finish)) continue;
        out.push(Object.assign({}, r, { kind: 'Alternative' }));
        used.add(r.finish);
      }
    }
    return out;
  }

  /* ---------- 2. Karteikasten (Leitner) ---------- */
  const RANGES = [
    { id: 'alle', label: 'Alle 41–170', lo: 41, hi: 170 },
    { id: 'hoch', label: '101–170', lo: 101, hi: 170 },
    { id: 'mitte', label: '41–100', lo: 41, hi: 100 },
    { id: 'tief', label: 'Unter 41', lo: 2, hi: 40 }
  ];
  const WEIGHT = [6, 8, 4, 2, 1, 0.4];   // je Fach 0 (neu) … 5 (sicher): Gewicht beim Ziehen
  const TOP = 5;

  function rangeOf(id) { return RANGES.find(r => r.id === id) || RANGES[0]; }
  // Alle Reste eines Bereichs, die einen Standard-Weg haben (ohne „Bogey-Zahlen“)
  function scores(rangeId) {
    const r = rangeOf(rangeId), list = [];
    for (let s = r.lo; s <= r.hi; s++) if (CO.standard(s) && CO.canFinish(s, 3)) list.push(s);
    return list;
  }
  const boxOf = (state, s) => (state.box && state.box[s]) || 0;

  // Nächste Karte: gewichtet zufällig, nicht dieselbe wie eben. rng: () => [0,1) (für Tests austauschbar)
  function pick(state, list, rng, last) {
    rng = rng || Math.random;
    const cand = list.length > 1 ? list.filter(s => s !== last) : list;
    if (!cand.length) return null;
    let sum = 0;
    const w = cand.map(s => { const x = WEIGHT[boxOf(state, s)]; sum += x; return x; });
    let t = rng() * sum;
    for (let i = 0; i < cand.length; i++) { t -= w[i]; if (t < 0) return cand[i]; }
    return cand[cand.length - 1];
  }
  // Antwort verbuchen; Rückgabe: neues Fach
  function answer(state, s, known) {
    state.box = state.box || {}; state.seen = state.seen || {};
    // Neue Karte + gewusst: Fach 2 (gilt erst nach einer zweiten richtigen Antwort als sicher); sonst ein Fach weiter
    const b = known ? Math.min(TOP, Math.max(1, boxOf(state, s)) + 1) : 1;
    state.box[s] = b; state.seen[s] = (state.seen[s] || 0) + 1;
    return b;
  }
  // Stand: neu / zum Üben (Fach 1–2) / sicher (Fach 3–5)
  function stats(state, list) {
    const c = { neu: 0, ueben: 0, sicher: 0, n: list.length };
    list.forEach(s => { const b = boxOf(state, s); if (b === 0) c.neu++; else if (b <= 2) c.ueben++; else c.sicher++; });
    return c;
  }

  const api = { variants: variants, RANGES: RANGES, scores: scores, pick: pick, answer: answer, stats: stats, boxOf: boxOf, WEIGHT: WEIGHT, TOP: TOP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DartDrill = api;
})(typeof window !== 'undefined' ? window : this);
