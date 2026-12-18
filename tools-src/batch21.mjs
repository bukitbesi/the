// Batch 21 renderers and bundles (DSR and loan eligibility calculator, English and Malay). Same hook pattern as 13–20:
// the first result, the result rows and the income table come from the tested core, so the page is complete before any
// script runs and the FAQ figures always match the calculator.
export function batch21({ require, esc, longDate }) {
  const renderers = {}, bundles = {};
  const D = require('../assets/js/dsr-core.js');
  const S = require('../assets/js/salary-core.js');
  const EXAMPLE = { basis: 'net', income: 5000, other: 0, home: 0, car: 800, personal: 0, ptptn: 200, card: 150, misc: 0, limit: 60, type: 'home', amount: 400000 };
  const INCOMES = [2000, 3000, 4000, 5000, 6000, 8000, 10000, 15000];

  // Shared with the UI (assets/js/dsr-ui.js keeps the same wording).
  const TEXT = {
    en: {
      band: { healthy: 'Healthy: under 40%', ok: "Within most banks' limit (40% to 60%)", stretch: 'Some banks only (60% to 70%)', high: "Above most banks' limits (over 70%)" },
      type: { home: 'Home loan', car: 'Car loan', personal: 'Personal loan' },
      basis: { net: 'Net (take-home) pay', gross: 'Gross salary' },
      years: 'years'
    },
    ms: {
      band: { healthy: 'Sihat: bawah 40%', ok: 'Dalam had kebanyakan bank (40% hingga 60%)', stretch: 'Sesetengah bank sahaja (60% hingga 70%)', high: 'Melebihi had kebanyakan bank (lebih 70%)' },
      type: { home: 'Pinjaman rumah', car: 'Pinjaman kereta', personal: 'Pinjaman peribadi' },
      basis: { net: 'Gaji bersih (dibawa pulang)', gross: 'Gaji kasar' },
      years: 'tahun'
    }
  };

  renderers.dsr = lang => {
    const L = lang === 'ms' ? 1 : 0, X = TEXT[L ? 'ms' : 'en'];
    const loc = L ? 'ms-MY' : 'en-MY';
    const money = n => new Intl.NumberFormat(loc, { style: 'currency', currency: 'MYR' }).format(n);
    const rm0 = n => new Intl.NumberFormat(loc, { style: 'currency', currency: 'MYR', maximumFractionDigits: 0 }).format(n);
    const pc = n => n == null ? '–' : new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }).format(n) + '%';
    const rate = n => new Intl.NumberFormat(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + '%';
    const r = D.calculate(EXAMPLE);
    const row = (th, td, cls) => `<tr${cls ? ` class="${cls}"` : ''}><th scope="row">${th}</th><td>${td}</td></tr>`;
    const lim = pc(r.limit);
    const lines = [
      row(L ? 'Pendapatan bersih dikira' : 'Net income used', money(r.income)),
      row(L ? 'Bayaran balik sedia ada' : 'Current repayments', money(r.commitments)),
      row(L ? 'DSR sekarang' : 'DSR now', pc(r.dsrNow)),
      row(L ? 'Ansuran pinjaman baharu' : 'New loan instalment', money(r.newPay)),
      row(L ? 'Jumlah bayaran balik' : 'Total repayments', money(r.after)),
      row(L ? 'DSR dengan pinjaman baharu' : 'DSR with the new loan', pc(r.dsr), 'total'),
      row(L ? `Bayaran maksimum pada ${lim}` : `Repayments allowed at ${lim}`, money(r.cap)),
      row(r.headroom >= 0 ? (L ? `Baki ruang di bawah ${lim}` : `Room left under ${lim}`) : (L ? `Melebihi ${lim} sebanyak` : `Over ${lim} by`), money(Math.abs(r.headroom))),
      row(L ? 'Baki sebulan selepas bayaran balik' : 'Left each month after repayments', money(r.left))
    ].join('\n');
    const types = Object.keys(D.FACTS.loans).map(k => {
      const t = r.byType[k];
      return row(`${X.type[k]}<small>${rate(t.rate)}, ${t.years} ${X.years}</small>`, rm0(t.max), k === r.type ? 'total' : '');
    }).join('\n');
    const table = INCOMES.map(i => {
      const a = D.capacity(i, 60), b = D.capacity(i, 70);
      return `<tr><th scope="row">${rm0(i)}</th><td>${rm0(a.room)}</td><td>${rm0(a.loan)}</td><td>${rm0(b.room)}</td><td>${rm0(b.loan)}</td></tr>`;
    }).join('\n');
    const opts = (list, sel) => list.map(([v, t]) => `<option value="${v}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');
    const F = D.FACTS.loans;
    const k5 = D.capacity(5000, 60), k5b = D.capacity(5000, 70);
    const g = S.calculate({ salary: 6000 });
    const sub = `${X.band[r.band]} · ${L ? 'had' : 'limit'} ${lim}`;
    return {
      D_DSR: pc(r.dsr), D_SUB: esc(sub), D_LINES: lines, D_TYPES: types, D_TABLE: table,
      D_TYPES_CAP: esc(L ? `Pinjaman baharu maksimum pada DSR ${lim}` : `Largest new loan at ${lim} DSR`),
      D_LIMIT_OPTIONS: opts(D.FACTS.limits.map(v => [String(v), v + '%']), String(D.FACTS.defaultLimit)),
      D_TYPE_OPTIONS: opts(Object.keys(F).map(k => [k, X.type[k]]), EXAMPLE.type),
      D_BASIS_OPTIONS: opts([['net', X.basis.net], ['gross', X.basis.gross]], EXAMPLE.basis),
      D_INCOME: EXAMPLE.income, D_CAR: EXAMPLE.car, D_PTPTN: EXAMPLE.ptptn, D_CARD: EXAMPLE.card, D_AMOUNT: EXAMPLE.amount,
      D_RATE: F.home.rate, D_YEARS: F.home.years,
      D_HOME_RATE: rate(F.home.rate), D_HOME_YEARS: F.home.years, D_CAR_RATE: rate(F.car.rate), D_CAR_YEARS: F.car.years,
      D_PL_RATE: rate(F.personal.rate), D_PL_YEARS: F.personal.years,
      D_EX_INCOME: rm0(EXAMPLE.income), D_EX_CAR: rm0(EXAMPLE.car), D_EX_PTPTN: rm0(EXAMPLE.ptptn), D_EX_CARD: rm0(EXAMPLE.card),
      D_EX_COMMIT: money(r.commitments), D_EX_NOW: pc(r.dsrNow), D_EX_AMOUNT: rm0(EXAMPLE.amount), D_EX_PAY: money(r.newPay),
      D_EX_AFTER: money(r.after), D_EX_DSR: pc(r.dsr), D_EX_CAP: money(r.cap), D_EX_HEAD: money(r.headroom), D_EX_ROOM: money(r.room),
      D_EX_MAXHOME: rm0(r.byType.home.max), D_EX_MAXCAR: rm0(r.byType.car.max), D_EX_MAXPL: rm0(r.byType.personal.max),
      D_5K_60: rm0(k5.room), D_5K_60_LOAN: rm0(k5.loan), D_5K_70: rm0(k5b.room), D_5K_70_LOAN: rm0(k5b.loan),
      D_PER100: rm0(Math.round(D.maxLoan(100, F.home.rate, F.home.years) / 1000) * 1000),
      D_GROSS: rm0(6000), D_GROSS_NET: money(g.net), D_GROSS_DED: money(g.deductions),
      D_VERIFIED: longDate(D.FACTS.verified, lang), D_VERIFIED_ISO: D.FACTS.verified
    };
  };
  bundles['dsr.js'] = ['assets/js/salary-core.js', 'assets/js/loan-core.js', 'assets/js/carloan-core.js', 'assets/js/personal-core.js', 'assets/js/dsr-core.js', 'assets/js/dsr-ui.js'];
  return { renderers, bundles, TEXT };
}
