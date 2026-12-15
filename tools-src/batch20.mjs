// Batch 20 renderers and bundles (PLUS toll calculator, English and Malay). Same hook pattern as 13–19: the first
// result, the exit list and the full rate table come from the tested core, so the page is complete before any script runs.
export function batch20({ require, esc, longDate }) {
  const renderers = {}, bundles = {};
  const T = require('../assets/js/toll-core.js');
  const EXAMPLE = { from: 'jalan-duta', to: 'juru', cls: 1, ret: 'no', trips: 1 };

  renderers.toll = lang => {
    const L = lang === 'ms' ? 1 : 0;
    const money = n => new Intl.NumberFormat(L ? 'ms-MY' : 'en-MY', { style: 'currency', currency: 'MYR' }).format(n);
    const CLS = L ? ['Kelas 1 (kereta)', 'Kelas 2 (lori 2 gandar)', 'Kelas 3 (lori 3+ gandar, treler)', 'Kelas 4 (teksi)', 'Kelas 5 (bas)']
      : ['Class 1 (car)', 'Class 2 (2-axle lorry)', 'Class 3 (3+ axle lorry, trailer)', 'Class 4 (taxi)', 'Class 5 (bus)'];
    const name = id => T.plaza(id).name, order = id => T.plaza(id).order;
    const grouped = (ids, sel) => {
      const by = new Map();
      ids.forEach(id => { const s = T.plaza(id).state; if (!by.has(s)) by.set(s, []); by.get(s).push(id); });
      return [...by].map(([s, list]) => `<optgroup label="${esc(T.STATES[s][L])}">${list.map(id => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(name(id))}</option>`).join('')}</optgroup>`).join('');
    };
    const r = T.calculate(EXAMPLE);
    const lines = r.rates.map((v, i) => `<tr${i === 0 ? ' class="total"' : ''}><th scope="row">${CLS[i]}</th><td>${money(v)}</td></tr>`).join('\n');
    const all = T.routes().sort((a, b) => order(a.from) - order(b.from) || order(a.to) - order(b.to));
    const table = all.map(x => `<tr><th scope="row">${esc(name(x.from))} – ${esc(name(x.to))}</th>${x.rates.map(v => `<td>${money(v)}</td>`).join('')}</tr>`).join('\n');
    const one = (a, b) => T.calculate({ from: a, to: b }).oneWay;
    const na = [...new Set(T.NA.map(k => k.split('|').map(name).join(L ? ' ke ' : ' to ')))].join(L ? '; ' : '; ');
    return {
      T_FROM_OPTIONS: grouped(T.PLAZAS.map(p => p[0]), EXAMPLE.from),
      T_TO_OPTIONS: grouped(T.exitsFor(EXAMPLE.from), EXAMPLE.to),
      T_CLS_OPTIONS: CLS.map((c, i) => `<option value="${i + 1}"${i === 0 ? ' selected' : ''}>${c}</option>`).join(''),
      T_RET_OPTIONS: `<option value="no" selected>${L ? 'Sehala' : 'One way'}</option><option value="yes">${L ? 'Pergi balik' : 'Return'}</option>`,
      T_TOTAL: money(r.total), T_SUB: esc(`${name(r.from)} ${L ? 'ke' : 'to'} ${name(r.to)} · ${CLS[0]} · ${L ? 'Sehala' : 'One way'}`),
      T_LINES: lines, T_TABLE: table, T_ROUTES: all.length, T_PLAZAS: T.PLAZAS.length, T_NA: esc(na),
      T_PENANG: money(one('jalan-duta', 'juru')), T_PENANG_RET: money(one('jalan-duta', 'juru') * 2), T_PENANG_LORRY: money(r.rates[1]),
      T_JB: money(one('jalan-duta', 'skudai')), T_IPOH: money(one('jalan-duta', 'ipoh-selatan')), T_MELAKA: money(one('jalan-duta', 'ayer-keroh')),
      T_KEDAH: money(one('jalan-duta', 'alor-setar-utara')), T_SEREMBAN: money(one('jalan-duta', 'seremban')), T_PJB: money(one('juru', 'skudai')),
      T_KLIA_PENANG: money(one('klia', 'juru')), T_SA_JB: money(one('shah-alam', 'skudai')),
      T_VERIFIED: longDate(T.FACTS.verified, lang), T_VERIFIED_ISO: T.FACTS.verified
    };
  };
  bundles['toll.js'] = ['assets/js/toll-core.js', 'assets/js/toll-ui.js'];
  return { renderers, bundles };
}
