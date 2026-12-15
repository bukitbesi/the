// PLUS toll between plaza pairs, read from the official PLUS calculator on 14 December 2026 (all five classes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const T = require('../../assets/js/toll-core.js');

test('KL (Jalan Duta) to Penang, Johor Bahru, Ipoh and Melaka match the PLUS calculator', () => {
  assert.deepEqual(T.lookup('jalan-duta', 'juru').rates, [35.51, 64.9, 86.5, 17.71, 26.57]);
  assert.equal(T.calculate({ from: 'jalan-duta', to: 'skudai' }).oneWay, 38.54);
  assert.equal(T.calculate({ from: 'jalan-duta', to: 'ipoh-selatan' }).oneWay, 21.73);
  assert.equal(T.calculate({ from: 'jalan-duta', to: 'ayer-keroh' }).oneWay, 18.29);
  assert.equal(T.calculate({ from: 'jalan-duta', to: 'alor-setar-utara' }).oneWay, 45.51);
  assert.equal(T.calculate({ from: 'jalan-duta', to: 'seremban' }).oneWay, 10.58);
  assert.equal(T.calculate({ from: 'juru', to: 'skudai' }).oneWay, 71.91);
  assert.equal(T.calculate({ from: 'klia', to: 'juru' }).oneWay, 40.75);
  assert.equal(T.calculate({ from: 'shah-alam', to: 'skudai' }).oneWay, 36.33);
});

test('Same price both ways: pairs read in both directions agree, and the reverse lookup is flagged', () => {
  T.FACTS.reverseChecked.forEach(([a, b]) => assert.deepEqual(T.lookup(a, b).rates, T.lookup(b, a).rates));
  const r = T.calculate({ from: 'skudai', to: 'jalan-duta' });
  assert.equal(r.oneWay, 38.54); assert.equal(r.reverse, true);
  assert.equal(T.calculate({ from: 'juru', to: 'jalan-duta' }).oneWay, 35.51);
});

test('Class, return trip and number of trips', () => {
  assert.equal(T.calculate({ from: 'jalan-duta', to: 'juru', cls: 2 }).oneWay, 64.9);
  assert.equal(T.calculate({ from: 'jalan-duta', to: 'juru', ret: 'yes' }).total, 71.02);
  assert.equal(T.calculate({ from: 'jalan-duta', to: 'seremban', ret: 'yes', trips: 22 }).total, 465.52);
  assert.equal(T.calculate({ from: 'jalan-duta', to: 'juru', cls: 9, trips: -3 }).cls, 5);
  assert.equal(T.calculate({ from: 'jalan-duta', to: 'juru', trips: -3 }).trips, 1);
});

test('N/A pairs, unchecked pairs and same plaza give no rate instead of a guess', () => {
  assert.equal(T.lookup('jalan-duta', 'port-dickson-utara').status, 'na');
  assert.equal(T.lookup('ipoh-utara', 'jalan-duta').status, 'na');
  assert.equal(T.calculate({ from: 'jalan-duta', to: 'sungai-dua' }).total, null);
  assert.equal(T.lookup('juru', 'jitra').status, 'none');
  assert.equal(T.lookup('skudai', 'skudai').status, 'same');
  assert.equal(T.lookup('nowhere', 'skudai').status, 'unknown');
});

test('Data is complete and consistent: 5 positive classes, rising with class 1 < 2 < 3, segments add up', () => {
  const all = T.routes();
  assert.ok(all.length >= 60);
  all.forEach(x => {
    assert.equal(x.rates.length, 5);
    assert.ok(x.rates.every(v => v > 0), x.from + '|' + x.to);
    assert.ok(x.rates[0] < x.rates[1] && x.rates[1] < x.rates[2], x.from + '|' + x.to);
    assert.ok(x.rates[3] < x.rates[0], 'taxi pays less than a car: ' + x.from + '|' + x.to);
  });
  // A trip split in two at a plaza costs about the same as the whole trip (within RM2.50, rounding per segment).
  const one = (a, b) => T.calculate({ from: a, to: b }).oneWay;
  [['juru', 'gopeng', 'ayer-keroh'], ['jalan-duta', 'gopeng', 'bandar-cassia'], ['sungai-besi', 'ayer-keroh', 'skudai']]
    .forEach(([a, m, b]) => assert.ok(Math.abs(one(a, m) + one(m, b) - one(a, b)) < 2.5, [a, m, b].join(' > ')));
  T.PLAZAS.forEach(p => assert.ok(T.exitsFor(p[0]).length > 0, p[0]));
});
