/* Percentage calculator UI (BM + EN). Each card maps to TBBPercent.calculate(mode, a, b, dir); the answer sentence
   and working come from TBBPercent.explain(), the same code the build uses. State for every card lives in the URL hash. */
(function () {
  'use strict';
  var X = window.TBBPercent;
  var form = document.getElementById('pcForm');
  if (!X || !form) return;
  var lang = document.documentElement.lang === 'ms' ? 'ms' : 'en';
  var cards = Array.prototype.slice.call(form.querySelectorAll('.pc-card'));
  var live = document.getElementById('pcLive');

  function fields(card) {
    var k = card.getAttribute('data-k');
    return { k: k, a: form.elements[k + 'A'], b: form.elements[k + 'B'], d: form.elements[k + 'D'] || null };
  }

  function render(card, announce) {
    var F = fields(card);
    var r = X.calculate(card.getAttribute('data-mode'), F.a.value, F.b.value, F.d ? F.d.value : 'up');
    var e = X.explain(r, lang);
    document.getElementById(F.k + 'Out').textContent = e.value;
    document.getElementById(F.k + 'Say').textContent = e.answer;
    var ol = document.getElementById(F.k + 'Steps');
    ol.textContent = '';
    e.steps.forEach(function (s) { var li = document.createElement('li'); li.textContent = s; ol.appendChild(li); });
    if (announce) live.textContent = e.answer;
  }

  function hashState() {
    var parts = [];
    cards.forEach(function (card) {
      var F = fields(card);
      [F.a, F.b, F.d].forEach(function (el) {
        if (!el) return;
        var def = el.tagName === 'SELECT' ? (el.querySelector('option[selected]') || el.options[0]).value : el.defaultValue;
        if (el.value !== def) parts.push(el.name + '=' + encodeURIComponent(el.value));
      });
    });
    history.replaceState(null, '', parts.length ? '#' + parts.join('&') : location.pathname + location.search);
  }

  var frame = 0, pending = null;
  function schedule(e) {
    var card = e.target && e.target.closest ? e.target.closest('.pc-card') : null;
    if (!card) return;
    pending = card;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(function () { render(pending, true); hashState(); });
  }
  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  document.getElementById('pcPrint').addEventListener('click', function () { window.print(); });

  // Restore a shared link: only "name=value" pairs for this form's own fields are read (jump links like #percent-of are left alone).
  if (location.hash.length > 1 && location.hash.indexOf('=') > 0) {
    location.hash.slice(1).split('&').forEach(function (p) {
      var i = p.indexOf('=');
      if (i < 1) return;
      var el = form.elements[p.slice(0, i)];
      var v = decodeURIComponent(p.slice(i + 1));
      if (el && (el.tagName !== 'SELECT' || v === 'up' || v === 'down')) el.value = v.slice(0, 40);
    });
    cards.forEach(function (c) { render(c, false); });
  }
})();
