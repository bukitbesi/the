// DSR: debt service ratio, bank-limit headroom and the largest new loan at each limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const D = require('../../assets/js/dsr-core.js');
const L = require('../../assets/js/loan-core.js');

const EX = { basis: 'net', income: 5000, car: 800, ptptn: 200, card: 150, limit: 60, type: 'home', amount: 400000 };

test('Worked example: RM5,000 net, RM1,150 repayments, RM400,000 home loan', () => {
  const r = D.calculate(EX);
  assert.equal(r.commitments, 1150);
  assert.equal(r.dsrNow, 23);
  assert.equal(r.newPay, 1819.4);
  assert.equal(r.after, 2969.4);
  assert.equal(r.dsr, 59.4);
  assert.equal(r.band, 'ok');
  assert.equal(r.cap, 3000);
  assert.equal(r.room, 1850);
  assert.equal(r.within, true);
  assert.equal(r.headroom, 30.6);
  assert.equal(r.left, 2030.6);
});

test('Largest new loan for each type at the same headroom', () => {
  const r = D.calculate(EX);
  assert.equal(r.maxLoan, 406727);
  assert.equal(r.byType.home.max, 406727);
  assert.equal(r.byType.car.max, 164042);
  assert.equal(r.byType.personal.max, 85380);
});

test('Capacity with no other debts matches the home loan calculator', () => {
  assert.deepEqual(D.capacity(5000, 60, 'home'), { room: 3000, loan: 659557 });
  assert.deepEqual(D.capacity(5000, 70, 'home'), { room: 3500, loan: 769483 });
  assert.deepEqual(D.capacity(3000, 60, 'home'), { room: 1800, loan: 395734 });
  assert.equal(D.capacity(6000, 70, 'home').loan, 923380);
  const h = L.calculate({ price: 500000, downPct: 10, rate: 4.2, years: 35, income: 6000, dsrLimit: 70 });
  assert.ok(Math.abs(h.maxLoan - 923380) <= 1, 'parity with loan-core');
});

test('Gross pay is converted to net before dividing', () => {
  const r = D.calculate({ basis: 'gross', income: 6000, car: 500 });
  assert.equal(r.gross, 6000);
  assert.equal(r.net, 5046.2);
  assert.equal(r.deductions, 953.8);
  assert.equal(r.dsrNow, Math.round(500 / 5046.2 * 1000) / 10);
});

test('LINDUNG 24 Jam opt-out raises net pay in gross mode', () => {
  const on = D.calculate({ basis: 'gross', income: 6000 });
  const off = D.calculate({ basis: 'gross', income: 6000, lindung: false });
  assert.equal(on.lindung, 44.65);
  assert.equal(off.lindung, 0);
  assert.equal(off.net, 5090.85);
  assert.equal(D.calculate({ basis: 'gross', income: 6000, lindung: '0' }).net, 5090.85);
  assert.equal(D.calculate({ basis: 'net', income: 5000, lindung: false }).net, 5000);
});

test('Band edges', () => {
  assert.equal(D.band(39.9), 'healthy');
  assert.equal(D.band(40), 'ok');
  assert.equal(D.band(60), 'stretch');
  assert.equal(D.band(70), 'high');
  assert.equal(D.band(95), 'high');
});

test('Over the limit: no room, loan zero, flagged', () => {
  const r = D.calculate({ income: 3000, car: 1500, personal: 600, limit: 60, amount: 0 });
  assert.equal(r.dsrNow, 70);
  assert.equal(r.room, 0);
  assert.equal(r.maxLoan, 0);
  assert.equal(r.within, false);
});

test('No income gives no ratio', () => {
  const r = D.calculate({ income: 0, car: 500 });
  assert.equal(r.dsrNow, null);
  assert.equal(r.dsr, null);
});
