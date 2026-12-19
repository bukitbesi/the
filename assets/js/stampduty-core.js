/* Property purchase costs in Malaysia: stamp duty on the instrument of transfer (MOT/DOA) and on the loan agreement,
   the first-home exemption (the RM500,000 rule for agreements signed to 31 Dec 2026, the tiered RM750,000 rule for
   agreements signed 1 Jan 2027 to 31 Dec 2030), the 4% flat rate for foreign buyers, and Solicitors' Remuneration
   Order 2023 legal fees (Table A, or Table B for a developer's housing project) with 8% SST.
   Facts verified 19 December 2026; sources are listed on the page. */
(function (root) {
  'use strict';

  var FACTS = {
    verified: '2026-12-19',
    // Stamp Act 1949, First Schedule item 32(a), on the higher of price and market value (LHDN, MOF Budget 2024).
    motBands: [[100000, 0.01], [500000, 0.02], [1000000, 0.03], [Infinity, 0.04]],
    // Foreign citizens and foreign-owned companies, instruments executed from 1 January 2024; permanent residents excluded.
    foreignRate: 0.04,
    // Item 22: RM5 for every RM1,000 or part of RM1,000 of the loan.
    loanPer: 1000, loanDuty: 5,
    firstHome: {
      // P.U.(A) 53/2021 and 54/2021 as amended by P.U.(A) 448/2025 and 449/2025.
      '2026': { cap: 500000, full: 500000 },
      // Budget 2027; LHDN said on 3 December 2026 the order will be gazetted before 31 December 2026.
      '2027': { cap: 750000, full: 500000, half: 0.5, gazetted: false }
    },
    // SRO 2023 (in force 15 July 2023), First and Third Schedules, Table A: minimum RM500; above RM7.5 million the fee
    // is negotiable up to 1%, so 1% is used as the ceiling. Up to 25% discount is allowed on Table A only.
    legalBands: [[500000, 0.0125], [7500000, 0.01], [Infinity, 0.01]], legalMin: 500, maxDiscount: 25,
    // Table B (housing development under Act 118): share of the Table A fee by consideration; RM500 up to RM50,000.
    tableB: [[50000, 0], [250000, 0.75], [500000, 0.7], [1000000, 0.65], [Infinity, 0.5]],
    sst: 0.08,
    // Section 47A late stamping penalty: within 3 months, the greater of RM50 or 10%; after, RM100 or 20%.
    penalty: { early: [50, 0.1], late: [100, 0.2] }
  };

  var cents = function (n) { return Math.round((n + Number.EPSILON) * 100) / 100; };
  var num = function (v, d) { v = Number(v); return isFinite(v) && v >= 0 ? v : (d || 0); };

  function bands(amount, list) {
    var out = [], lower = 0;
    for (var i = 0; i < list.length && amount > lower; i++) {
      var part = Math.min(amount, list[i][0]) - lower;
      out.push({ from: lower, to: lower + part, rate: list[i][1], duty: part * list[i][1] });
      lower = list[i][0];
    }
    return out;
  }
  var sum = function (rows) { return rows.reduce(function (a, r) { return a + r.duty; }, 0); };

  // Stamp duty on the instrument of transfer, rounded to the ringgit; foreign buyers pay a flat 4%.
  function mot(value, foreign) {
    value = num(value);
    return Math.round(foreign ? value * FACTS.foreignRate : sum(bands(value, FACTS.motBands)));
  }
  function motRows(value) {
    return bands(num(value), FACTS.motBands).map(function (r) { r.duty = Math.round(r.duty); return r; });
  }
  function loanDuty(loan) {
    loan = num(loan);
    return loan > 0 ? Math.ceil(loan / FACTS.loanPer - 1e-9) * FACTS.loanDuty : 0;
  }

  // Table A fee before discount, then Table B where the purchase is from a developer's Act 118 housing project.
  function legalA(amount) {
    amount = num(amount);
    return amount > 0 ? cents(Math.max(FACTS.legalMin, sum(bands(amount, FACTS.legalBands)))) : 0;
  }
  function legalFee(amount, developer, discountPct) {
    amount = num(amount);
    if (!(amount > 0)) return 0;
    var a = legalA(amount);
    if (!developer) return cents(Math.max(FACTS.legalMin, a * (1 - Math.min(FACTS.maxDiscount, num(discountPct)) / 100)));
    for (var i = 0; i < FACTS.tableB.length; i++) {
      if (amount <= FACTS.tableB[i][0]) {
        var share = FACTS.tableB[i][1];
        if (!share) return FACTS.legalMin;
        var fee = cents(a * share);
        return share === 0.75 ? Math.max(FACTS.legalMin, fee) : fee;
      }
    }
    return a;
  }

  // First-home relief on both instruments. '2026': nothing to pay up to RM500,000. '2027': up to RM750,000, full relief
  // on the first RM500,000 and half on the rest; the loan agreement is relieved in the same share as the value
  // (LHDN's RM750,000 example: RM3,750 loan duty, RM625 payable). Above the cap there is no relief.
  function exemption(rule, value, motDuty, loanDutyAmt) {
    var r = FACTS.firstHome[rule];
    if (!r || !(value > 0) || value > r.cap) return { mot: 0, loan: 0, share: 0 };
    if (value <= r.full) return { mot: motDuty, loan: loanDutyAmt, share: 1 };
    var motOff = mot(r.full) + (motDuty - mot(r.full)) * r.half;
    var share = (r.full + (value - r.full) * r.half) / value;
    return { mot: Math.round(motOff), loan: Math.round(loanDutyAmt * share), share: share };
  }

  function penalty(duty, months) {
    var p = months <= 3 ? FACTS.penalty.early : FACTS.penalty.late;
    return duty > 0 ? cents(Math.max(p[0], duty * p[1])) : 0;
  }

  // input: price, market (optional market value), loanPct (0-100) or loan, buyer ('citizen'|'pr'|'foreign'),
  // first (boolean), spa ('2026'|'2027'), seller ('subsale'|'developer'), discount (0-25, Table A only).
  function calculate(input) {
    var price = num(input.price), market = num(input.market);
    var value = Math.max(price, market);
    var foreign = input.buyer === 'foreign';
    var loanPct = Math.min(100, num(input.loanPct, 90));
    var loan = input.loan != null && input.loan !== '' ? num(input.loan) : cents(price * loanPct / 100);
    var developer = input.seller === 'developer';
    var spa = input.spa === '2026' ? '2026' : '2027';
    var discount = developer ? 0 : Math.min(FACTS.maxDiscount, num(input.discount));
    var motFull = mot(value, foreign), loanFull = loanDuty(loan);
    var canExempt = !!input.first && !foreign;
    var off = canExempt ? exemption(spa, value, motFull, loanFull) : { mot: 0, loan: 0, share: 0 };
    var legalSpa = legalFee(price, developer, discount), legalLoan = legalFee(loan, developer, discount);
    var sst = cents((legalSpa + legalLoan) * FACTS.sst);
    var motPay = motFull - off.mot, loanPay = loanFull - off.loan;
    var rule = FACTS.firstHome[spa];
    var status = !input.first ? 'none' : foreign ? 'foreign' : value > rule.cap ? 'over' : value > rule.full ? 'partial' : 'full';
    return {
      price: price, market: market, value: value, loan: loan, foreign: foreign, developer: developer, spa: spa,
      discount: discount, rows: foreign ? [] : motRows(value),
      motFull: motFull, motExempt: off.mot, motPay: motPay,
      loanFull: loanFull, loanExempt: off.loan, loanPay: loanPay,
      exempted: off.mot + off.loan, status: status, cap: rule.cap,
      stamp: motPay + loanPay,
      legalSpa: legalSpa, legalLoan: legalLoan, sst: sst, legal: cents(legalSpa + legalLoan + sst),
      total: cents(motPay + loanPay + legalSpa + legalLoan + sst),
      penaltyEarly: penalty(motPay, 3), penaltyLate: penalty(motPay, 4)
    };
  }

  // Result rows and notes in both languages, shared by the build-time render and the UI so the two never drift.
  // Each row: [label, amount, class, small print]; amounts are formatted by the caller.
  var TEXT = {
    en: {
      value: 'Property value used', valueMarket: 'Market value, higher than the price', valuePrice: 'Purchase price',
      mot: 'Stamp duty, transfer (MOT)', motScale: '1% to 4% scale', motForeign: 'Flat 4% for foreign buyers',
      motOff: 'First-home relief on MOT', loan: 'Loan amount', loanDuty: 'Stamp duty, loan agreement', loanRate: 'RM5 per RM1,000',
      loanOff: 'First-home relief on loan', stamp: 'Stamp duty to pay',
      legalSpa: 'Legal fee, sale and purchase', legalLoan: 'Legal fee, loan agreement',
      tableA: 'SRO 2023 Table A', tableB: 'SRO 2023 Table B (developer)', discount: function (d) { return 'less ' + d + '% discount'; },
      sst: 'SST on legal fees (8%)', legal: 'Legal fees with SST', total: 'Total stamp duty and legal fees',
      sub: function (f) { return 'MOT ' + f.mot + ' + loan agreement ' + f.loan; },
      note: {
        full: function (f) { return 'First home: no stamp duty on the transfer or the loan agreement, saving ' + f.off + '.'; },
        partial: function (f) { return 'First home from 2027: full relief on the first RM500,000 and half on the rest, saving ' + f.off + '. LHDN says the order will be gazetted before 31 December 2026.'; },
        over: function (f) { return 'No first-home relief: the value is above ' + f.cap + ' for agreements signed ' + (f.spa === '2026' ? 'by 31 December 2026' : 'from 1 January 2027') + '.'; },
        foreign: function () { return 'The first-home relief is for Malaysian citizens only. Foreign buyers pay a flat 4% on the transfer.'; },
        none: function () { return ''; }
      }
    },
    ms: {
      value: 'Nilai hartanah dikira', valueMarket: 'Nilai pasaran, lebih tinggi daripada harga', valuePrice: 'Harga belian',
      mot: 'Duti setem, pindah milik (MOT)', motScale: 'Skala 1% hingga 4%', motForeign: 'Kadar rata 4% untuk pembeli asing',
      motOff: 'Pengecualian rumah pertama (MOT)', loan: 'Jumlah pinjaman', loanDuty: 'Duti setem, perjanjian pinjaman', loanRate: 'RM5 setiap RM1,000',
      loanOff: 'Pengecualian rumah pertama (pinjaman)', stamp: 'Duti setem perlu dibayar',
      legalSpa: 'Yuran guaman, perjanjian jual beli', legalLoan: 'Yuran guaman, perjanjian pinjaman',
      tableA: 'SRO 2023 Jadual A', tableB: 'SRO 2023 Jadual B (pemaju)', discount: function (d) { return 'tolak diskaun ' + d + '%'; },
      sst: 'SST atas yuran guaman (8%)', legal: 'Yuran guaman termasuk SST', total: 'Jumlah duti setem dan yuran guaman',
      sub: function (f) { return 'MOT ' + f.mot + ' + perjanjian pinjaman ' + f.loan; },
      note: {
        full: function (f) { return 'Rumah pertama: tiada duti setem atas pindah milik dan perjanjian pinjaman, jimat ' + f.off + '.'; },
        partial: function (f) { return 'Rumah pertama mulai 2027: pengecualian penuh atas RM500,000 pertama dan separuh atas bakinya, jimat ' + f.off + '. LHDN berkata perintah ini akan diwartakan sebelum 31 Disember 2026.'; },
        over: function (f) { return 'Tiada pengecualian rumah pertama: nilai melebihi ' + f.cap + ' bagi perjanjian yang ditandatangani ' + (f.spa === '2026' ? 'hingga 31 Disember 2026' : 'mulai 1 Januari 2027') + '.'; },
        foreign: function () { return 'Pengecualian rumah pertama hanya untuk warganegara Malaysia. Pembeli asing membayar kadar rata 4% atas pindah milik.'; },
        none: function () { return ''; }
      }
    }
  };

  function lines(r, lang) {
    var T = TEXT[lang === 'ms' ? 'ms' : 'en'], out = [];
    var legalNote = function () { return r.developer ? T.tableB : T.tableA + (r.discount > 0 ? ', ' + T.discount(r.discount) : ''); };
    out.push([T.value, r.value, '', r.market > r.price ? T.valueMarket : T.valuePrice]);
    out.push([T.mot, r.motFull, '', r.foreign ? T.motForeign : T.motScale]);
    if (r.motExempt > 0) out.push([T.motOff, -r.motExempt, 'now', '']);
    if (r.loan > 0) {
      out.push([T.loan, r.loan, '', '']);
      out.push([T.loanDuty, r.loanFull, '', T.loanRate]);
      if (r.loanExempt > 0) out.push([T.loanOff, -r.loanExempt, 'now', '']);
    }
    out.push([T.stamp, r.stamp, 'total', '']);
    out.push([T.legalSpa, r.legalSpa, '', legalNote()]);
    if (r.loan > 0) out.push([T.legalLoan, r.legalLoan, '', legalNote()]);
    out.push([T.sst, r.sst, '', '']);
    out.push([T.legal, r.legal, 'total', '']);
    out.push([T.total, r.total, 'total', '']);
    return out;
  }

  var api = { FACTS: FACTS, TEXT: TEXT, mot: mot, motRows: motRows, loanDuty: loanDuty, legalA: legalA, legalFee: legalFee,
    exemption: exemption, penalty: penalty, calculate: calculate, lines: lines };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TBBStampDuty = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
