/* Dart-App – Oberfläche der Checkout-Karteikarten (im Bereich „Checkout“, Umschalter Rechner | Karteikarten).
   Logik: drill.js, Wege und Chancen: checkout.js.
   Trainingsfortschritt nach dem Vorbild der Health-App: Kacheln (sicher, heute), Wochendiagramm, Highlights,
   Wackelkandidaten. Dafür ein Tagesprotokoll im Zustand (log: Datum -> [Karten, gewusst]). */
(function () {
'use strict';
const $ = id => document.getElementById(id), CO = window.DartCheckout, DR = window.DartDrill;
const KEY = 'dartapp.drill.v1', CO_KEY = 'dartapp.checkout.v1', LOG_DAYS = 120;
const fmtN = x => x.toLocaleString('de-DE');

/* ---------- Zustand ---------- */
let st = { range: 'alle', box: {}, seen: {}, miss: {}, log: {}, last: null };
try {
  const r = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (r) {
    if (DR.RANGES.some(x => x.id === r.range)) st.range = r.range;
    const lim = { box: [1, DR.TOP], seen: [0, 1e6], miss: [0, 1e6] };
    Object.keys(lim).forEach(k => {
      if (r[k] && typeof r[k] === 'object') Object.keys(r[k]).forEach(s => {
        const v = +r[k][s];
        if (+s >= 2 && +s <= CO.MAX && v >= lim[k][0] && v <= lim[k][1]) st[k][s] = Math.round(v);
      });
    });
    if (r.log && typeof r.log === 'object') Object.keys(r.log).forEach(d => {
      const v = r.log[d];
      if (/^\d{4}-\d\d-\d\d$/.test(d) && Array.isArray(v) && v[0] >= 0 && v[1] >= 0 && v[1] <= v[0]) st.log[d] = [Math.round(v[0]), Math.round(v[1])];
    });
    if (r.last >= 2 && r.last <= CO.MAX) st.last = r.last;
  }
} catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
// Treffsicherheit wie im Rechner eingestellt (für die Prozentwerte)
function skill() {
  try { const r = JSON.parse(localStorage.getItem(CO_KEY) || 'null'); if (r && CO.SKILL[r.skill]) return r.skill; } catch (e) {}
  return 'mid';
}
// Datum als JJJJ-MM-TT in Ortszeit
const day = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const daysAgo = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
function logAnswer(known) {
  const k = day(new Date()), v = st.log[k] || [0, 0];
  v[0]++; if (known) v[1]++;
  st.log[k] = v;
  const keys = Object.keys(st.log).sort();
  while (keys.length > LOG_DAYS) delete st.log[keys.shift()];
}

let cur = null, shown = false, list = [];

/* ---------- Darstellung ---------- */
function chip(id) {
  const c = id === 'Bull' ? 'bull' : id === '25' ? 'sb' : id[0] === 'T' ? 't' : id[0] === 'D' ? 'd' : 's';
  const txt = id[0] === 'S' ? id.slice(1) : id;
  const title = id === 'Bull' ? 'Bull (50, zählt als Doppel)' : id === '25' ? 'Single-Bull (25)' : id[0] === 'T' ? 'Triple ' + id.slice(1) : id[0] === 'D' ? 'Doppel ' + id.slice(1) : 'Single ' + id.slice(1);
  return '<span class="f ' + c + '" title="' + title + '">' + txt + '</span>';
}
const path = ids => '<span class="path">' + ids.map(chip).join('') + '</span>';
const bar = p => '<span class="bar" title="Chance im Modell"><i style="width:' + Math.round(p * 100) + '%"></i></span><span class="pc">' + Math.round(p * 100) + ' %</span>';
const dartsText = n => n + (n === 1 ? ' Dart' : ' Darts');
const BOXNAME = ['neu', 'Fach 1', 'Fach 2', 'Fach 3', 'Fach 4', 'Fach 5'];

function renderRanges() {
  $('drR').innerHTML = DR.RANGES.map(r => '<button data-r="' + r.id + '" aria-pressed="' + (r.id === st.range) + '">' + r.label + '</button>').join('');
}

// Kleine Symbole für die Kachel-Überschriften (wie die Kategorie-Symbole in Health)
const ICON = {
  check: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="currentColor"/><path d="M4.8 8.2l2.1 2.1 4.3-4.6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  flame: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8.6 1c.4 2.2 3.9 3.9 3.9 7.6A4.5 4.5 0 0 1 8 13.1a4.5 4.5 0 0 1-4.5-4.5c0-1.9 1-3 1.9-3.9 0 1.4.6 2.3 1.4 2.7C6.6 4.8 7.6 2.6 8.6 1z"/></svg>',
  chart: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="8" width="3" height="6.5" rx="1" fill="currentColor"/><rect x="6.5" y="4.5" width="3" height="10" rx="1" fill="currentColor"/><rect x="11.5" y="1.5" width="3" height="13" rx="1" fill="currentColor"/></svg>',
  star: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.2l2 4.3 4.6.5-3.4 3.1 1 4.6L8 11.3l-4.2 2.4 1-4.6L1.4 6l4.6-.5z"/></svg>'
};

// Wochendiagramm (SVG): Balken je Tag, gestapelt gewusst / nicht gewusst, Durchschnittslinie
function weekChart(days) {
  const W = 320, H = 150, top = 14, bot = 22, n = days.length, gap = 10, bw = (W - gap * (n - 1)) / n;
  const max = Math.max(4, ...days.map(d => d.n)), nice = Math.ceil(max / 5) * 5, y = v => top + (H - top - bot) * (1 - v / nice);
  const act = days.filter(d => d.n > 0), avg = act.length ? days.reduce((a, d) => a + d.n, 0) / n : 0;
  let s = '<svg class="hchart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Karten pro Tag, letzte 7 Tage">';
  s += '<line class="gl" x1="0" x2="' + W + '" y1="' + y(nice) + '" y2="' + y(nice) + '"/><line class="gl" x1="0" x2="' + W + '" y1="' + y(0) + '" y2="' + y(0) + '"/>';
  s += '<text x="' + W + '" y="' + (y(nice) - 4) + '" text-anchor="end">' + nice + '</text>';
  days.forEach((d, i) => {
    const x = i * (bw + gap);
    if (!d.n) s += '<rect class="b0" x="' + x + '" y="' + (y(0) - 2) + '" width="' + bw + '" height="2" rx="1"/>';
    else {
      const hk = y(0) - y(d.ok), hn = y(d.ok) - y(d.n);
      if (d.ok) s += '<rect class="bk" x="' + x + '" y="' + y(d.ok) + '" width="' + bw + '" height="' + hk + '" rx="2"/>';
      if (d.n - d.ok) s += '<rect class="bn" x="' + x + '" y="' + y(d.n) + '" width="' + bw + '" height="' + Math.max(hn - 1, 1) + '" rx="2"/>';
    }
    s += '<text x="' + (x + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle"' + (i === n - 1 ? ' class="today"' : '') + '>' + d.lab + '</text>';
  });
  if (avg > 0) s += '<line class="avg" x1="0" x2="' + W + '" y1="' + y(avg) + '" y2="' + y(avg) + '"/>';
  return s + '</svg>';
}

function renderStat() {
  const c = DR.stats(st, list), pct = x => (c.n ? 100 * x / c.n : 0);
  const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const days = [];
  for (let i = 6; i >= 0; i--) { const d = daysAgo(i), v = st.log[day(d)] || [0, 0]; days.push({ n: v[0], ok: v[1], lab: i === 0 ? 'Heute' : WD[d.getDay()] }); }
  const prev = [];
  for (let i = 13; i >= 7; i--) { const v = st.log[day(daysAgo(i))] || [0, 0]; prev.push({ n: v[0], ok: v[1] }); }
  const sum = a => a.reduce((x, d) => x + d.n, 0), sumOk = a => a.reduce((x, d) => x + d.ok, 0);
  const today = days[6], wk = sum(days), wkOk = sumOk(days), pw = sum(prev);
  let streak = 0; for (let i = 0; i < LOG_DAYS; i++) { const v = st.log[day(daysAgo(i))]; if (v && v[0] > 0) streak++; else if (i > 0) break; }
  const rate = wk ? Math.round(100 * wkOk / wk) : null;

  // Highlight in einem Satz (wie die Highlights in Health)
  let hi;
  if (!wk) hi = 'Noch keine Karten in den letzten 7 Tagen. Ein paar Minuten am Tag reichen, um die Wege fest im Kopf zu haben.';
  else if (pw && wk > pw) hi = 'Diese Woche hast du <b>' + fmtN(wk) + ' Karten</b> geübt, ' + fmtN(wk - pw) + ' mehr als in der Woche davor.';
  else if (pw && wk < pw) hi = 'Diese Woche <b>' + fmtN(wk) + ' Karten</b>, in der Woche davor waren es ' + fmtN(pw) + '.';
  else hi = 'In den letzten 7 Tagen hast du <b>' + fmtN(wk) + ' Karten</b> geübt und ' + rate + ' % davon gewusst.';
  // Wackelkandidaten: zuletzt nicht gewusst (Fach 1), am häufigsten daneben
  const weak = list.filter(s => DR.boxOf(st, s) === 1).sort((a, b) => (st.miss[b] || 0) - (st.miss[a] || 0) || a - b).slice(0, 6);

  let h = '<div class="hgrid">';
  h += '<div class="ht" data-c="green"><p class="hl">' + ICON.check + 'Sicher</p><p class="hv"><b>' + c.sicher + '</b><span>von ' + c.n + '</span></p>' +
    '<div class="hdist" role="img" aria-label="' + c.sicher + ' sicher, ' + c.ueben + ' zum Üben, ' + c.neu + ' neu"><i class="g" style="width:' + pct(c.sicher) + '%"></i><i class="a" style="width:' + pct(c.ueben) + '%"></i></div>' +
    '<p class="hkey"><span><i style="background:var(--green)"></i>sicher</span><span><i style="background:var(--amber)"></i>' + c.ueben + ' üben</span><span><i style="background:var(--hair)"></i>' + c.neu + ' neu</span></p></div>';
  h += '<div class="ht" data-c="red"><p class="hl">' + ICON.flame + 'Heute</p><p class="hv"><b>' + today.n + '</b><span>' + (today.n === 1 ? 'Karte' : 'Karten') + '</span></p>' +
    '<p class="hsub">' + (today.n ? today.ok + ' gewusst' : 'noch keine') + '</p><p class="hsub">' + (streak > 1 ? streak + ' Tage in Folge' : streak === 1 ? 'Seit heute dabei' : 'Serie startet mit der ersten Karte') + '</p></div>';
  h += '</div>';
  h += '<div class="ht hweek" data-c="amber"><div class="hhead"><p class="hl">' + ICON.chart + 'Letzte 7 Tage</p>' +
    (rate != null ? '<p class="hl"><span class="hr">' + rate + ' % gewusst</span></p>' : '') + '</div>' +
    '<p class="hv sm"><b>' + (wk ? fmtN(Math.round(wk / 7 * 10) / 10) : '0') + '</b><span>Karten pro Tag im Schnitt</span></p>' + weekChart(days) +
    '<p class="hkey"><span><i style="background:var(--green)"></i>gewusst</span><span><i style="background:var(--red)"></i>nicht gewusst</span><span>– – Durchschnitt</span></p></div>';
  h += '<div class="ht hhigh"><p class="hl" style="color:var(--ink)">' + ICON.star + 'Highlight</p><p class="txt" style="margin-top:8px">' + hi + '</p>';
  if (weak.length) h += '<p class="hsub" style="margin-top:12px">Wackelkandidaten, zum Üben antippen:</p><div class="wk">' +
    weak.map(s => '<button data-s="' + s + '" aria-label="' + s + ' üben">' + s + (st.miss[s] > 1 ? '<span>' + st.miss[s] + '×</span>' : '') + '</button>').join('') + '</div>';
  h += '</div>';
  $('drStat').innerHTML = h;
}

function front() {
  const s = cur, b = DR.boxOf(st, s);
  $('drCard').className = 'drcard front';
  $('drCard').innerHTML = '<p class="tag"><span>Rest</span><span>' + BOXNAME[b] + '</span></p><p class="drnum">' + s + '</p><p class="drsub">Wie machst du ' + s + ' aus?<span class="mu">Höchstens 3 Darts, Doppel am Ende (Bull zählt). Tippen zum Aufdecken.</span></p>';
  $('drBtns').innerHTML = '<button id="drShow" class="pri wide">Weg aufdecken</button>';
}

function planBText(r) {
  const b = CO.planB(cur, r.darts, 3, skill(), null);
  if (!b) return '';
  return '<p class="planb">Nur die ' + b.miss.slice(1) + ' getroffen? Rest ' + b.rest + ': ' + (b.route ? path(b.route.darts) : 'kein Checkout mehr, gut stellen') + '</p>';
}

function back() {
  const s = cur, vs = DR.variants(s, skill());
  let h = '<p class="tag"><span>Rest <b class="drnum sm">' + s + '</b></span><span>' + vs.length + (vs.length === 1 ? ' Weg' : ' Wege') + '</span></p>';
  vs.forEach((v, i) => {
    const std = v.kind === 'Standard';
    h += '<div class="drv' + (std ? ' std' : '') + '"><p class="vt">' + (std ? 'Standard-Weg' : 'Alternative') + ' <span class="mu">· ' + dartsText(v.n) + (v.n < vs[0].n ? ', kürzer' : '') + '</span></p>' +
      path(v.darts) + '<div class="meta">' + bar(v.p) + '<span>Chance im Modell</span></div>' + (i === 0 ? planBText(v) : '') + '</div>';
  });
  if (vs.length === 1) h += '<p class="note">Für diesen Rest ist nur ein Weg üblich.</p>';
  $('drCard').className = 'drcard back';
  $('drCard').innerHTML = h;
  $('drBtns').innerHTML = '<p class="drq">Hattest du den Weg im Kopf?</p><div class="drrow"><button id="drNo" class="no">Nicht gewusst</button><button id="drYes" class="yes">Gewusst</button></div>';
}

function show(s) {
  list = DR.scores(st.range);
  cur = s; shown = false;
  renderStat();
  if (cur == null) { $('drCard').className = 'drcard'; $('drCard').innerHTML = '<p class="big-msg">Keine Karten</p>'; $('drBtns').innerHTML = ''; return; }
  st.last = cur; save();
  front();
  focusPrimary();
}
function next() { list = DR.scores(st.range); show(DR.pick(st, list, Math.random, st.last)); }
// Tastatur: Fokus auf die Hauptschaltfläche, damit Enter/Leertaste weitergeht (am Handy bleibt die Tastatur zu)
function focusPrimary() {
  if (!matchMedia('(pointer:fine)').matches || $('coDrill').hidden) return;
  const b = $('drShow') || $('drYes'); if (b) b.focus({ preventScroll: true });
}
function reveal() { if (cur == null || shown) return; shown = true; back(); focusPrimary(); }
function rate(known) {
  if (cur == null || !shown) return;
  DR.answer(st, cur, known);
  if (!known) st.miss[cur] = (st.miss[cur] || 0) + 1;
  logAnswer(known); save();
  next();
}

/* ---------- Bedienung ---------- */
$('drBtns').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'drShow') reveal(); else if (b.id === 'drYes') rate(true); else if (b.id === 'drNo') rate(false);
});
$('drCard').addEventListener('click', () => { if (!shown && cur != null) reveal(); });
$('drStat').addEventListener('click', e => {
  const b = e.target.closest('.wk button'); if (!b) return;
  show(+b.dataset.s);
  $('drOut').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
});
$('drR').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  st.range = b.dataset.r; st.last = null; save(); renderRanges(); next();
});
$('drReset').addEventListener('click', () => {
  if (!confirm('Fortschritt aller Karteikarten löschen? Auch der Verlauf wird gelöscht.')) return;
  st.box = {}; st.seen = {}; st.miss = {}; st.log = {}; st.last = null; save(); next();
});
$('coMode').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  setMode(b.dataset.m, true);
});
function setMode(m, focus) {
  const drill = m === 'drill';
  $('coCalc').hidden = drill; $('coDrill').hidden = !drill;
  [...$('coMode').children].forEach(x => x.setAttribute('aria-pressed', String((x.dataset.m === 'drill') === drill)));
  try { localStorage.setItem('dartapp.comode.v1', drill ? 'drill' : 'calc'); } catch (e) {}
  if (drill && focus) focusPrimary();
}

renderRanges(); next();
let mode = 'calc';
try { mode = localStorage.getItem('dartapp.comode.v1') === 'drill' ? 'drill' : 'calc'; } catch (e) {}
setMode(mode, false);
})();
