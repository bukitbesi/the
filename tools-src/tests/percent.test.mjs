// Percentage calculator: the six modes, the FAQ worked examples, edge cases and the working text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../../assets/js/percent-core.js');

const ex = m => { const e = P.FACTS.examples[m]; return P.calculate(m, e.a, e.b, e.dir); };

test('FAQ worked examples', () => {
  assert.equal(ex('of').value, 30);                       // 20% of 150
  assert.equal(ex('ratio').value, 75);                    // 45 out of 60
  const c = ex('change');                                 // RM2,500 to RM2,750
  assert.equal(c.value, 10); assert.equal(c.delta, 250); assert.equal(c.dir, 'up');
  const d = P.calculate('change', 80, 68);                // 80 to 68
  assert.equal(d.value, -15); assert.equal(d.dir, 'down'); assert.equal(d.delta, -12);
  const a = ex('apply');                                  // RM89 less 30%
  assert.equal(a.value, 62.3); assert.equal(a.delta, 26.7);
  assert.equal(ex('reverse').value, 89);                  // RM62.30 after 30% off
  assert.equal(P.calculate('reverse', 5, 3150, 'up').value, 3000);
  assert.equal(ex('diff').value, 40);                     // 40 and 60
  assert.equal(P.round(P.calculate('change', 60, 40).value, 2), -33.33);
  assert.equal(P.calculate('change', 40, 60).value, 50);
});

test('Up 50% then down 50% does not return to the start', () => {
  const up = P.calculate('apply', 50, 100, 'up').value;
  assert.equal(up, 150);
  assert.equal(P.calculate('apply', 50, up, 'down').value, 75);
});

test('Apply and reverse are inverses', () => {
  for (const [pct, base, dir] of [[30, 89, 'down'], [6, 250, 'up'], [12.5, 1999.9, 'down'], [150, 40, 'up']]) {
    const after = P.calculate('apply', pct, base, dir).value;
    assert.ok(Math.abs(P.calculate('reverse', pct, after, dir).value - base) < 1e-9, `${pct}% ${dir} ${base}`);
  }
});

test('Of and ratio are inverses; X% of Y equals Y% of X', () => {
  assert.equal(P.calculate('of', 8, 50).value, P.calculate('of', 50, 8).value);
  assert.equal(P.calculate('of', 8, 50).value, 4);
  const v = P.calculate('of', 37.5, 240).value;
  assert.equal(P.calculate('ratio', v, 240).value, 37.5);
});

test('Floating-point noise is removed', () => {
  assert.equal(P.calculate('of', 7, 0.1 + 0.2).value, 0.021);
  assert.equal(P.calculate('apply', 10, 0.3, 'up').value, 0.33);
  assert.equal(P.calculate('ratio', 0.3, 0.1).value, 300);
});

test('Percentage difference is symmetric and uses the average', () => {
  assert.equal(P.calculate('diff', 60, 40).value, 40);
  assert.equal(P.calculate('diff', 40, 60).average, 50);
  assert.equal(P.calculate('diff', 5, 5).value, 0);
});

test('Negative starting value keeps the direction right (|old| in the divisor)', () => {
  const r = P.calculate('change', -50, -25);
  assert.equal(r.value, 50); assert.equal(r.dir, 'up');
});

test('Undefined cases are refused, not guessed', () => {
  assert.equal(P.calculate('ratio', 5, 0).error, 'zeroWhole');
  assert.equal(P.calculate('change', 0, 10).error, 'zeroOld');
  assert.equal(P.calculate('reverse', 100, 10, 'down').error, 'zeroFactor');
  assert.equal(P.calculate('diff', 5, -5).error, 'zeroAverage');
  assert.equal(P.calculate('of', '', 10).error, 'empty');
  assert.equal(P.calculate('of', 'abc', 10).error, 'empty');
  assert.equal(P.calculate('nope', 1, 2).error, 'mode');
  assert.equal(P.calculate('change', 5, 5).dir, 'same');
});

test('Input parsing: thousands separators and comma decimals', () => {
  assert.equal(P.num('1,234.5'), 1234.5);
  assert.equal(P.num('2,750'), 2750);
  assert.equal(P.num('12,5'), 12.5);
  assert.equal(P.num(' 45 '), 45);
  assert.equal(P.calculate('change', '2,500', '2,750').value, 10);
  assert.ok(Number.isNaN(P.num('')));
});

test('Answer sentences and working (EN and BM)', () => {
  const en = P.explain(ex('apply'), 'en'), ms = P.explain(ex('apply'), 'ms');
  assert.equal(en.answer, '89 decreased by 30% is 62.3, a saving of 26.7.');
  assert.deepEqual(en.steps, ['30% × 89 = 26.7', '89 − 26.7 = 62.3']);
  assert.equal(ms.answer, '89 diturunkan 30% menjadi 62.3, jimat 26.7.');
  assert.equal(P.explain(ex('ratio'), 'ms').answer, '45 ialah 75% daripada 60.');
  assert.equal(P.explain(ex('change'), 'en').value, '+10%');
  assert.equal(P.explain(ex('change'), 'ms').answer, 'Daripada 2,500 kepada 2,750 ialah kenaikan 10%.');
  assert.equal(P.explain(P.calculate('change', 80, 68), 'en').answer, 'From 80 to 68 is a 15% decrease.');
  assert.deepEqual(P.explain(ex('reverse'), 'en').steps, ['100% − 30% = 70% = 0.7', '62.3 ÷ 0.7 = 89']);
  assert.deepEqual(P.explain(ex('diff'), 'ms').steps, ['Beza: |40 − 60| = 20', 'Purata: (40 + 60) ÷ 2 = 50', '20 ÷ 50 × 100 = 40%']);
});

test('Rounded steps are marked with ≈, exact ones with =', () => {
  const e = P.explain(P.calculate('ratio', 1, 3), 'en');
  assert.equal(e.value, '33.3333%');
  assert.deepEqual(e.steps, ['1 ÷ 3 ≈ 0.3333', '0.3333 × 100 ≈ 33.3333%']);
});

test('Errors explain themselves in both languages', () => {
  assert.match(P.explain(P.calculate('change', 0, 9), 'en').answer, /cannot be zero/);
  assert.match(P.explain(P.calculate('change', 0, 9), 'ms').answer, /tidak boleh sifar/);
  assert.equal(P.explain(P.calculate('of', '', 1), 'en').value, '–');
});

test('Reference tables', () => {
  const f = P.fractions();
  assert.deepEqual(f.find(x => x.d === 3 && x.n === 1), { n: 1, d: 3, decimal: 0.3333, percent: 33.33 });
  assert.equal(f.find(x => x.d === 8).percent, 12.5);
  assert.deepEqual(P.discounts([50, 100, 200, 500], [10, 20, 25, 30, 50]).map(x => x.sale), [
    [45, 40, 37.5, 35, 25], [90, 80, 75, 70, 50], [180, 160, 150, 140, 100], [450, 400, 375, 350, 250]
  ]);
});
