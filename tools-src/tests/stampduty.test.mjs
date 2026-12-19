// Property stamp duty and legal fees: MOT scale, loan agreement duty, first-home relief (2026 and 2027 rules),
// foreign buyers, SRO 2023 Tables A and B. Figures match the page's worked example and FAQs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const S = require('../../assets/js/stampduty-core.js');
const L = require('../../assets/js/loan-core.js');

test('MOT scale: 1%, 2%, 3%, 4% bands (LHDN example RM500,000 = RM9,000)', () => {
  assert.equal(S.mot(100000), 1000);
  assert.equal(S.mot(300000), 5000);
  assert.equal(S.mot(500000), 9000);
  assert.equal(S.mot(750000), 16500);
  assert.equal(S.mot(1000000), 24000);
  assert.equal(S.mot(2000000), 64000);
  assert.deepEqual(S.motRows(600000).map(r => r.duty), [1000, 8000, 3000]);
});

test('Foreign buyers pay a flat 4%; permanent residents pay the normal scale', () => {
  assert.equal(S.calculate({ price: 800000, buyer: 'foreign', loanPct: 0 }).motPay, 32000);
  assert.equal(S.calculate({ price: 800000, buyer: 'pr', loanPct: 0 }).motPay, 18000);
  const f = S.calculate({ price: 400000, buyer: 'foreign', first: true, loanPct: 0 });
  assert.equal(f.status, 'foreign');
  assert.equal(f.motPay, 16000);
});

test('Loan agreement: RM5 per RM1,000 or part (LHDN example RM100,000 = RM500)', () => {
  assert.equal(S.loanDuty(100000), 500);
  assert.equal(S.loanDuty(450000), 2250);
  assert.equal(S.loanDuty(450001), 2255);
  assert.equal(S.loanDuty(0), 0);
});

test('2027 first-home rule, LHDN example: RM750,000 home and loan', () => {
  const r = S.calculate({ price: 750000, loanPct: 100, first: true, spa: '2027' });
  assert.equal(r.motFull, 16500);
  assert.equal(r.motPay, 3750);
  assert.equal(r.motExempt, 12750);
  assert.equal(r.loanFull, 3750);
  assert.equal(r.loanPay, 625);
  assert.equal(r.status, 'partial');
});

test('Worked example: RM600,000 subsale, first home, SPA from 2027, 90% loan', () => {
  const r = S.calculate({ price: 600000, loanPct: 90, buyer: 'citizen', first: true, spa: '2027', seller: 'subsale' });
  assert.equal(r.loan, 540000);
  assert.equal(r.motFull, 12000);
  assert.equal(r.motPay, 1500);
  assert.equal(r.loanFull, 2700);
  assert.equal(r.loanPay, 225);
  assert.equal(r.exempted, 12975);
  assert.equal(r.legalSpa, 7250);
  assert.equal(r.legalLoan, 6650);
  assert.equal(r.sst, 1112);
  assert.equal(r.total, 16737);
});

test('2026 rule: all or nothing at RM500,000', () => {
  const a = S.calculate({ price: 500000, loanPct: 90, first: true, spa: '2026' });
  assert.equal(a.stamp, 0);
  assert.equal(a.exempted, 11250);
  const b = S.calculate({ price: 500001, loanPct: 90, first: true, spa: '2026' });
  assert.equal(b.exempted, 0);
  assert.equal(b.status, 'over');
  const c = S.calculate({ price: 760000, first: true, spa: '2027' });
  assert.equal(c.exempted, 0);
  assert.equal(c.status, 'over');
});

test('Market value above the price sets the duty and the cap', () => {
  const r = S.calculate({ price: 480000, market: 520000, loanPct: 90, first: true, spa: '2026' });
  assert.equal(r.value, 520000);
  assert.equal(r.motFull, 9600);
  assert.equal(r.status, 'over');
  assert.equal(r.legalSpa, 6000);
});

test('SRO 2023 Table A: 1.25% of first RM500,000, 1% after, RM500 minimum, discount up to 25%', () => {
  assert.equal(S.legalA(20000), 500);
  assert.equal(S.legalA(500000), 6250);
  assert.equal(S.legalA(1000000), 11250);
  assert.equal(S.legalFee(1000000, false, 25), 8437.5);
  assert.equal(S.legalFee(1000000, false, 40), 8437.5);
});

test('SRO 2023 Table B (developer): 75%, 70%, 65%, 50% of Table A; RM500 up to RM50,000', () => {
  assert.equal(S.legalFee(50000, true), 500);
  assert.equal(S.legalFee(60000, true), 562.5);
  assert.equal(S.legalFee(250000, true), 2343.75);
  assert.equal(S.legalFee(500000, true), 4375);
  assert.equal(S.legalFee(1000000, true), 7312.5);
  assert.equal(S.legalFee(2000000, true), 10625);
  assert.equal(S.calculate({ price: 500000, seller: 'developer', discount: 25 }).discount, 0);
});

test('Late stamping penalty (section 47A)', () => {
  assert.equal(S.penalty(9000, 2), 900);
  assert.equal(S.penalty(9000, 6), 1800);
  assert.equal(S.penalty(300, 2), 50);
  assert.equal(S.penalty(300, 6), 100);
});

test('Same MOT and legal fees as the home loan calculator', () => {
  for (const p of [150000, 350000, 500000, 680000, 1200000, 3000000]) {
    assert.equal(S.mot(p), L.stampDutyTransfer(p), 'MOT ' + p);
    assert.equal(S.legalA(p), L.legalFee(p), 'legal ' + p);
  }
  const h = L.exemption('budget2027', 600000, 540000);
  const s = S.calculate({ price: 600000, loanPct: 90, first: true, spa: '2027' });
  assert.equal(s.motExempt, h.mot);
  assert.equal(s.loanExempt, h.loan);
});
