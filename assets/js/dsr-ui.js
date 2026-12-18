/* DSR and loan eligibility calculator UI (BM + EN). Inputs map to TBBDsr.calculate(); state in the URL hash.
   Wording matches the build-time render in tools-src/batch21.mjs. */
(function () {
  'use strict';
  var X = window.TBBDsr;
  var form = document.getElementById('dsrForm');
  if (!X || !form) return;
  var ms = document.documentElement.lang === 'ms', loc = ms ? 'ms-MY' : 'en-MY';
  var fmt2 = new Intl.NumberFormat(loc, { style: 'currency', currency: 'MYR' });
  var fmt0 = new Intl.NumberFormat(loc, { style: 'currency', currency: 'MYR', maximumFractionDigits: 0 });
  var fmtP = new Intl.NumberFormat(loc, { maximumFractionDigits: 1 });
  var fmtR = new Intl.NumberFormat(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var money = function (n) { return fmt2.format(n); };
  var rm0 = function (n) { return fmt0.format(n); };
  var pc = function (n) { return n == null ? '–' : fmtP.format(n) + '%'; };
  var $ = function (id) { return document.getElementById(id); };
  var f = function (n) { return form.elements[n]; };
  var FIELDS = ['basis', 'income', 'other', 'home', 'car', 'personal', 'ptptn', 'card', 'misc', 'limit', 'type', 'amount', 'rate', 'years'];

  var T = ms ? {
    band: { healthy: 'Sihat: bawah 40%', ok: 'Dalam had kebanyakan bank (40% hingga 60%)', stretch: 'Sesetengah bank sahaja (60% hingga 70%)', high: 'Melebihi had kebanyakan bank (lebih 70%)' },
    type: { home: 'Pinjaman rumah', car: 'Pinjaman kereta', personal: 'Pinjaman peribadi' },
    years: 'tahun', limit: 'had',
    income: 'Pendapatan bersih dikira', gross: function (r) { return 'Gaji kasar ' + rm0(r.gross) + ' tolak KWSP, PERKESO, SIP' + (r.lindung ? ', LINDUNG' : '') + ' dan PCB ' + money(r.deductions); },
    now: 'Bayaran balik sedia ada', dsrNow: 'DSR sekarang', newPay: 'Ansuran pinjaman baharu', after: 'Jumlah bayaran balik',
    dsrAfter: 'DSR dengan pinjaman baharu', cap: function (l) { return 'Bayaran maksimum pada ' + l; },
    room: function (l) { return 'Baki ruang di bawah ' + l; }, over: function (l) { return 'Melebihi ' + l + ' sebanyak'; },
    left: 'Baki sebulan selepas bayaran balik', typesCap: function (l) { return 'Pinjaman baharu maksimum pada DSR ' + l; },
    noIncome: 'Masukkan pendapatan bulanan anda untuk mengira DSR.',
    fits: function (r, l) { return 'Pinjaman ' + rm0(r.amount) + ' muat di bawah DSR ' + l + ', dengan baki ' + money(r.headroom) + ' sebulan. Bank tetap membuat keputusan sendiri.'; },
    overMsg: function (r, l) { return 'Pinjaman ' + rm0(r.amount) + ' melebihi DSR ' + l + '. Pada had ini, pinjaman maksimum ialah ' + rm0(r.maxLoan) + ' bagi ' + fmtR.format(r.rate) + '% selama ' + r.years + ' tahun.'; },
    full: function (l) { return 'Bayaran balik sedia ada sudah mencapai DSR ' + l + ', jadi tiada ruang untuk pinjaman baharu pada had ini.'; },
    live: function (r) { return 'DSR ' + pc(r.dsr) + '. ' + T.band[r.band] + '.'; }
  } : {
    band: { healthy: 'Healthy: under 40%', ok: "Within most banks' limit (40% to 60%)", stretch: 'Some banks only (60% to 70%)', high: "Above most banks' limits (over 70%)" },
    type: { home: 'Home loan', car: 'Car loan', personal: 'Personal loan' },
    years: 'years', limit: 'limit',
    income: 'Net income used', gross: function (r) { return 'Gross ' + rm0(r.gross) + ' less EPF, SOCSO, EIS' + (r.lindung ? ', LINDUNG' : '') + ' and PCB of ' + money(r.deductions); },
    now: 'Current repayments', dsrNow: 'DSR now', newPay: 'New loan instalment', after: 'Total repayments',
    dsrAfter: 'DSR with the new loan', cap: function (l) { return 'Repayments allowed at ' + l; },
    room: function (l) { return 'Room left under ' + l; }, over: function (l) { return 'Over ' + l + ' by'; },
    left: 'Left each month after repayments', typesCap: function (l) { return 'Largest new loan at ' + l + ' DSR'; },
    noIncome: 'Enter your monthly income to work out your DSR.',
    fits: function (r, l) { return 'A ' + rm0(r.amount) + ' loan fits under a ' + l + ' DSR with ' + money(r.headroom) + ' a month to spare. Each bank still makes its own decision.'; },
    overMsg: function (r, l) { return 'A ' + rm0(r.amount) + ' loan goes over a ' + l + ' DSR. At this limit the most you can borrow is ' + rm0(r.maxLoan) + ' at ' + fmtR.format(r.rate) + '% over ' + r.years + ' years.'; },
    full: function (l) { return 'Your current repayments already reach a ' + l + ' DSR, so there is no room for a new loan at this limit.'; },
    live: function (r) { return 'DSR ' + pc(r.dsr) + '. ' + T.band[r.band] + '.'; }
  };

  function hashState() {
    var parts = [];
    FIELDS.forEach(function (n) {
      var el = f(n);
      if (!el) return;
      var def = el.tagName === 'SELECT' ? (el.querySelector('option[selected]') || el.options[0] || {}).value : el.defaultValue;
      if (el.value !== def) parts.push(n + '=' + encodeURIComponent(el.value));
    });
    if (!f('lindung').checked) parts.push('lindung=0');
    history.replaceState(null, '', parts.length ? '#' + parts.join('&') : location.pathname);
  }

  function rows(body, list) {
    body.textContent = '';
    list.forEach(function (x) {
      var tr = body.insertRow(), th = document.createElement('th');
      if (x[2]) tr.className = x[2];
      th.scope = 'row'; th.textContent = x[0];
      if (x[3]) { var s = document.createElement('small'); s.textContent = x[3]; th.appendChild(s); }
      tr.appendChild(th);
      tr.insertCell().textContent = x[1];
    });
  }

  // A new loan type brings its usual rate and tenure; the user can still edit both.
  function applyType() {
    var d = X.FACTS.loans[f('type').value] || X.FACTS.loans.home;
    f('rate').value = d.rate; f('years').value = d.years; f('years').max = d.maxYears;
  }

  function render(writeHash) {
    var input = {};
    FIELDS.forEach(function (n) { input[n] = f(n).value; });
    input.lindung = f('lindung').checked;
    $('dLindung').hidden = input.basis !== 'gross';
    var r = X.calculate(input), lim = pc(r.limit);
    $('dDsr').textContent = pc(r.dsr);
    $('dSub').textContent = r.band ? T.band[r.band] + ' · ' + T.limit + ' ' + lim : T.noIncome;
    var list = [[T.income, money(r.income), '', r.gross ? T.gross(r) : '']];
    list.push([T.now, money(r.commitments)]);
    list.push([T.dsrNow, pc(r.dsrNow)]);
    if (r.amount > 0) {
      list.push([T.newPay, money(r.newPay)]);
      list.push([T.after, money(r.after)]);
      list.push([T.dsrAfter, pc(r.dsr), 'total']);
    }
    list.push([T.cap(lim), money(r.cap)]);
    list.push([r.headroom >= 0 ? T.room(lim) : T.over(lim), money(Math.abs(r.headroom))]);
    list.push([T.left, money(r.left)]);
    rows($('dLines'), list);
    $('dTypesCap').textContent = T.typesCap(lim);
    rows($('dTypes'), Object.keys(X.FACTS.loans).map(function (k) {
      var t = r.byType[k];
      return [T.type[k], rm0(t.max), k === r.type ? 'total' : '', fmtR.format(t.rate) + '%, ' + t.years + ' ' + T.years];
    }));
    var note = !(r.income > 0) ? T.noIncome : r.room <= 0 ? T.full(lim) : r.amount > 0 ? (r.within ? T.fits(r, lim) : T.overMsg(r, lim)) : '';
    $('dNote').textContent = note; $('dNote').hidden = !note;
    $('dLive').textContent = r.band ? T.live(r) : T.noIncome;
    if (writeHash) hashState();
  }

  var frame = 0;
  var schedule = function () { cancelAnimationFrame(frame); frame = requestAnimationFrame(function () { render(true); }); };
  f('type').addEventListener('change', applyType);
  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('submit', function (e) { e.preventDefault(); render(true); });
  $('dsrPrint').addEventListener('click', function () { window.print(); });

  if (location.hash.length > 1) {
    var kv = {};
    location.hash.slice(1).split('&').forEach(function (p) { var i = p.indexOf('='); if (i > 0) kv[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1)); });
    if (kv.type && X.FACTS.loans[kv.type]) { f('type').value = kv.type; applyType(); }
    FIELDS.forEach(function (k) { if (k !== 'type' && k in kv && f(k)) f(k).value = kv[k]; });
    if (kv.lindung === '0') f('lindung').checked = false;
    render(false);
  }
})();
