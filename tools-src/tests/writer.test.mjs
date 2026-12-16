// AI writing assistants: letter, reply and resume instructions, reply parsing and the notice periods the pages quote.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const W = require('../../assets/js/writer-core.js');
const T = require('../../assets/js/termination-core.js');

test('notice periods match the Employment Act figures used by the termination calculator', () => {
  assert.deepEqual(W.FACTS.notice, T.FACTS.notice);
  assert.equal(W.noticeWeeks(1.5), 4); assert.equal(W.noticeWeeks(2), 6); assert.equal(W.noticeWeeks(4.9), 6); assert.equal(W.noticeWeeks(5), 8); assert.equal(W.noticeWeeks(12), 8);
});

test('Malay formal letter uses the surat rasmi layout, DBP rules and placeholders instead of invented facts', () => {
  const b = W.letter({ type: 'resign', lang: 'ms', name: 'Aisyah binti Ahmad', to: 'Pengurus Sumber Manusia, Syarikat ABC Sdn Bhd', details: 'Hari terakhir 31 Januari 2027. Bekerja 3 tahun.' });
  assert.equal(b.task, 'letter'); assert.equal(b.lang, 'ms');
  assert.match(b.system, /surat letak jawatan/); assert.match(b.system, /Sekian, terima kasih/); assert.match(b.system, /\[Alamat anda\]/); assert.match(b.system, /kolokasi/);
  assert.match(b.user, /^Pengirim: Aisyah binti Ahmad\nPenerima: Pengurus/); assert.match(b.user, /Butiran: Hari terakhir 31 Januari 2027/);
});

test('English letter types, semi-formal style and input limits', () => {
  const b = W.letter({ type: 'school', lang: 'en', style: 'semi', details: 'x'.repeat(5000) });
  assert.equal(b.lang, 'en'); assert.match(b.system, /child's absence/); assert.match(b.system, /Best regards/); assert.doesNotMatch(b.system, /Yours faithfully/);
  assert.ok(b.user.length <= W.FACTS.limits.letter);
  assert.match(W.letter({ type: 'nope', lang: 'en' }).system, /resignation letter giving notice/);
  assert.match(W.letter({ type: 'resign24', lang: 'en' }).system, /wages in lieu/);
});

test('replies: three options, language follows the message, WhatsApp is short with no subject line', () => {
  const ms = W.reply({ text: 'Salam, boleh saya tahu bila barang saya akan sampai? Saya sudah bayar minggu lepas.', lang: 'same', channel: 'whatsapp', goal: 'apology', tone: 'polite' });
  assert.equal(ms.task, 'reply'); assert.equal(ms.lang, 'ms'); assert.match(ms.system, /3 pilihan balasan/); assert.match(ms.system, /WhatsApp/); assert.match(ms.system, /mohon maaf/);
  const en = W.reply({ text: 'Hi, can we move the meeting to Friday?', lang: 'same', channel: 'email', goal: 'decline', tone: 'formal', notes: 'I am on leave Friday' });
  assert.equal(en.lang, 'en'); assert.match(en.system, /decline politely/); assert.match(en.user, /What I want to say: I am on leave Friday/);
  assert.ok(W.reply({ text: 'a'.repeat(9000), notes: 'b'.repeat(900) }).user.length <= W.FACTS.limits.reply);
});

test('resume: chosen sections only, no invented facts, no IC number or age', () => {
  const all = W.resume({ lang: 'en', level: 'fresh', job: 'Junior Accountant', details: 'Degree in Accounting, UiTM, CGPA 3.45. Internship at a Big Four firm.' });
  assert.equal(all.task, 'resume'); assert.match(all.system, /PROFILE SUMMARY/); assert.match(all.system, /COVER LETTER/); assert.match(all.system, /never invent/); assert.match(all.system, /IC number/);
  const one = W.resume({ lang: 'ms', part: 'bullets', job: 'Juruteknik' });
  assert.equal(one.lang, 'ms'); assert.match(one.system, /PENCAPAIAN DAN TUGAS/); assert.doesNotMatch(one.system, /SURAT IRINGAN/);
  assert.ok(W.resume({ details: 'z'.repeat(9000), job: 'j'.repeat(500), company: 'c'.repeat(500), name: 'n'.repeat(500) }).user.length <= W.FACTS.limits.resume);
});

test('parse splits replies into options and resumes into titled sections, stripping Markdown', () => {
  const r = W.parse('reply', 'Here are three replies:\n1. Thanks, Friday works.\n2. **Sure** — see you then.\nBest regards\n3. "Noted, thank you."');
  assert.deepEqual(r.map(c => c.text), ['Thanks, Friday works.', 'Sure — see you then.\nBest regards', 'Noted, thank you.']);
  const s = W.parse('resume', '**PROFILE SUMMARY**\nDetail-oriented graduate.\n\nEXPERIENCE BULLET POINTS:\n* Reconciled accounts\n- Prepared reports\nCOVER LETTER\nDear Hiring Manager,');
  assert.deepEqual(s.map(c => c.title), ['PROFILE SUMMARY', 'EXPERIENCE BULLET POINTS', 'COVER LETTER']);
  assert.equal(s[1].text, '- Reconciled accounts\n- Prepared reports');
  assert.deepEqual(W.parse('letter', '```\nTuan/Puan,\n```'), [{ title: '', text: 'Tuan/Puan,' }]);
  assert.deepEqual(W.parse('reply', 'Just one reply'), [{ title: '', text: 'Just one reply' }]);
  assert.deepEqual(W.parse('letter', ''), []);
});

test('the worker accepts the three new tasks within its limits', () => {
  const src = require('node:fs').readFileSync(new URL('../vision-worker/worker.js', import.meta.url), 'utf8');
  for (const k of ['letter', 'reply', 'resume']) assert.match(src, new RegExp(`TASKS = \\{[^}]*${k}: ${W.FACTS.limits[k]}`));
});

test('wishes: options, safeguards and parsing', () => {
  const b = W.build('wish', { occasion: 'raya', to: 'family', tone: 'warm', size: 'short', lang: 'ms', name: 'Mak' });
  assert.equal(b.task, 'reply');
  assert.equal(b.lang, 'ms');
  assert.match(b.system, /5 pilihan/);
  assert.match(b.user, /Nama penerima: Mak/);
  assert.match(W.build('wish', { occasion: 'raya', tone: 'pantun' }).system, /3 pilihan.*pantun/s);
  assert.match(W.build('wish', { occasion: 'birthday', size: 'long', lang: 'en' }).system, /Write 3 different/);
  // No jokes about a death; no Islamic prayer for another faith's festival.
  assert.doesNotMatch(W.build('wish', { occasion: 'condolence', tone: 'funny', lang: 'en' }).system, /funny/);
  assert.doesNotMatch(W.build('wish', { occasion: 'cny', tone: 'islamic', lang: 'en' }).system, /Islamic prayer/);
  assert.match(W.build('wish', { occasion: 'raya', tone: 'islamic', lang: 'en' }).system, /Islamic prayer/);
  assert.match(W.build('wish', { occasion: 'cny', lang: 'en' }).system, /zodiac/);
  assert.ok(W.build('wish', { details: 'x'.repeat(900) }).user.length < 600);
  assert.deepEqual(W.parse('wish', '1. Satu\n2. Dua\nbaris\n3. Tiga').map(c => c.text), ['Satu', 'Dua\nbaris', 'Tiga']);
});
