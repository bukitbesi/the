// Batch 22 renderers and bundles (percentage calculator, English and Malay). Same hook pattern as 13–21: the six
// calculators, their first answers and working, and the reference tables come from the tested core, so the page is
// complete before any script runs and the FAQ figures always match the calculator.
export function batch22({ require, esc, longDate }) {
  const fs = require('node:fs'), path = require('node:path');
  const renderers = {}, bundles = {};
  const P = require('../assets/js/percent-core.js');
  const here = path.dirname(require.resolve('../assets/js/percent-core.js'));
  const CSS = '<style>' + fs.readFileSync(path.join(here, '../../tools-src/css/batch22.css'), 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/\s*\n\s*/g, '').trim() + '</style>';
  const PRICES = [50, 100, 200, 500], RATES = [10, 20, 25, 30, 50];

  // Card wording. The UI reads the labels from the page, so only the build needs this table.
  const CARDS = {
    en: {
      of: { id: 'percent-of', h: 'What is X% of Y?', a: 'Percentage', b: 'Of number', help: 'Example: 20% of RM150.' },
      ratio: { id: 'what-percent', h: 'X is what percent of Y?', a: 'Value (part)', b: 'Total (whole)', help: 'Example: 45 marks out of 60.' },
      change: { id: 'percent-change', h: 'Percentage increase or decrease', a: 'From (old value)', b: 'To (new value)', help: 'Example: salary RM2,500 to RM2,750.' },
      apply: { id: 'add-subtract', h: 'Add or subtract a percentage', a: 'Percentage', b: 'Starting value', d: ['Increase by', 'Decrease by'], help: 'Discounts, price rises and pay raises.' },
      reverse: { id: 'reverse-percentage', h: 'Find the original value', a: 'Percentage', b: 'Value after the change', d: ['After an increase of', 'After a decrease of'], help: 'Price before a discount, pay before a raise.' },
      diff: { id: 'percent-difference', h: 'Percentage difference', a: 'First value', b: 'Second value', help: 'Two values with no old or new, such as two prices.' }
    },
    ms: {
      of: { id: 'percent-of', h: 'Berapakah X% daripada Y?', a: 'Peratus', b: 'Daripada nombor', help: 'Contoh: 20% daripada RM150.' },
      ratio: { id: 'what-percent', h: 'X ialah berapa peratus daripada Y?', a: 'Nilai (bahagian)', b: 'Jumlah (keseluruhan)', help: 'Contoh: markah 45 daripada 60.' },
      change: { id: 'percent-change', h: 'Peratus kenaikan atau penurunan', a: 'Daripada (nilai lama)', b: 'Kepada (nilai baharu)', help: 'Contoh: gaji RM2,500 naik kepada RM2,750.' },
      apply: { id: 'add-subtract', h: 'Tambah atau tolak peratus', a: 'Peratus', b: 'Nilai asal', d: ['Naik sebanyak', 'Turun sebanyak'], help: 'Diskaun, kenaikan harga dan kenaikan gaji.' },
      reverse: { id: 'reverse-percentage', h: 'Cari nilai asal', a: 'Peratus', b: 'Nilai selepas perubahan', d: ['Selepas naik', 'Selepas turun'], help: 'Harga sebelum diskaun, gaji sebelum naik.' },
      diff: { id: 'percent-difference', h: 'Perbezaan peratus', a: 'Nilai pertama', b: 'Nilai kedua', help: 'Dua nilai tanpa lama atau baharu, seperti dua harga.' }
    }
  };
  const PREFIX = { of: 'of', ratio: 'ra', change: 'ch', apply: 'ap', reverse: 're', diff: 'di' };
  const PCT = { of: 'a', apply: 'a', reverse: 'a' }; // fields that take a percentage

  function card(mode, lang) {
    const C = CARDS[lang][mode], k = PREFIX[mode], ex = P.FACTS.examples[mode];
    const e = P.explain(P.calculate(mode, ex.a, ex.b, ex.dir), lang);
    const field = (which, label, value) => {
      const id = k + which.toUpperCase(), pct = PCT[mode] === which;
      return `<div class="field"><label for="${id}">${esc(label)}</label><div class="input">` +
        `<input id="${id}" name="${id}" type="text" inputmode="decimal" autocomplete="off" value="${value}">` +
        (pct ? '<span aria-hidden="true">%</span>' : '') + '</div></div>';
    };
    const dir = C.d ? `<div class="field"><label for="${k}D">${esc(lang === 'ms' ? 'Arah' : 'Direction')}</label>` +
      `<select class="input" id="${k}D" name="${k}D"><option value="up"${ex.dir === 'up' ? ' selected' : ''}>${esc(C.d[0])}</option>` +
      `<option value="down"${ex.dir === 'down' ? ' selected' : ''}>${esc(C.d[1])}</option></select></div>` : '';
    return `<fieldset class="box pc-card" id="${C.id}" data-mode="${mode}" data-k="${k}">
<legend><h2>${esc(C.h)}</h2></legend>
${dir}<div class="field-row">${field('a', C.a, ex.a)}${field('b', C.b, ex.b)}</div>
<p class="help">${esc(C.help)}</p>
<div class="pc-out"><output id="${k}Out" for="${k}A ${k}B${C.d ? ' ' + k + 'D' : ''}">${esc(e.value)}</output>
<p class="pc-say" id="${k}Say">${esc(e.answer)}</p>
<ol class="pc-steps" id="${k}Steps">${e.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
</fieldset>`;
  }

  renderers.percent = lang => {
    const L = lang === 'ms' ? 'ms' : 'en', f = P.formatter(L);
    const loc = L === 'ms' ? 'ms-MY' : 'en-MY';
    const rm = n => 'RM' + new Intl.NumberFormat(loc, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);
    const ex = m => P.calculate(m, P.FACTS.examples[m].a, P.FACTS.examples[m].b, P.FACTS.examples[m].dir);
    const cards = P.FACTS.modes.map(m => card(m, L)).join('\n');
    const nav = P.FACTS.modes.map(m => `<a href="#${CARDS[L][m].id}">${esc(CARDS[L][m].h)}</a>`).join('');
    const fr = P.fractions().map(x => `<tr><th scope="row">${x.n}/${x.d}</th><td>${f(x.decimal)}</td><td>${f(x.percent)}%</td></tr>`).join('\n');
    const disc = P.discounts(PRICES, RATES).map(x => `<tr><th scope="row">${rm(x.price)}</th>${x.sale.map(s => `<td>${rm(s)}</td>`).join('')}</tr>`).join('\n');
    const discHead = RATES.map(r => `<th scope="col">${r}%${L === 'ms' ? ' diskaun' : ' off'}</th>`).join('');
    const down = P.calculate('change', 80, 68), salary = P.calculate('reverse', 5, 3150, 'up');
    const up50 = P.calculate('apply', 50, 100, 'up').value, back = P.calculate('apply', 50, up50, 'down').value;
    const swap = P.calculate('change', 60, 40);
    return {
      HEAD_EXTRA: CSS, P_CARDS: cards, P_NAV: nav, P_FRACTIONS: fr, P_DISCOUNTS: disc, P_DISC_HEAD: discHead,
      P_OF: f(ex('of').value), P_RATIO: f(ex('ratio').value) + '%', P_CHANGE: f(ex('change').value) + '%',
      P_CHANGE_DELTA: f(ex('change').delta),
      P_DOWN: f(Math.abs(down.value)) + '%', P_DOWN_DELTA: f(Math.abs(down.delta)),
      P_SALE: rm(ex('apply').value), P_SAVE: rm(ex('apply').delta),
      P_ORIG: rm(ex('reverse').value), P_SAL_ORIG: rm(salary.value),
      P_DIFF: f(ex('diff').value) + '%', P_SWAP: f(P.round(Math.abs(swap.value), 2)) + '%',
      P_UP50: f(up50), P_BACK: f(back),
      P_VERIFIED: longDate(P.FACTS.verified, lang), P_VERIFIED_ISO: P.FACTS.verified
    };
  };
  bundles['percent.js'] = ['assets/js/percent-core.js', 'assets/js/percent-ui.js'];
  return { renderers, bundles, CARDS };
}
