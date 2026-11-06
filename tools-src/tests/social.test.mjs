import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS, boards, buildBlogPins, buildPins, imageHash, loadCatalog, loadPages } from '../social.mjs';

const pages = loadPages();
const catalog = loadCatalog();
const pins = buildPins(pages, catalog);
const blogPins = buildBlogPins(pages, catalog);
const origin = 'https://tool.thebukitbesi.com';

test('every tool page gets a pin, in its own language board', () => {
  assert.equal(pins.length, pages.filter(p => p.app).length);
  for (const pin of pins) assert.equal(pin.boardName, boards[pin.board][pin.lang]);
});

test('language pairs share a topic board', () => {
  const epf = pins.find(p => p.path === '/epf-calculator/');
  const kwsp = pins.find(p => p.path === '/kalkulator-kwsp/');
  assert.equal(epf.board, 'savings-loans');
  assert.equal(kwsp.board, 'savings-loans');
  assert.notEqual(epf.boardName, kwsp.boardName);
  assert.equal(kwsp.cta, 'Cuba percuma');
});

test('titles split into a headline and a smaller line', () => {
  const epf = pins.find(p => p.path === '/epf-calculator/');
  assert.equal(epf.head, 'EPF Calculator Malaysia 2026');
  assert.equal(epf.sub, 'KWSP Dividend & Retirement');
});

test('pin text stays within Pinterest limits', () => {
  for (const pin of [...pins, ...blogPins]) {
    assert(pin.title.length <= LIMITS.title, pin.key);
    assert(pin.description.length <= LIMITS.description, pin.key);
    assert(pin.description.length > 40, pin.key);
  }
});

test('images are unique per pin', () => {
  const all = [...pins, ...blogPins];
  assert.equal(new Set(all.map(p => p.pin)).size, all.length);
  assert.equal(new Set(all.map(p => p.key)).size, all.length);
});

test('every board slug matches a real English page once', () => {
  const slugs = Object.values(boards).flatMap(b => b.pages);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const slug of slugs) assert(pages.some(p => p.path === `/${slug}/` && p.lang === 'en'), slug);
});

test('blog pins stay out of the RSS set', () => {
  for (const pin of blogPins) assert(!pin.url.startsWith(origin), pin.url);
  for (const pin of pins) assert(pin.url.startsWith(origin + '/'), pin.url);
});

test('image hash follows the printed text only', () => {
  const epf = pins.find(p => p.path === '/epf-calculator/');
  assert.equal(imageHash(epf), imageHash({ ...epf, description: 'changed', date: '2030-01-01' }));
  assert.notEqual(imageHash(epf), imageHash({ ...epf, head: 'EPF Calculator Malaysia 2027' }));
});
