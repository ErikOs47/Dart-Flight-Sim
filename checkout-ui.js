/* Dart-App – Oberfläche des Checkout-Rechners. Rechnung: checkout.js. */
(function () {
'use strict';
const $ = id => document.getElementById(id), CO = window.DartCheckout;
const KEY = 'dartapp.checkout.v1';
const QUICK = [170, 121, 100, 81, 64, 50, 40, 32, 16];
const FAV = ['D20', 'D16', 'D8', 'D10', 'D12', 'D18', 'D4', 'Bull'];
const STEP = 12;   // so viele Wege zeigen, „Mehr zeigen“ lädt nach

let st = { s: 81, k: 3, dbl: 'alle', skill: 'mid' };
try {
  const r = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (r) {
    if (r.s >= 2 && r.s <= 501 && r.s === Math.round(r.s)) st.s = r.s;
    if ([1, 2, 3].includes(r.k)) st.k = r.k;
    if (r.dbl === 'alle' || CO.doubles.includes(r.dbl)) st.dbl = r.dbl;
    if (CO.SKILL[r.skill]) st.skill = r.skill;
  }
} catch (e) {}
let shown = STEP;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
const pct = p => Math.round(p * 100) + ' %';

// Feld als Plakette: T20, D16, 20 (Single), 25, Bull
function chip(id) {
  const c = id === 'Bull' ? 'bull' : id === '25' ? 'sb' : id[0] === 'T' ? 't' : id[0] === 'D' ? 'd' : 's';
  const txt = id[0] === 'S' ? id.slice(1) : id;
  const title = id === 'Bull' ? 'Bull (50, zählt als Doppel)' : id === '25' ? 'Single-Bull (25)' : id[0] === 'T' ? 'Triple ' + id.slice(1) : id[0] === 'D' ? 'Doppel ' + id.slice(1) : 'Single ' + id.slice(1);
  return '<span class="f ' + c + '" title="' + title + '">' + txt + '</span>';
}
const path = r => '<span class="path">' + r.darts.map(chip).join('') + '</span>';
const bar = p => '<span class="bar" title="Chance im Modell"><i style="width:' + Math.round(p * 100) + '%"></i></span><span class="pc">' + pct(p) + '</span>';

function renderInputs() {
  $('coS').value = st.s;
  $('coQ').innerHTML = QUICK.map(n => '<button data-s="' + n + '" aria-pressed="' + (n === st.s) + '">' + n + '</button>').join('');
  [...$('coK').children].forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.k === st.k)));
  [...$('coL').children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === st.skill)));
  const more = CO.doubles.filter(d => !FAV.includes(d)).sort((a, b) => +b.slice(1) - +a.slice(1));
  $('coD').innerHTML = ['alle'].concat(FAV).map(d => '<button data-d="' + d + '" aria-pressed="' + (d === st.dbl) + '">' + (d === 'alle' ? 'Egal' : d) + '</button>').join('') +
    '<select id="coDx" aria-label="Weiteres Doppel"><option value="">Andere …</option>' + more.map(d => '<option' + (d === st.dbl ? ' selected' : '') + '>' + d + '</option>').join('') + '</select>';
  const x = $('coDx'); if (more.includes(st.dbl)) x.classList.add('on');
}

function planBText(r) {
  const b = CO.planB(st.s, r.darts, st.k, st.skill, st.dbl === 'alle' ? null : st.dbl);
  if (!b) return '';
  return '<p class="planb">Nur die ' + b.miss.slice(1) + ' getroffen? Rest ' + b.rest + ': ' + (b.route ? path(b.route) : 'kein Checkout mehr, gut stellen') + '</p>';
}

function render() {
  const s = st.s, k = st.k;
  const best = $('coBest'), all = $('coAll');
  if (!(s >= 2 && s <= 501)) { best.innerHTML = '<p class="big-msg">Bitte einen Rest zwischen 2 und 170 eingeben.</p>'; all.innerHTML = ''; return; }
  const list = s <= CO.MAX ? CO.routes(s, k, st.skill) : [];
  if (!list.length) {
    const why = s > CO.MAX ? 'Über 170 geht kein Checkout.' : s === 1 ? 'Rest 1 ist überworfen.' :
      CO.canFinish(s, 3) ? 'Mit ' + k + (k === 1 ? ' Dart' : ' Darts') + ' nicht zu machen.' : s + ' ist eine „Bogey-Zahl“: mit 3 Darts gibt es keinen Checkout.';
    const set = CO.setupShot(s, k, st.skill);
    best.innerHTML = '<div class="card none"><p class="big-msg">Kein Checkout</p><p>' + why + '</p>' +
      (set ? '<p>Tipp zum Stellen: ' + path(set) + ' → Rest <b>' + set.rest + '</b> für die nächste Aufnahme.</p>' : '') + '</div>';
    all.innerHTML = '';
    return;
  }
  const top = list[0];
  const fav = st.dbl === 'alle' ? null : list.filter(r => r.finish === st.dbl);
  let h = '';
  if (fav && fav.length) {
    const f = fav[0];
    h += '<div class="card hero"><p class="tag">Dein Weg über ' + st.dbl + '</p>' + path(f) + '<div class="meta">' + f.n + (f.n === 1 ? ' Dart' : ' Darts') + ' · ' + bar(f.p) + '</div>' + planBText(f) + '</div>';
    if (f !== top) h += '<div class="card alt"><p class="tag">' + (top.std ? 'Standard-Weg' : 'Empfehlung') + '</p>' + path(top) + '<div class="meta">' + bar(top.p) + '</div></div>';
  } else {
    if (fav) h += '<p class="warn">Über ' + st.dbl + ' geht ' + s + ' mit ' + k + (k === 1 ? ' Dart' : ' Darts') + ' nicht.</p>';
    h += '<div class="card hero"><p class="tag">' + (top.std ? 'Standard-Weg' : 'Empfehlung') + '</p>' + path(top) + '<div class="meta">' + top.n + (top.n === 1 ? ' Dart' : ' Darts') + ' · ' + bar(top.p) + '</div>' + planBText(top) + '</div>';
  }
  best.innerHTML = h;

  const rest = fav && fav.length ? fav : list;
  const shownList = rest.slice(0, shown);
  const total = rest.length;
  let a = '<h3>' + (fav && fav.length ? 'Alle Wege über ' + st.dbl : 'Alle Wege') + ' <small>(' + total + ')</small></h3>';
  a += '<ol class="routes">' + shownList.map(r => '<li' + (r.std ? ' class="std"' : '') + '>' + path(r) + '<span class="rm">' + (r.std ? '<em>Standard</em>' : '') + bar(r.p) + '</span></li>').join('') + '</ol>';
  if (total > shown) a += '<button id="coMore" class="wide">Mehr zeigen (' + (total - shown) + ' weitere)</button>';
  a += '<p class="note">Sortiert nach Chance im Modell, Standard-Weg zuerst. Gleiche Felder in anderer Reihenfolge zählen als ein Weg.</p>';
  all.innerHTML = a;
}

function set(s) {
  s = Math.round(+s);
  if (!isFinite(s)) return;
  st.s = Math.max(2, Math.min(501, s)); shown = STEP; save(); renderInputs(); render();
}

$('coS').addEventListener('input', () => { const v = +$('coS').value; if (v >= 2 && v <= 501) { st.s = Math.round(v); shown = STEP; save(); [...$('coQ').children].forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.s === st.s))); render(); } });
$('coS').addEventListener('change', () => set($('coS').value));
$('coS').addEventListener('focus', () => $('coS').select());
$('coM').addEventListener('click', () => set(st.s - 1));
$('coP').addEventListener('click', () => set(st.s + 1));
$('coQ').addEventListener('click', e => { const b = e.target.closest('button'); if (b) set(b.dataset.s); });
$('coK').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.k = +b.dataset.k; shown = STEP; save(); renderInputs(); render(); });
$('coL').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.skill = b.dataset.l; save(); renderInputs(); render(); });
$('coD').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.dbl = b.dataset.d; shown = STEP; save(); renderInputs(); render(); });
$('coD').addEventListener('change', e => { if (e.target.id !== 'coDx' || !e.target.value) return; st.dbl = e.target.value; shown = STEP; save(); renderInputs(); render(); });
$('coAll').addEventListener('click', e => { if (e.target.id === 'coMore') { shown += 30; render(); } });

renderInputs(); render();
})();
