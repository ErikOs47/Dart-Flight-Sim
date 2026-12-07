/* Dart-App – Navigation zwischen den Bereichen (Checkout, Darts vergleichen, Wurf messen, Setup-Tipps).
   Bereich steht in der Adresse (#checkout …), damit Zurück-Taste und Lesezeichen funktionieren. */
(function () {
'use strict';
const KEY = 'dartapp.tab.v1';
const pages = [...document.querySelectorAll('.page')];
const tabs = [...document.querySelectorAll('.tabs a')];
const names = pages.map(p => p.dataset.page);

function show(name, push) {
  if (!names.includes(name)) name = 'checkout';
  pages.forEach(p => { p.hidden = p.dataset.page !== name; });
  tabs.forEach(t => {
    if (t.dataset.tab === name) t.setAttribute('aria-current', 'page');
    else t.removeAttribute('aria-current');
  });
  try { localStorage.setItem(KEY, name); } catch (e) {}
  if (push && location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
  // Zeichenflächen kennen ihre Breite erst, wenn der Bereich sichtbar ist
  window.dispatchEvent(new Event('resize'));
  document.dispatchEvent(new CustomEvent('dartapp:page', { detail: name }));
}

tabs.forEach(t => t.addEventListener('click', e => {
  e.preventDefault();
  show(t.dataset.tab, true);
  window.scrollTo(0, 0);
}));
window.addEventListener('hashchange', () => show(location.hash.slice(1), false));

let start = location.hash.slice(1);
if (!names.includes(start)) { try { start = localStorage.getItem(KEY) || 'checkout'; } catch (e) { start = 'checkout'; } }
show(start, true);
})();
