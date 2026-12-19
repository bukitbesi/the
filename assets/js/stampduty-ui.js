/* Property stamp duty and legal fees calculator UI (BM + EN). Inputs map to TBBStampDuty.calculate(); rows and notes
   come from TBBStampDuty.lines() and TEXT, the same as the build-time render in tools-src/batch23.mjs. */
(function () {
  'use strict';
  var X = window.TBBStampDuty;
  var form = document.getElementById('sdForm');
  if (!X || !form) return;
  var ms = document.documentElement.lang === 'ms', loc = ms ? 'ms-MY' : 'en-MY', T = X.TEXT[ms ? 'ms' : 'en'];
  var fmt2 = new Intl.NumberFormat(loc, { style: 'currency', currency: 'MYR' });
  var fmt0 = new Intl.NumberFormat(loc, { style: 'currency', currency: 'MYR', maximumFractionDigits: 0 });
  var money = function (n) { return n < 0 ? '−' + fmt2.format(-n) : fmt2.format(n); };
  var rm0 = function (n) { return fmt0.format(n); };
  var pctF = new Intl.NumberFormat(loc, { maximumFractionDigits: 2 });
  var $ = function (id) { return document.getElementById(id); };
  var f = function (n) { return form.elements[n]; };
  var FIELDS = ['price', 'market', 'loanPct', 'buyer', 'spa', 'seller', 'discount'];

  function hashState() {
    var parts = [];
    FIELDS.forEach(function (n) {
      var el = f(n);
      var def = el.tagName === 'SELECT' ? (el.querySelector('option[selected]') || el.options[0] || {}).value : el.defaultValue;
      if (el.value !== def) parts.push(n + '=' + encodeURIComponent(el.value));
    });
    if (f('first').checked !== f('first').defaultChecked) parts.push('first=' + (f('first').checked ? 1 : 0));
    history.replaceState(null, '', parts.length ? '#' + parts.join('&') : location.pathname);
  }

  function fill(body, list, fmt) {
    body.textContent = '';
    list.forEach(function (x) {
      var tr = body.insertRow(), th = document.createElement('th');
      if (x[2]) tr.className = x[2];
      th.scope = 'row'; th.textContent = x[0];
      if (x[3]) { var s = document.createElement('small'); s.textContent = x[3]; th.appendChild(s); }
      tr.appendChild(th);
      tr.insertCell().textContent = fmt(x[1]);
    });
  }

  function render(writeHash) {
    var input = {};
    FIELDS.forEach(function (n) { input[n] = f(n).value; });
    input.first = f('first').checked;
    var dev = input.seller === 'developer';
    $('sdDiscountField').hidden = dev;
    var r = X.calculate(input);
    $('sdTotal').textContent = money(r.stamp);
    $('sdSub').textContent = T.sub({ mot: money(r.motPay), loan: money(r.loanPay) });
    fill($('sdLines'), X.lines(r, ms ? 'ms' : 'en'), money);
    $('sdRowsWrap').hidden = r.foreign || !(r.value > 0);
    fill($('sdRows'), r.rows.map(function (b) {
      return [rm0(b.from) + ' – ' + rm0(b.to), b.duty, '', pctF.format(b.rate * 100) + '%'];
    }), money);
    var note = T.note[r.status]({ off: money(r.exempted), cap: rm0(r.cap), spa: r.spa });
    $('sdNote').textContent = note; $('sdNote').hidden = !note;
    $('sdLive').textContent = T.stamp + ' ' + money(r.stamp) + '. ' + T.total + ' ' + money(r.total) + '.';
    if (writeHash) hashState();
  }

  var frame = 0;
  var schedule = function () { cancelAnimationFrame(frame); frame = requestAnimationFrame(function () { render(true); }); };
  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('submit', function (e) { e.preventDefault(); render(true); });
  $('sdPrint').addEventListener('click', function () { window.print(); });

  if (location.hash.length > 1) {
    var kv = {};
    location.hash.slice(1).split('&').forEach(function (p) { var i = p.indexOf('='); if (i > 0) kv[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1)); });
    FIELDS.forEach(function (k) { if (k in kv) f(k).value = kv[k]; });
    if ('first' in kv) f('first').checked = kv.first === '1';
    render(false);
  }
})();
