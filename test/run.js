/* Rechentests ohne Browser: node test/run.js */
const assert = require('assert');
const PH = require('../physics.js'), ME = require('../measure.js');
const D = PH.D;
function dart(over) {
  return Object.assign({ wt: 24, bar: 50.05, dia: 7.07, cg: 40, tip: 25, shaft: 30, shape: 'n2', size: 1, wear: 0, grip: 51,
    ang: 0, h: 1.65, v: 8, xb: 2.2, psi: 0, delta: 0, eps: 0, wp: 0, wy: 0, spin: 10 * Math.PI, wind: 0 }, over || {});
}
// 1. Physik: Bull wird getroffen, Kennwerte plausibel
{
  const p = dart(); p.ang = PH.solveAng(p, 0.0005);
  const r = PH.sim3(p, true);
  assert(Math.abs(r.y - PH.YB) < 1e-3, 'Bull verfehlt: ' + r.y);
  assert(r.T > 0.2 && r.T < 0.4, 'Flugzeit ' + r.T);
  assert(-r.th / D > 0 && -r.th / D < 20, 'Steckwinkel ' + (-r.th / D));
  console.log('Physik ok: Abwurf', (p.ang / D).toFixed(2), '° Flugzeit', (r.T * 1000).toFixed(0), 'ms Steckwinkel', (-r.th / D).toFixed(2), '°');
}
// 2. Messung: simulierten Wurf in Pixel umrechnen, markieren, Parameter zurückgewinnen
{
  const p = dart({ v: 6.2, wp: -300 * D, delta: 3 * D, grip: 55 }); p.ang = PH.solveAng(p, 0.0005);
  const g = PH.geom(p), r = PH.sim3(p, true), wtot = p.wp + PH.gripRate(g, p);
  const pxm = 900, L = g.len * 1e-3, sc = g.sCG * 1e-3;   // 900 px je Meter, Wurf nach links
  const toPx = (x, y) => ({ x: 1800 - x * pxm, y: 400 - (y - p.h) * pxm });
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  const marks = [];
  for (let i = 0; i < 20; i++) {           // 240 Bilder/s, 20 Bilder
    const t = i / 240, f = r.frames.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a);
    const tip = toPx(f.x + sc * Math.cos(f.th), f.y + sc * Math.sin(f.th)), tail = toPx(f.x - (L - sc) * Math.cos(f.th), f.y - (L - sc) * Math.sin(f.th));
    [tip, tail].forEach(q => { q.x += rnd(); q.y += rnd(); });   // ±0,5 px Markierfehler
    marks.push({ t: 1 + t, tip: tip, tail: tail });
  }
  const bull = toPx(p.xb, PH.YB);
  const m = ME.fitThrow(marks, { dartLen: L, cgFrac: sc / L, ref: { x: bull.x, y: bull.y, h: PH.YB, board: true } });
  console.log('Messung: v', m.v.toFixed(2), '±', m.se.v.toFixed(2), '(soll 6.20)  Bahn', (m.gam / D).toFixed(1), '(soll', (p.ang / D).toFixed(1) + ')  Anstell',
    (m.alpha / D).toFixed(1), '±', (m.se.alpha / D).toFixed(1), '(soll 3.0)  Nickrate', (m.wp / D).toFixed(0), '±', (m.se.wp / D).toFixed(0), '(soll', (wtot / D).toFixed(0) + ')  h', m.h.toFixed(3), 'xb', m.xb.toFixed(3));
  assert(m.dir === -1);
  assert(Math.abs(m.v - 6.2) < 0.15, 'v');
  assert(Math.abs(m.gam - p.ang) < 1.5 * D, 'Bahnwinkel');
  assert(Math.abs(m.alpha - 3 * D) < 2.5 * D, 'Anstellwinkel');
  assert(Math.abs(m.wp - wtot) < 120 * D, 'Nickrate');
  assert(Math.abs(m.h - p.h) < 0.01 && Math.abs(m.xb - p.xb) < 0.03, 'Höhe/Abstand');
}
// 3. Gemessener Dart: Rückrechnung trifft Gesamtmasse und Schwerpunkt exakt
{
  const m = { mass: 23.8, cgTip: 52, tip: 26, bar: 48, dia: 7.1, shaft: 34, shape: 'n2' };
  const r = PH.fromMeasured(m); assert(r.ok, r.err);
  const g = PH.geom(dart({ wt: r.wt, cg: r.cg, tip: m.tip, bar: m.bar, dia: m.dia, shaft: m.shaft }));
  assert(Math.abs(g.Mg - m.mass) < 1e-9 && Math.abs(g.sCG - m.cgTip) < 1e-9, 'Rückrechnung');
  assert(!PH.fromMeasured(Object.assign({}, m, { cgTip: 140 })).ok, 'unplausibler Schwerpunkt muss abgelehnt werden');
  console.log('Mein Dart ok: Barrel', r.wt.toFixed(2), 'g, Barrel-Schwerpunkt', r.cg.toFixed(1), '%');
}
// 4. Eigene Streuung: doppelte Streuung -> etwa doppelte Trefferstreuung, null = Standard
{
  const p = dart(); p.ang = PH.solveAng(p, 0.0005);
  const sd = sc => { const m = sc.reduce((a, q) => a + q[1], 0) / sc.length; return Math.sqrt(sc.reduce((a, q) => a + (q[1] - m) ** 2, 0) / sc.length); };
  const S = PH.SIG, k = PH.K_SCATTER, base = { v: S.v * k, ang: S.ang * k, delta: S.delta * k, wp: S.wp * k, h: S.h * k };
  const s0 = sd(PH.scatter(p, k)), s1 = sd(PH.scatter(p, k, base)), s2 = sd(PH.scatter(p, k, { v: 2 * base.v, ang: 2 * base.ang, delta: 2 * base.delta, wp: 2 * base.wp, h: 2 * base.h }));
  assert(Math.abs(s0 - s1) < 1e-9, 'Standard');
  assert(s2 / s1 > 1.8 && s2 / s1 < 2.2, 'Skalierung ' + s2 / s1);
  console.log('Streuung ok: vertikal', s1.toFixed(1), 'mm ->', s2.toFixed(1), 'mm');
}
// 5. Einschlag: fest steckender Dart kippt kaum nach; bei sehr schwachem Board kippt das Heck nach unten weg
{
  const p = dart({ v: 6, wp: -412 * D, delta: 2.9 * D, tip: 26 }); p.ang = PH.solveAng(p, 0.0005);
  const r = PH.sim3(p, false), g = PH.geom(p), im = PH.impact(p, r, g), s0 = -r.th / D;
  assert(im.held && Math.abs(im.steck - s0) < 3, 'Steckwinkel im Board ' + im.steck + ' vs Auftreffen ' + s0);
  assert(Math.abs(im.e - Math.min(p.tip, 0.5 * g.M * r.vax * r.vax / PH.F_RES * 1000)) < 1e-6, 'Eindringtiefe');
  const soft = PH.impact(p, r, g, 10); assert(!soft.held && soft.steck < s0, 'weiches Board muss abkippen');
  console.log('Einschlag ok: Auftreffen', s0.toFixed(1), '° -> im Board', im.steck.toFixed(1), '°, Tiefe', im.e.toFixed(1), 'mm');
}
// 6. Kalibrierung aus 6 Zeitlupenvideos des Nutzers (Nov. 2026, Maßstab Zollstock): mittlerer Wurf 6,35 m/s, Anstellwinkel +13,9°,
//    Nickrate −72 °/s, 25-g-Dart. Mit Flight-Faktor 0,8 steckt der Dart steiler als mit 1 (Foto: 24–29°, Modell darunter).
{
  const r0 = PH.fromMeasured({ mass: 25, cgTip: 50, tip: 26, bar: 50, dia: 7, shaft: 35, shape: 'n2' });
  const steck = kfl => { const p = dart({ wt: r0.wt, cg: r0.cg, tip: 26, bar: 50, dia: 7, shaft: 35, grip: 50, v: 6.35, xb: 1.6, delta: 13.9 * D, wp: -72 * D, kfl: kfl });
    p.ang = PH.solveAng(p, 0.0005); const r = PH.sim3(p, false); return PH.impact(p, r, PH.geom(p)).steck; };
  const s8 = steck(0.8), s1 = steck(1);
  assert(s8 > 12 && s8 < 26, 'kalibriert ' + s8);
  assert(s8 > s1 + 2, 'Faktor 0,8 muss steiler stecken als 1: ' + s8 + ' / ' + s1);
  console.log('Kalibrierung ok: Steckwinkel mit Faktor 0,8', s8.toFixed(1), '°, mit Faktor 1', s1.toFixed(1), '°');
}
// Checkout-Rechner: Wege rechnen richtig, Bogey-Zahlen, Standard-Tabelle gültig
{
  const CO = require('../checkout.js');
  assert.deepStrictEqual(CO.bogeys(), [159, 162, 163, 165, 166, 168, 169], 'Bogey-Zahlen');
  const val = id => CO.seg(id).v;
  let n = 0;
  for (let s = 2; s <= 170; s++) for (let k = 1; k <= 3; k++) {
    const rs = CO.routes(s, k);
    rs.forEach(r => {
      assert(r.n <= k, 'zu viele Darts ' + s);
      assert.strictEqual(r.darts.reduce((a, id) => a + val(id), 0), s, 'Summe falsch ' + s + ' ' + r.darts);
      assert(CO.seg(r.finish).dbl, 'kein Doppel am Ende ' + s);
      assert(r.p > 0 && r.p <= 1, 'Chance ' + r.p);
    });
    n += rs.length;
    const st = CO.standard(s);
    if (st) {
      assert.strictEqual(st.reduce((a, id) => a + val(id), 0), s, 'Standard-Weg falsch ' + s);
      assert(CO.seg(st[st.length - 1]).dbl, 'Standard ohne Doppel ' + s);
      if (k === 3) assert(rs[0].std, 'Standard nicht vorn ' + s);
    }
  }
  assert.deepStrictEqual(CO.routes(170, 3).map(r => r.darts.join(' ')), ['T20 T20 Bull']);
  assert.strictEqual(CO.routes(40, 1)[0].darts.join(' '), 'D20');
  assert.strictEqual(CO.routes(99, 1).length, 0);
  const a = CO.routes(32, 1, 'mid')[0].p, b = CO.routes(32, 1, 'pro')[0].p;
  assert(b > a, 'Profi trifft öfter');
  console.log('Checkout ok:', n, 'Wege (alle Reste, 1–3 Darts), 32 mit einem Dart', (a * 100).toFixed(0), '% (Modell)');
}
console.log('alle Tests ok');
