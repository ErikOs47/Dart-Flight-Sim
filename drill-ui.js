/* Dart-App – Oberfläche der Checkout-Karteikarten (im Bereich „Checkout“, Umschalter Rechner | Karteikarten).
   Logik: drill.js, Wege und Chancen: checkout.js. */
(function () {
'use strict';
const $ = id => document.getElementById(id), CO = window.DartCheckout, DR = window.DartDrill;
const KEY = 'dartapp.drill.v1', CO_KEY = 'dartapp.checkout.v1';

/* ---------- Zustand ---------- */
let st = { range: 'alle', box: {}, seen: {}, last: null };
try {
  const r = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (r) {
    if (DR.RANGES.some(x => x.id === r.range)) st.range = r.range;
    ['box', 'seen'].forEach(k => {
      if (r[k] && typeof r[k] === 'object') Object.keys(r[k]).forEach(s => {
        const v = +r[k][s];
        if (+s >= 2 && +s <= CO.MAX && v >= (k === 'box' ? 1 : 0) && v <= (k === 'box' ? DR.TOP : 1e6)) st[k][s] = Math.round(v);
      });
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

function renderRanges() {
  $('drR').innerHTML = DR.RANGES.map(r => '<button data-r="' + r.id + '" aria-pressed="' + (r.id === st.range) + '">' + r.label + '</button>').join('');
}
function renderStat() {
  const c = DR.stats(st, list), pct = x => (c.n ? Math.round(100 * x / c.n) : 0);
  $('drStat').innerHTML = '<div class="drbar" role="img" aria-label="' + c.sicher + ' sicher, ' + c.ueben + ' zum Üben, ' + c.neu + ' neu">' +
    '<i class="ok" style="width:' + pct(c.sicher) + '%"></i><i class="wip" style="width:' + pct(c.ueben) + '%"></i></div>' +
    '<p class="note"><b>' + c.sicher + '</b> sicher · <b>' + c.ueben + '</b> zum Üben · <b>' + c.neu + '</b> neu <span class="mu">(von ' + c.n + ' Zahlen)</span></p>';
}

function front() {
  const s = cur;
  $('drCard').className = 'card drcard front';
  $('drCard').innerHTML = '<p class="tag">Rest</p><p class="drnum">' + s + '</p><p class="drsub">Wie machst du ' + s + ' aus? <span class="mu">Höchstens 3 Darts, Doppel am Ende (Bull zählt).</span></p>';
  $('drBtns').innerHTML = '<button id="drShow" class="pri wide">Weg aufdecken</button>';
}

function planBText(r) {
  const b = CO.planB(cur, r.darts, 3, skill(), null);
  if (!b) return '';
  return '<p class="planb">Nur die ' + b.miss.slice(1) + ' getroffen? Rest ' + b.rest + ': ' + (b.route ? path(b.route.darts) : 'kein Checkout mehr, gut stellen') + '</p>';
}

function back() {
  const s = cur, vs = DR.variants(s, skill());
  let h = '<p class="tag">Rest <b class="drnum sm">' + s + '</b></p>';
  vs.forEach((v, i) => {
    const std = v.kind === 'Standard';
    h += '<div class="drv' + (std ? ' std' : '') + '"><p class="vt">' + (std ? 'Standard-Weg' : 'Alternative') + ' <span class="mu">· ' + dartsText(v.n) + (v.n < vs[0].n ? ' (kürzer)' : '') + '</span></p>' +
      path(v.darts) + '<div class="meta">' + bar(v.p) + '</div>' + (i === 0 ? planBText(v) : '') + '</div>';
  });
  if (vs.length === 1) h += '<p class="note">Für diesen Rest ist nur ein Weg üblich.</p>';
  $('drCard').className = 'card drcard back';
  $('drCard').innerHTML = h;
  $('drBtns').innerHTML = '<p class="drq">Hattest du den Weg im Kopf?</p><div class="drrow"><button id="drNo" class="no">Nicht gewusst</button><button id="drYes" class="yes pri">Gewusst</button></div>';
}

function next() {
  list = DR.scores(st.range);
  cur = DR.pick(st, list, Math.random, st.last);
  shown = false;
  renderStat();
  if (cur == null) { $('drCard').className = 'card drcard'; $('drCard').innerHTML = '<p class="big-msg">Keine Karten</p>'; $('drBtns').innerHTML = ''; return; }
  st.last = cur; save();
  front();
  focusPrimary();
}
// Tastatur: Fokus auf die Hauptschaltfläche, damit Enter/Leertaste weitergeht (am Handy bleibt die Tastatur zu)
function focusPrimary() {
  if (!matchMedia('(pointer:fine)').matches || $('coDrill').hidden) return;
  const b = $('drShow') || $('drYes'); if (b) b.focus({ preventScroll: true });
}
function reveal() { if (cur == null || shown) return; shown = true; back(); focusPrimary(); }
function rate(known) {
  if (cur == null || !shown) return;
  DR.answer(st, cur, known); save();
  next();
}

/* ---------- Bedienung ---------- */
$('drBtns').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'drShow') reveal(); else if (b.id === 'drYes') rate(true); else if (b.id === 'drNo') rate(false);
});
$('drCard').addEventListener('click', () => { if (!shown && cur != null) reveal(); });
$('drR').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  st.range = b.dataset.r; st.last = null; save(); renderRanges(); next();
});
$('drReset').addEventListener('click', () => {
  if (!confirm('Fortschritt aller Karteikarten löschen?')) return;
  st.box = {}; st.seen = {}; st.last = null; save(); next();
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
