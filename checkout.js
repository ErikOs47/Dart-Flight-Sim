/* Dart-App – Checkout-Rechner (ohne DOM, läuft auch in Node).
   Findet alle Wege, einen Rest von 2–170 mit höchstens 3 Darts auszumachen (Double-Out, Bull zählt als Doppel),
   und sortiert sie nach der Erfolgschance in einem einfachen Treffermodell.

   Treffermodell (ANNAHME, siehe README): Wer auf ein Feld zielt, trifft es mit einer festen Chance; daneben landet
   der Dart im Single derselben Zahl, in den Nachbarzahlen oder außerhalb. Nach einem Fehlwurf wirft der Spieler
   mit den restlichen Darts den besten Weg für den neuen Rest. Daraus folgt z. B. warum D16 beliebt ist:
   Single 16 lässt D8 übrig, Single 8 lässt D4 usw. */
(function (root) {
  'use strict';

  const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const MAX = 170;
  const NEXT = 0.5;   // Gewicht der nächsten Aufnahme, wenn der Checkout diesmal nicht klappt (ANNAHME)

  // Felder: S1–S20, D1–D20, T1–T20, 25 (Single-Bull), Bull (50, zählt als Doppel)
  const SEG = [];
  for (let n = 1; n <= 20; n++) {
    SEG.push({ id: 'S' + n, n: n, m: 1, v: n, dbl: false });
    SEG.push({ id: 'D' + n, n: n, m: 2, v: 2 * n, dbl: true });
    SEG.push({ id: 'T' + n, n: n, m: 3, v: 3 * n, dbl: false });
  }
  SEG.push({ id: '25', n: 25, m: 1, v: 25, dbl: false });
  SEG.push({ id: 'Bull', n: 25, m: 2, v: 50, dbl: true });
  const BY = {};
  SEG.forEach((s, i) => { s.i = i; BY[s.id] = s; });
  const MISS = { id: '0', n: 0, m: 0, v: 0, dbl: false };
  const DOUBLES = SEG.filter(s => s.dbl);

  // Treffsicherheit: Chance, das gezielte Treble/Doppel/Bull zu treffen (ANNAHME, grobe Größenordnung)
  const SKILL = {
    low: { t: 0.15, d: 0.15, b: 0.06, s: 0.75 },
    mid: { t: 0.30, d: 0.30, b: 0.12, s: 0.85 },
    pro: { t: 0.45, d: 0.42, b: 0.22, s: 0.92 }
  };

  function neighbours(n) {
    const i = ORDER.indexOf(n);
    return [ORDER[(i + 19) % 20], ORDER[(i + 1) % 20]];
  }

  // Wohin landet ein Dart, der auf Feld a zielt? Liste [[Feld, Chance]], Summe 1.
  function outcomes(a, sk) {
    const o = [];
    const add = (seg, p) => { if (p > 0) o.push([seg, p]); };
    const singles = p => { for (let n = 1; n <= 20; n++) add(BY['S' + n], p / 20); };
    if (a.n === 25) {
      const hit = a.dbl ? sk.b : sk.b * 3.5, other = a.dbl ? sk.b * 3.5 : sk.b * 0.8;
      add(a, hit); add(a.dbl ? BY['25'] : BY.Bull, other); singles(1 - hit - other);
      return o;
    }
    const nb = neighbours(a.n), S = BY['S' + a.n];
    if (a.m === 3) {
      const rest = 1 - sk.t;
      add(a, sk.t); add(S, rest * 0.8); add(BY['S' + nb[0]], rest * 0.1); add(BY['S' + nb[1]], rest * 0.1);
    } else if (a.m === 2) {
      const rest = 1 - sk.d;
      add(a, sk.d); add(S, rest * 0.4); add(MISS, rest * 0.4); add(BY['S' + nb[0]], rest * 0.1); add(BY['S' + nb[1]], rest * 0.1);
    } else {
      const rest = 1 - sk.s;
      add(a, sk.s); add(BY['T' + a.n], rest * 0.2); add(BY['S' + nb[0]], rest * 0.4); add(BY['S' + nb[1]], rest * 0.4);
    }
    return o;
  }

  // Ergebnis eines Darts: 'win', 'bust' oder neuer Rest
  function step(s, seg) {
    const r = s - seg.v;
    if (r === 0) return seg.dbl ? 'win' : 'bust';
    if (r < 2) return 'bust';
    return r;
  }

  /* Bestwert V[k][s]: Chance, Rest s mit k Darts auszumachen, wenn man immer optimal zielt. */
  const tables = {};
  function table(skill) {
    if (tables[skill]) return tables[skill];
    const sk = SKILL[skill] || SKILL.mid;
    const outs = SEG.map(a => outcomes(a, sk));
    // Darts verbraucht, Rest offen: halber Wert der nächsten Aufnahme (ANNAHME), damit gerade, leicht teilbare
    // Reste (32, 40, 16 …) besser zählen als ungerade. Zweimal rechnen, damit V[3] sich selbst einschließt.
    let V = null;
    for (let it = 0; it < 3; it++) {
    const V0 = new Float64Array(MAX + 1);
    if (V) for (let s = 2; s <= MAX; s++) V0[s] = NEXT * V[3][s];
    const Vn = [V0];
    for (let k = 1; k <= 3; k++) {
      const row = new Float64Array(MAX + 1);
      for (let s = 2; s <= MAX; s++) {
        let best = 0;
        for (let i = 0; i < SEG.length; i++) {
          let p = 0;
          for (const [seg, q] of outs[i]) {
            const r = step(s, seg);
            p += q * (r === 'win' ? 1 : r === 'bust' ? 0 : Vn[k - 1][r]);
          }
          if (p > best) best = p;
        }
        row[s] = best;
      }
      Vn.push(row);
    }
    V = Vn;
    }
    return (tables[skill] = { V: V, outs: outs });
  }

  // Chance eines festen Weges (Folge von Feldern), mit k Darts; nach einem Fehlwurf optimal weiter
  function routeChance(s, route, k, skill) {
    const T = table(skill);
    function go(s, j, k) {
      if (k === 0) return T.V[0][s];
      if (j >= route.length) return T.V[k][s];
      const a = route[j];
      let p = 0;
      for (const [seg, q] of T.outs[a.i]) {
        const r = step(s, seg);
        if (r === 'win') p += q;
        else if (r === 'bust') continue;
        else if (seg === a) p += q * go(r, j + 1, k - 1);
        else p += q * T.V[k - 1][r];
      }
      return p;
    }
    return go(s, 0, k);
  }

  function canFinish(s, k) { return routes(s, k || 3, 'mid', true).length > 0; }

  /* Alle Wege für Rest s mit höchstens k Darts. Gleiche Felder in anderer Reihenfolge gelten als ein Weg;
     gezeigt wird die Reihenfolge mit der höheren Chance. Sortiert: Chance absteigend. */
  function routes(s, k, skill, quick) {
    k = Math.max(1, Math.min(3, k || 3));
    skill = SKILL[skill] ? skill : 'mid';
    const res = new Map();
    if (!(s >= 2 && s <= MAX && s === Math.round(s))) return [];
    const consider = seq => {
      const key = seq.slice(0, -1).map(x => x.i).sort((a, b) => a - b).join(',') + '|' + seq[seq.length - 1].i;
      if (quick) { res.set(key, { darts: seq }); return; }
      const p = routeChance(s, seq, k, skill), old = res.get(key);
      if (!old || p > old.p + 1e-12) res.set(key, { darts: seq, p: p });
    };
    for (const d of DOUBLES) {
      if (d.v === s) consider([d]);
    }
    if (k >= 2) for (const a of SEG) {
      const r1 = s - a.v; if (r1 < 2) continue;
      for (const d of DOUBLES) if (d.v === r1) consider([a, d]);
      if (k >= 3) for (const b of SEG) {
        const r2 = r1 - b.v; if (r2 < 2 || r2 > 50) continue;
        const d = r2 === 50 ? BY.Bull : r2 % 2 === 0 && r2 <= 40 ? BY['D' + r2 / 2] : null;
        if (d) consider([a, b, d]);
      }
    }
    const list = [...res.values()].map(r => ({
      darts: r.darts.map(x => x.id), finish: r.darts[r.darts.length - 1].id, n: r.darts.length,
      p: r.p, singleBull: r.darts.some(x => x.id === '25'), segs: r.darts
    }));
    if (quick) return list;
    // Sortierung: Chance, aber Bull/25 als Vorbereitungsdart leicht abgewertet (Profis stellen lieber über Treble/Single,
    // weil der Bull schwer zu treffen ist und ein Fehlwurf im Bull-Bereich zufällige Zahlen liefert) – Konvention, ANNAHME
    const score = r => r.p * (r.segs.slice(0, -1).some(x => x.n === 25) ? 0.94 : 1);
    list.sort((a, b) => score(b) - score(a) || a.n - b.n);
    // Standard-Weg nach vorn (wenn er mit den übrigen Darts geht); gleiche Felder, andere Reihenfolge zählen als derselbe Weg
    const st = STD[s];
    if (st && st.length <= k) {
      const key = x => x.slice(0, -1).slice().sort().join(',') + '|' + x[x.length - 1];
      const j = list.findIndex(r => key(r.darts) === key(st));
      if (j >= 0) {
        const r = list.splice(j, 1)[0];
        r.std = true; r.darts = st.slice(); r.segs = st.map(id => BY[id]); r.p = routeChance(s, r.segs, k, skill);
        list.unshift(r);
      }
    }
    return list;
  }

  // Was tun, wenn der erste Dart eines Weges im Single statt im Treble landet? Bester Weg für den neuen Rest.
  function planB(s, route, k, skill, fav) {
    const a = BY[route[0]];
    if (!a || a.m !== 3) return null;
    const r = s - a.n;
    if (k < 2 || r < 2) return null;
    const alt = routes(r, k - 1, skill);
    const f = fav ? alt.find(x => x.finish === fav && alt[0] && x.p >= 0.85 * alt[0].p) : null;   // Lieblingsdoppel, wenn kaum schlechter
    return { miss: 'S' + a.n, rest: r, route: f || alt[0] || null };
  }

  // Kein Checkout möglich: auf einen guten Rest stellen (Rest mit der höchsten Chance in der nächsten Aufnahme)
  function setupShot(s, k, skill) {
    const T = table(SKILL[skill] ? skill : 'mid');
    let best = null;
    const rec = (rest, seq) => {
      if (seq.length === k) {
        if (rest >= 2 && rest <= MAX) {
          const p = T.V[3][rest];
          if (!best || p > best.p + 1e-12 || (Math.abs(p - best.p) < 1e-12 && seq.length < best.darts.length)) best = { darts: seq.slice().sort((x, y) => y.v - x.v).map(x => x.id), rest: rest, p: p };
        }
        return;
      }
      for (const a of SEG) if (rest - a.v >= 2) rec(rest - a.v, seq.concat([a]));
    };
    if (s > MAX + 60 * k) return null;
    rec(s, []);
    return best;
  }

  function bogeys() {
    const b = [];
    for (let s = 2; s <= MAX; s++) if (!canFinish(s, 3)) b.push(s);
    return b;
  }

  /* Standard-Wege 170–41 aus einer verbreiteten Checkout-Tabelle (G. Wessendorf, Uni Münster,
     https://www.uni-muenster.de/IT.GuidoWessendorf/checkout.html; deckt sich weitgehend mit dartbase.com/outchart1.htm).
     Bei „6/10“-Alternativen ist die erste übernommen. Unter 41: gerade Reste direkt aufs Doppel, ungerade mit einem
     Single auf den nächsten guten Rest (32, 16, 8, 4, 2). */
  const STD_LIST = [
    '170:T20 T20 Bull',
    '167:T20 T19 Bull',
    '164:T20 T18 Bull',
    '161:T20 T17 Bull',
    '160:T20 T20 D20',
    '158:T20 T20 D19',
    '157:T20 T19 D20',
    '156:T20 T20 D18',
    '155:T20 T19 D19',
    '154:T20 T18 D20',
    '153:T20 T19 D18',
    '152:T20 T20 D16',
    '151:T20 T17 D20',
    '150:T20 T18 D18',
    '149:T20 T19 D16',
    '148:T20 T20 D14',
    '147:T20 T17 D18',
    '146:T20 T18 D16',
    '145:T20 T19 D14',
    '144:T20 T20 D12',
    '143:T20 T17 D16',
    '142:T20 T14 D20',
    '141:T20 T19 D12',
    '140:T20 T20 D10',
    '139:T20 T13 D20',
    '138:T20 T18 D12',
    '137:T20 T19 D10',
    '136:T20 T20 D8',
    '135:T20 T17 D12',
    '134:T20 T16 D13',
    '133:T20 T19 D8',
    '132:T20 T16 D12',
    '131:T19 T14 D16',
    '130:T20 T20 D5',
    '129:T19 T16 D12',
    '128:T18 T14 D16',
    '127:T20 T17 D8',
    '126:T19 T19 D6',
    '125:T18 T19 D7',
    '124:T20 T14 D11',
    '123:T19 T16 D9',
    '122:T18 T18 D7',
    '121:T20 T11 D14',
    '120:T20 S20 D20',
    '119:T19 T12 D13',
    '118:T20 S18 D20',
    '117:T19 S20 D20',
    '116:T19 S19 D20',
    '115:T20 S15 D20',
    '114:T19 S17 D20',
    '113:T19 S16 D20',
    '112:T20 T12 D8',
    '111:T19 S14 D20',
    '110:T20 T10 D10',
    '109:T20 S9 D20',
    '108:T20 S16 D16',
    '107:T19 T10 D10',
    '106:T20 T10 D8',
    '105:T20 S13 D16',
    '104:T19 S15 D16',
    '103:T19 S6 D20',
    '102:T20 S10 D16',
    '101:T20 S9 D16',
    '100:T20 D20',
    '99:T19 S10 D16',
    '98:T20 D19',
    '97:T19 D20',
    '96:T20 D18',
    '95:T19 D19',
    '94:T18 D20',
    '93:T19 D18',
    '92:T20 D16',
    '91:T17 D20',
    '90:T20 D15',
    '89:T19 D16',
    '88:T20 D14',
    '87:T17 D18',
    '86:T18 D16',
    '85:T15 D20',
    '84:T20 D12',
    '83:T17 D16',
    '82:Bull D16',
    '81:T19 D12',
    '80:T20 D10',
    '79:T19 D11',
    '78:T18 D12',
    '77:T19 D10',
    '76:T20 D8',
    '75:T17 D12',
    '74:T14 D16',
    '73:T19 D8',
    '72:T16 D12',
    '71:T13 D16',
    '70:T18 D8',
    '69:T19 D6',
    '68:T20 D4',
    '67:T9 D20',
    '66:T10 D18',
    '65:T11 D16',
    '64:T16 D8',
    '63:T13 D12',
    '62:T10 D16',
    '61:T15 D8',
    '60:S20 D20',
    '59:S19 D20',
    '58:S18 D20',
    '57:S17 D20',
    '56:T16 D4',
    '55:S15 D20',
    '54:S14 D20',
    '53:S13 D20',
    '52:S12 D20',
    '51:S11 D20',
    '50:S10 D20',
    '49:S9 D20',
    '48:S16 D16',
    '47:S7 D20',
    '46:S6 D20',
    '45:S13 D16',
    '44:S12 D16',
    '43:S3 D20',
    '42:S10 D16',
    '41:S9 D16'
  ];
  const STD = {};
  STD_LIST.forEach(l => { const [k, v] = l.split(':'); STD[+k] = v.split(' '); });
  for (let s = 2; s <= 40; s++) {
    if (s % 2 === 0) STD[s] = ['D' + s / 2];
    else { const t = [32, 16, 8, 4, 2].find(x => x < s && s - x <= 20) || 2; STD[s] = ['S' + (s - t), 'D' + t / 2]; }
  }
  function standard(s) { return STD[s] ? STD[s].slice() : null; }

  const api = { routes: routes, standard: standard, planB: planB, setupShot: setupShot, canFinish: canFinish, bogeys: bogeys, routeChance: routeChance,
    doubles: DOUBLES.map(d => d.id), SKILL: SKILL, MAX: MAX, seg: id => BY[id] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DartCheckout = api;
})(typeof window !== 'undefined' ? window : this);
