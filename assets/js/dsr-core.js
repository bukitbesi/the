/* Debt service ratio (DSR) and loan eligibility for Malaysia. DSR = all monthly repayments (bank and non-bank, including
   the new loan) ÷ net income after tax, EPF and SOCSO, the definition in Bank Negara's responsible financing guidelines.
   Bank Negara sets no DSR cap: each bank decides. PIDM says banks generally accept below 60% and advises 30% to 40%;
   CIMB grades below 40% excellent, 40–60% good, 60–70% warning and above 70% critical. Gross salary (with LINDUNG 24 Jam unless opted out) is turned into net
   pay with the salary core. New loans use the reducing-balance (EIR) instalment: home loans as banks quote them, hire
   purchase under the 2026 amendment and personal financing under Bank Negara's ban on flat rates from 1 January 2027.
   Default rates and tenures come from the home, car and personal loan cores. Verified 17 December 2026. */
(function (root) {
  'use strict';
  var node = typeof module === 'object' && module.exports;
  var S = node ? require('./salary-core.js') : root.TBBSalary;
  var H = node ? require('./loan-core.js') : root.TBBLoan;
  var C = node ? require('./carloan-core.js') : root.TBBCarLoan;
  var P = node ? require('./personal-core.js') : root.TBBPersonalLoan;

  var FACTS = {
    verified: '2026-12-17',
    defaultLimit: 60, limits: [40, 50, 60, 70, 80],
    pidmAdvised: [30, 40],
    bands: [[40, 'healthy'], [60, 'ok'], [70, 'stretch'], [Infinity, 'high']],
    // Typical terms per loan type, taken from the loan cores so every tool on the site agrees.
    loans: {
      home: { rate: H.FACTS.defaultRate, years: H.FACTS.maxTenure, maxYears: H.FACTS.maxTenure },
      car: { rate: C.FACTS.defaultRate, years: C.FACTS.maxYears, maxYears: C.FACTS.maxYears },
      // The personal loan core quotes a flat rate over 5 years; this is the same instalment as a reducing-balance rate.
      personal: { rate: Math.round(C.flatToEir(P.FACTS.defaultFlat, 5) * 100) / 100, years: 5, maxYears: P.FACTS.maxYears }
    },
    commitments: ['home', 'car', 'personal', 'ptptn', 'card', 'misc']
  };

  var cents = function (n) { return Math.round((n + Number.EPSILON) * 100) / 100; };
  var num = function (v, d) { v = Number(v); return v !== '' && isFinite(v) && v >= 0 ? v : (d || 0); };
  var pct = function (part, whole) { return whole > 0 ? Math.round(part / whole * 1000) / 10 : null; };

  function band(dsr) {
    if (dsr == null) return null;
    for (var i = 0; i < FACTS.bands.length; i++) if (dsr < FACTS.bands[i][0]) return FACTS.bands[i][1];
    return 'high';
  }

  // Monthly-rest annuity, the same formula as the home loan core.
  function instalment(loan, ratePct, years) { return H.instalment(loan, ratePct, years); }

  // Largest loan whose instalment fits in the monthly room (rounded down to RM1, as the home loan calculator does).
  function maxLoan(room, ratePct, years) {
    var r = num(ratePct) / 1200, n = Math.round(num(years) * 12);
    room = num(room);
    if (!(room > 0) || !(n > 0)) return 0;
    return Math.floor(r ? room * (1 - Math.pow(1 + r, -n)) / r : room * n);
  }

  function terms(type, rate, years) {
    var t = FACTS.loans[type] || FACTS.loans.home;
    var y = Math.round(num(years, t.years)) || t.years;
    return { rate: rate === '' || rate == null ? t.rate : num(rate, t.rate), years: Math.min(t.maxYears, Math.max(1, y)) };
  }

  function calculate(input) {
    input = input || {};
    var basis = input.basis === 'gross' ? 'gross' : 'net';
    var pay = num(input.income), pay2 = num(input.other);
    // LINDUNG 24 Jam is on by default, as in the salary calculator; members who opted out untick it.
    var lindung = input.lindung !== false && input.lindung !== '0' && input.lindung !== 0;
    var salary = basis === 'gross' && pay > 0 ? S.calculate({ salary: pay, lindung: lindung }) : null;
    var net = salary ? salary.net : pay;
    var income = cents(net + pay2);
    var lines = {};
    var commitments = 0;
    FACTS.commitments.forEach(function (k) { lines[k] = cents(num(input[k])); commitments += lines[k]; });
    commitments = cents(commitments);
    var limit = Math.min(100, Math.max(1, num(input.limit, FACTS.defaultLimit)));
    var type = FACTS.loans[input.type] ? input.type : 'home';
    var t = terms(type, input.rate, input.years);
    var amount = num(input.amount);
    var newPay = instalment(amount, t.rate, t.years);
    var after = cents(commitments + newPay);
    var cap = cents(income * limit / 100);
    var room = cents(Math.max(0, cap - commitments));
    var dsrNow = pct(commitments, income), dsrAfter = pct(after, income);
    var byType = {};
    Object.keys(FACTS.loans).forEach(function (k) {
      var d = FACTS.loans[k];
      byType[k] = { rate: d.rate, years: d.years, max: maxLoan(room, d.rate, d.years) };
    });
    return {
      basis: basis, gross: salary ? salary.input.salary : null, deductions: salary ? salary.deductions : null,
      lindung: salary ? salary.perkeso.lindung : null,
      net: cents(net), other: cents(pay2), income: income,
      lines: lines, commitments: commitments,
      dsrNow: dsrNow, bandNow: band(dsrNow),
      type: type, rate: t.rate, years: t.years, amount: amount, newPay: newPay,
      after: after, dsr: amount > 0 ? dsrAfter : dsrNow, band: band(amount > 0 ? dsrAfter : dsrNow),
      limit: limit, cap: cap, room: room,
      maxLoan: maxLoan(room, t.rate, t.years),
      // Positive: monthly room left under the limit after the new loan; negative: how far over it is.
      headroom: cents(cap - after), within: income > 0 && after <= cap + 0.004,
      left: cents(income - after),
      byType: byType
    };
  }

  // Monthly repayment room and the largest home loan for a net income with no other debts, by DSR limit.
  function capacity(netIncome, limitPct, type) {
    var d = FACTS.loans[type || 'home'];
    var room = cents(num(netIncome) * num(limitPct) / 100);
    return { room: room, loan: maxLoan(room, d.rate, d.years) };
  }

  var api = { FACTS: FACTS, band: band, instalment: instalment, maxLoan: maxLoan, capacity: capacity, calculate: calculate };
  if (node) module.exports = api;
  else root.TBBDsr = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
