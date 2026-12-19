// Batch 23 renderers and bundles (property stamp duty and legal fees calculator, English and Malay). Same hook pattern as
// 13–22: the first result, the result rows, the MOT bands and the price tables come from the tested core, so the page
// is complete before any script runs and the FAQ figures always match the calculator.
export function batch23({ require, esc, longDate }) {
  const renderers = {}, bundles = {};
  const S = require('../assets/js/stampduty-core.js');
  const EXAMPLE = { price: 500000, market: 0, loanPct: 90, buyer: 'citizen', first: false, spa: '2027', seller: 'subsale', discount: 0 };
  const WORKED = { price: 600000, loanPct: 90, buyer: 'citizen', first: true, spa: '2027', seller: 'subsale' };
  const PRICES = [200000, 300000, 400000, 500000, 600000, 700000, 750000, 800000, 1000000, 1500000, 2000000];
  const LEGAL = [100000, 300000, 500000, 750000, 1000000, 2000000];

  renderers.stampduty = lang => {
    const L = lang === 'ms' ? 1 : 0, code = L ? 'ms' : 'en', T = S.TEXT[code];
    const loc = L ? 'ms-MY' : 'en-MY';
    const fmt2 = new Intl.NumberFormat(loc, { style: 'currency', currency: 'MYR' });
    const money = n => n < 0 ? '−' + fmt2.format(-n) : fmt2.format(n);
    const rm0 = n => new Intl.NumberFormat(loc, { style: 'currency', currency: 'MYR', maximumFractionDigits: 0 }).format(n);
    const pct = n => new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }).format(n * 100) + '%';
    const row = (th, td, cls, small) => `<tr${cls ? ` class="${cls}"` : ''}><th scope="row">${esc(th)}${small ? `<small>${esc(small)}</small>` : ''}</th><td>${td}</td></tr>`;
    const opts = (list, sel) => list.map(([v, t]) => `<option value="${v}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');

    const r = S.calculate(EXAMPLE);
    const lines = S.lines(r, code).map(x => row(x[0], money(x[1]), x[2], x[3])).join('\n');
    const bandRows = r.rows.map(b => row(`${rm0(b.from)} – ${rm0(b.to)}`, money(b.duty), '', pct(b.rate))).join('\n');
    const table = PRICES.map(p => {
      const base = S.calculate({ price: p, loanPct: 90 });
      const a = S.calculate({ price: p, loanPct: 90, first: true, spa: '2026' });
      const b = S.calculate({ price: p, loanPct: 90, first: true, spa: '2027' });
      return `<tr><th scope="row">${rm0(p)}</th><td>${rm0(base.motFull)}</td><td>${rm0(base.loanFull)}</td><td>${rm0(a.stamp)}</td><td>${rm0(b.stamp)}</td><td>${money(base.legal)}</td></tr>`;
    }).join('\n');
    const legalTable = LEGAL.map(p => `<tr><th scope="row">${rm0(p)}</th><td>${money(S.legalA(p))}</td><td>${money(S.legalFee(p, false, 25))}</td><td>${money(S.legalFee(p, true))}</td></tr>`).join('\n');

    const w = S.calculate(WORKED);
    const w26 = S.calculate({ ...WORKED, spa: '2026' });
    const k5 = S.calculate({ price: 500000, loanPct: 90, first: true, spa: '2026' });
    const k75 = S.calculate({ price: 750000, loanPct: 100, first: true, spa: '2027' });
    const k3 = S.calculate({ price: 300000, loanPct: 90 });
    const k1m = S.calculate({ price: 1000000, loanPct: 90 });
    const f8 = S.calculate({ price: 800000, buyer: 'foreign', loanPct: 0 }), c8 = S.calculate({ price: 800000, loanPct: 0 });
    const B = { citizen: L ? 'Warganegara Malaysia' : 'Malaysian citizen', pr: L ? 'Penduduk tetap (PR)' : 'Permanent resident', foreign: L ? 'Warga asing atau syarikat milik asing' : 'Foreigner or foreign-owned company' };
    const SPA = { 2026: L ? 'Hingga 31 Disember 2026' : 'By 31 December 2026', 2027: L ? 'Mulai 1 Januari 2027' : 'From 1 January 2027' };
    const SELL = { subsale: L ? 'Subsale (pemilik sedia ada)' : 'Subsale (current owner)', developer: L ? 'Pemaju (projek perumahan baharu)' : 'Developer (new housing project)' };
    const note = S.TEXT[code].note[r.status]({ off: money(r.exempted), cap: rm0(r.cap), spa: r.spa });
    return {
      SD_TOTAL: money(r.stamp), SD_SUB: esc(T.sub({ mot: money(r.motPay), loan: money(r.loanPay) })),
      SD_LINES: lines, SD_ROWS: bandRows, SD_TABLE: table, SD_LEGAL_TABLE: legalTable,
      SD_NOTE: esc(note), SD_NOTE_HIDDEN: note ? '' : ' hidden',
      SD_BUYER_OPTIONS: opts(Object.entries(B), EXAMPLE.buyer),
      SD_SPA_OPTIONS: opts(Object.entries(SPA), EXAMPLE.spa),
      SD_SELLER_OPTIONS: opts(Object.entries(SELL), EXAMPLE.seller),
      SD_PRICE: EXAMPLE.price, SD_LOANPCT: EXAMPLE.loanPct,
      // Default example (RM500,000, 90% loan, not a first home)
      SD_EX_PRICE: rm0(r.price), SD_EX_MOT: money(r.motFull), SD_EX_LOAN: rm0(r.loan), SD_EX_LOANDUTY: money(r.loanFull),
      SD_EX_STAMP: money(r.stamp), SD_EX_LSPA: money(r.legalSpa), SD_EX_LLOAN: money(r.legalLoan), SD_EX_SST: money(r.sst),
      SD_EX_LEGAL: money(r.legal), SD_EX_TOTAL: money(r.total),
      // Worked example (RM600,000 first home, SPA from 2027)
      SD_W_PRICE: rm0(w.price), SD_W_LOAN: rm0(w.loan), SD_W_MOT: money(w.motFull), SD_W_MOTOFF: money(w.motExempt), SD_W_MOTPAY: money(w.motPay),
      SD_W_LOANDUTY: money(w.loanFull), SD_W_LOANOFF: money(w.loanExempt), SD_W_LOANPAY: money(w.loanPay), SD_W_STAMP: money(w.stamp),
      SD_W_OFF: money(w.exempted), SD_W_LSPA: money(w.legalSpa), SD_W_LLOAN: money(w.legalLoan), SD_W_SST: money(w.sst),
      SD_W_TOTAL: money(w.total), SD_W_2026: money(w26.stamp), SD_W_HALF: money(w.motFull - S.mot(500000)),
      // FAQ figures
      SD_5K_OFF: money(k5.exempted), SD_75_MOT: money(k75.motPay), SD_75_LOAN: money(k75.loanPay), SD_75_OFF: money(k75.exempted),
      SD_3_MOT: money(k3.motFull), SD_3_LOAN: money(k3.loanFull), SD_3_STAMP: money(k3.stamp),
      SD_1M_MOT: money(k1m.motFull), SD_1M_LSPA: money(k1m.legalSpa), SD_1M_LSPA25: money(S.legalFee(1000000, false, 25)), SD_1M_LSPAB: money(S.legalFee(1000000, true)),
      SD_F8: money(f8.motPay), SD_C8: money(c8.motPay),
      SD_PEN_EARLY: money(S.penalty(r.motFull, 3)), SD_PEN_LATE: money(S.penalty(r.motFull, 4)),
      SD_VERIFIED: longDate(S.FACTS.verified, lang), SD_VERIFIED_ISO: S.FACTS.verified
    };
  };
  bundles['stamp-duty.js'] = ['assets/js/stampduty-core.js', 'assets/js/stampduty-ui.js'];
  return { renderers, bundles };
}
