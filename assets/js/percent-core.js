/* Percentage calculator (BM + EN): six everyday percentage sums with the working shown.
   of: X% of Y = X ÷ 100 × Y. ratio: X as a % of Y = X ÷ Y × 100. change: (new − old) ÷ |old| × 100.
   apply: Y increased or decreased by X% = Y × (1 ± X ÷ 100). reverse: the original before an X% change = Y ÷ (1 ± X ÷ 100).
   diff: |A − B| ÷ ((A + B) ÷ 2) × 100, for two values with no "old" and "new".
   Formulas checked against Math is Fun (percentage change, percentage difference) and The Open University's
   Everyday maths 2 (percentage change, reverse percentages) on 18 December 2026. */
(function (root) {
  'use strict';

  var FACTS = {
    verified: '2026-12-18',
    modes: ['of', 'ratio', 'change', 'apply', 'reverse', 'diff'],
    // Worked examples shown on the page and quoted in the FAQs (tests pin these numbers).
    examples: {
      of: { a: 20, b: 150 },
      ratio: { a: 45, b: 60 },
      change: { a: 2500, b: 2750 },
      apply: { a: 30, b: 89, dir: 'down' },
      reverse: { a: 30, b: 62.3, dir: 'down' },
      diff: { a: 40, b: 60 }
    },
    places: 4
  };

  // Strip binary floating-point noise (0.1 + 0.2) without hiding real decimals.
  var clean = function (n) { return n === 0 ? 0 : Number(n.toPrecision(12)); };
  var num = function (v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    if (v == null) return NaN;
    var s = String(v).trim().replace(/\s/g, '');
    if (!s) return NaN;
    // "1,234.5" and "12,5" (comma as the decimal mark) are both accepted.
    s = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  };
  var round = function (n, p) { var f = Math.pow(10, p == null ? FACTS.places : p); return clean(Math.round(clean(n) * f) / f); };

  function calculate(mode, a, b, dir) {
    a = num(a); b = num(b);
    var down = dir === 'down';
    var r = { mode: mode, a: a, b: b, dir: down ? 'down' : 'up', ok: false, error: null, value: null };
    if (FACTS.modes.indexOf(mode) < 0) { r.error = 'mode'; return r; }
    if (isNaN(a) || isNaN(b)) { r.error = 'empty'; return r; }
    switch (mode) {
      case 'of':
        r.rate = clean(a / 100);
        r.value = clean(a * b / 100);
        break;
      case 'ratio':
        if (b === 0) { r.error = 'zeroWhole'; return r; }
        r.rate = clean(a / b);
        r.value = clean(a / b * 100);
        break;
      case 'change':
        if (a === 0) { r.error = 'zeroOld'; return r; }
        r.delta = clean(b - a);
        r.rate = clean(r.delta / Math.abs(a));
        r.value = clean(r.delta / Math.abs(a) * 100);
        r.dir = r.value > 0 ? 'up' : r.value < 0 ? 'down' : 'same';
        break;
      case 'apply':
        r.delta = clean(b * a / 100);
        r.factor = clean(down ? 1 - a / 100 : 1 + a / 100);
        r.value = clean(down ? b - b * a / 100 : b + b * a / 100);
        break;
      case 'reverse':
        r.factor = clean(down ? 1 - a / 100 : 1 + a / 100);
        if (r.factor === 0) { r.error = 'zeroFactor'; return r; }
        r.value = clean(b / r.factor);
        r.delta = clean(Math.abs(r.value - b));
        break;
      case 'diff': {
        var avg = Math.abs(a + b) / 2;
        if (avg === 0) { r.error = 'zeroAverage'; return r; }
        r.delta = clean(Math.abs(a - b));
        r.average = clean(avg);
        r.value = clean(Math.abs(a - b) / avg * 100);
        break;
      }
    }
    r.ok = true;
    return r;
  }

  var TEXT = {
    en: {
      error: {
        empty: 'Enter both numbers to see the answer.',
        zeroWhole: 'The total cannot be zero: nothing is a percentage of zero.',
        zeroOld: 'The starting value cannot be zero: a change from zero has no percentage.',
        zeroFactor: 'A 100% decrease leaves zero, so the original value cannot be worked out.',
        zeroAverage: 'The two values cannot add up to zero.',
        mode: 'Unknown calculation.'
      },
      diffWord: 'Difference', avgWord: 'Average', origWord: 'Original value', amountWord: 'Amount',
      up: 'increase', down: 'decrease',
      say: {
        of: function (r, f) { return f(r.a) + '% of ' + f(r.b) + ' is ' + f(r.value) + '.'; },
        ratio: function (r, f) { return f(r.a) + ' is ' + f(r.value) + '% of ' + f(r.b) + '.'; },
        change: function (r, f) {
          return r.dir === 'same' ? 'From ' + f(r.a) + ' to ' + f(r.b) + ' is no change (0%).'
            : 'From ' + f(r.a) + ' to ' + f(r.b) + ' is a ' + f(Math.abs(r.value)) + '% ' + (r.dir === 'up' ? 'increase' : 'decrease') + '.';
        },
        apply: function (r, f) {
          return f(r.b) + (r.dir === 'down' ? ' decreased' : ' increased') + ' by ' + f(r.a) + '% is ' + f(r.value) +
            (r.dir === 'down' ? ', a saving of ' : ', a rise of ') + f(r.delta) + '.';
        },
        reverse: function (r, f) {
          return 'The original value was ' + f(r.value) + ': ' + f(r.value) + (r.dir === 'down' ? ' less ' : ' plus ') + f(r.a) + '% is ' + f(r.b) + '.';
        },
        diff: function (r, f) { return 'The percentage difference between ' + f(r.a) + ' and ' + f(r.b) + ' is ' + f(r.value) + '%.'; }
      }
    },
    ms: {
      error: {
        empty: 'Masukkan kedua-dua nombor untuk melihat jawapan.',
        zeroWhole: 'Jumlah tidak boleh sifar: tiada nilai yang menjadi peratus daripada sifar.',
        zeroOld: 'Nilai asal tidak boleh sifar: perubahan daripada sifar tiada peratus.',
        zeroFactor: 'Penurunan 100% menjadikan nilainya sifar, jadi nilai asal tidak dapat dikira.',
        zeroAverage: 'Jumlah kedua-dua nilai tidak boleh sifar.',
        mode: 'Pengiraan tidak dikenali.'
      },
      diffWord: 'Beza', avgWord: 'Purata', origWord: 'Nilai asal', amountWord: 'Jumlah',
      up: 'kenaikan', down: 'penurunan',
      say: {
        of: function (r, f) { return f(r.a) + '% daripada ' + f(r.b) + ' ialah ' + f(r.value) + '.'; },
        ratio: function (r, f) { return f(r.a) + ' ialah ' + f(r.value) + '% daripada ' + f(r.b) + '.'; },
        change: function (r, f) {
          return r.dir === 'same' ? 'Daripada ' + f(r.a) + ' kepada ' + f(r.b) + ' tiada perubahan (0%).'
            : 'Daripada ' + f(r.a) + ' kepada ' + f(r.b) + ' ialah ' + (r.dir === 'up' ? 'kenaikan ' : 'penurunan ') + f(Math.abs(r.value)) + '%.';
        },
        apply: function (r, f) {
          return f(r.b) + (r.dir === 'down' ? ' diturunkan ' : ' dinaikkan ') + f(r.a) + '% menjadi ' + f(r.value) +
            (r.dir === 'down' ? ', jimat ' : ', bertambah ') + f(r.delta) + '.';
        },
        reverse: function (r, f) {
          return 'Nilai asal ialah ' + f(r.value) + ': ' + f(r.value) + (r.dir === 'down' ? ' tolak ' : ' tambah ') + f(r.a) + '% ialah ' + f(r.b) + '.';
        },
        diff: function (r, f) { return 'Perbezaan peratus antara ' + f(r.a) + ' dan ' + f(r.b) + ' ialah ' + f(r.value) + '%.'; }
      }
    }
  };

  // Number formatter for one language: grouping commas, at most four decimals.
  function formatter(lang) {
    var nf = new Intl.NumberFormat(lang === 'ms' ? 'ms-MY' : 'en-MY', { maximumFractionDigits: FACTS.places });
    return function (n) { return nf.format(round(n)); };
  }

  // "=" when the shown number is exact, "≈" when it was rounded for display.
  function eq(n) { return round(n) === clean(n) ? ' = ' : ' ≈ '; }

  // The answer sentence and the working, in the page language. Used by the build-time render and the UI alike.
  function explain(r, lang) {
    var T = TEXT[lang === 'ms' ? 'ms' : 'en'], f = formatter(lang);
    if (!r.ok) return { answer: T.error[r.error] || T.error.empty, steps: [], value: '–' };
    var s = [], A = f(r.a), B = f(r.b);
    switch (r.mode) {
      case 'of':
        s.push(A + '% = ' + A + ' ÷ 100' + eq(r.rate) + f(r.rate));
        s.push(f(r.rate) + ' × ' + B + eq(r.value) + f(r.value));
        break;
      case 'ratio':
        s.push(A + ' ÷ ' + B + eq(r.rate) + f(r.rate));
        s.push(f(r.rate) + ' × 100' + eq(r.value) + f(r.value) + '%');
        break;
      case 'change':
        s.push(T.diffWord + ': ' + B + ' − ' + A + eq(r.delta) + f(r.delta));
        s.push(f(r.delta) + ' ÷ ' + f(Math.abs(r.a)) + eq(r.rate) + f(r.rate));
        s.push(f(r.rate) + ' × 100' + eq(r.value) + f(r.value) + '%' + (r.dir === 'same' ? '' : ' (' + T[r.dir] + ')'));
        break;
      case 'apply':
        s.push(A + '% × ' + B + eq(r.delta) + f(r.delta));
        s.push(B + (r.dir === 'down' ? ' − ' : ' + ') + f(r.delta) + eq(r.value) + f(r.value));
        break;
      case 'reverse':
        s.push('100% ' + (r.dir === 'down' ? '− ' : '+ ') + A + '% = ' + f(r.factor * 100) + '% = ' + f(r.factor));
        s.push(B + ' ÷ ' + f(r.factor) + eq(r.value) + f(r.value));
        break;
      case 'diff':
        s.push(T.diffWord + ': |' + A + ' − ' + B + '|' + eq(r.delta) + f(r.delta));
        s.push(T.avgWord + ': (' + A + ' + ' + B + ') ÷ 2' + eq(r.average) + f(r.average));
        s.push(f(r.delta) + ' ÷ ' + f(r.average) + ' × 100' + eq(r.value) + f(r.value) + '%');
        break;
    }
    var pctOut = r.mode === 'ratio' || r.mode === 'change' || r.mode === 'diff';
    var shown = r.mode === 'change' && r.value > 0 ? '+' + f(r.value) : f(r.value);
    return { answer: T.say[r.mode](r, f), steps: s, value: shown + (pctOut ? '%' : '') };
  }

  // Fraction → decimal → percentage reference rows.
  function fractions() {
    return [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [1, 8], [1, 10], [1, 20]].map(function (x) {
      return { n: x[0], d: x[1], decimal: round(x[0] / x[1]), percent: round(x[0] / x[1] * 100, 2) };
    });
  }

  // Sale price after common discounts.
  function discounts(prices, rates) {
    return prices.map(function (p) {
      return { price: p, sale: rates.map(function (d) { return round(calculate('apply', d, p, 'down').value, 2); }) };
    });
  }

  var api = { FACTS: FACTS, TEXT: TEXT, num: num, round: round, calculate: calculate, explain: explain, formatter: formatter, fractions: fractions, discounts: discounts };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TBBPercent = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
