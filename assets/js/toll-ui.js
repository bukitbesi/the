/* PLUS toll calculator UI (BM + EN). Inputs map to TBBToll.calculate(); state in the URL hash. */
(function () {
  'use strict';
  var X = window.TBBToll;
  var form = document.getElementById('tollForm');
  if (!X || !form) return;
  var ms = document.documentElement.lang === 'ms', K = ms ? 1 : 0;
  var fmt2 = new Intl.NumberFormat(ms ? 'ms-MY' : 'en-MY', { style: 'currency', currency: 'MYR' });
  var money = function (n) { return fmt2.format(n); };
  var $ = function (id) { return document.getElementById(id); };
  var f = function (n) { return form.elements[n]; };
  var name = function (id) { return X.plaza(id).name; };
  function hashState() {
    var parts = [];
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name) return;
      var def = el.tagName === 'SELECT' ? (el.querySelector('option[selected]') || el.options[0] || {}).value : el.defaultValue;
      if (el.value !== def) parts.push(el.name + '=' + encodeURIComponent(el.value));
    });
    history.replaceState(null, '', parts.length ? '#' + parts.join('&') : location.pathname);
  }
  function rows(body, list) {
    body.textContent = '';
    list.forEach(function (x) {
      var tr = body.insertRow(), th = document.createElement('th');
      if (x[2]) tr.className = x[2];
      th.scope = 'row'; th.textContent = x[0]; tr.appendChild(th);
      tr.insertCell().textContent = x[1];
    });
  }
  var T = ms ? {
    cls: ['Kelas 1 (kereta)', 'Kelas 2 (lori 2 gandar)', 'Kelas 3 (lori 3+ gandar, treler)', 'Kelas 4 (teksi)', 'Kelas 5 (bas)'],
    oneWay: 'Sehala', ret: 'Pergi balik', trips: function (n) { return n + ' perjalanan'; },
    total: 'Jumlah', none: 'Tiada kadar', na: 'PLUS papar N/A',
    sub: function (r) { return name(r.from) + ' ke ' + name(r.to) + ' · ' + T.cls[r.cls - 1] + ' · ' + (r.ways === 2 ? T.ret : T.oneWay) + (r.trips > 1 ? ' × ' + r.trips : ''); },
    noteNa: 'Kalkulator rasmi PLUS memaparkan N/A untuk pasangan ini. Semak di plus.com.my atau aplikasi PLUS.',
    noteNone: 'Pasangan ini belum disemak. Pilih plaza keluar lain atau semak di plus.com.my.',
    noteSame: 'Plaza masuk dan keluar sama.',
    noteRev: 'Kadar dibaca bagi arah bertentangan; tol PLUS sama bagi kedua-dua arah.',
    live: function (r) { return r.total === null ? 'Tiada kadar untuk pasangan ini.' : 'Tol ' + money(r.total) + ', ' + name(r.from) + ' ke ' + name(r.to) + '.'; }
  } : {
    cls: ['Class 1 (car)', 'Class 2 (2-axle lorry)', 'Class 3 (3+ axle lorry, trailer)', 'Class 4 (taxi)', 'Class 5 (bus)'],
    oneWay: 'One way', ret: 'Return', trips: function (n) { return n + (n === 1 ? ' trip' : ' trips'); },
    total: 'Total', none: 'No rate', na: 'PLUS shows N/A',
    sub: function (r) { return name(r.from) + ' to ' + name(r.to) + ' · ' + T.cls[r.cls - 1] + ' · ' + (r.ways === 2 ? T.ret : T.oneWay) + (r.trips > 1 ? ' × ' + r.trips : ''); },
    noteNa: "PLUS's official calculator shows N/A for this pair. Check plus.com.my or the PLUS app.",
    noteNone: 'This pair has not been checked yet. Pick another exit or check plus.com.my.',
    noteSame: 'Entry and exit are the same plaza.',
    noteRev: 'Rate read for the opposite direction; PLUS charges the same both ways.',
    live: function (r) { return r.total === null ? 'No rate for this pair.' : 'Toll ' + money(r.total) + ', ' + name(r.from) + ' to ' + name(r.to) + '.'; }
  };

  // Rebuild the exit list for the chosen entry, grouped by state in road order; keeps the exit if it still fits.
  function fillExits(keep) {
    var sel = f('to'), from = f('from').value, list = X.exitsFor(from), groups = {}, order = [];
    list.forEach(function (id) { var s = X.plaza(id).state; if (!groups[s]) { groups[s] = []; order.push(s); } groups[s].push(id); });
    sel.textContent = '';
    order.forEach(function (s) {
      var g = document.createElement('optgroup');
      g.label = X.STATES[s][K];
      groups[s].forEach(function (id) { var o = document.createElement('option'); o.value = id; o.textContent = name(id); g.appendChild(o); });
      sel.appendChild(g);
    });
    if (keep && list.indexOf(keep) >= 0) sel.value = keep;
  }

  function render(writeHash) {
    var r = X.calculate({ from: f('from').value, to: f('to').value, cls: f('cls').value, ret: f('ret').value, trips: f('trips').value });
    $('tTotal').textContent = r.total === null ? (r.status === 'na' ? T.na : T.none) : money(r.total);
    $('tSub').textContent = T.sub(r);
    var n = [];
    if (r.rates) {
      r.rates.forEach(function (v, i) { n.push([T.cls[i], money(v), i === r.cls - 1 ? 'total' : '']); });
      if (r.ways > 1 || r.trips > 1) n.push([T.total + ' (' + (r.ways === 2 ? T.ret : T.oneWay) + ', ' + T.trips(r.trips) + ')', money(r.total), 'total']);
    }
    rows($('tLines'), n);
    var note = r.status === 'na' ? T.noteNa : r.status === 'none' ? T.noteNone : r.status === 'same' ? T.noteSame : r.reverse ? T.noteRev : '';
    $('tNote').textContent = note; $('tNote').hidden = !note;
    $('tLive').textContent = T.live(r);
    if (writeHash) hashState();
  }

  var frame = 0;
  var schedule = function () { cancelAnimationFrame(frame); frame = requestAnimationFrame(function () { render(true); }); };
  f('from').addEventListener('change', function () { fillExits(f('to').value); });
  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('submit', function (e) { e.preventDefault(); render(true); });
  $('tollPrint').addEventListener('click', function () { window.print(); });

  if (location.hash.length > 1) {
    var kv = {};
    location.hash.slice(1).split('&').forEach(function (p) { var i = p.indexOf('='); if (i > 0) kv[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1)); });
    if (kv.from && X.plaza(kv.from)) { f('from').value = kv.from; fillExits(kv.to); }
    ['cls', 'ret', 'trips'].forEach(function (k) { if (k in kv) f(k).value = kv[k]; });
    render(false);
  }
})();
