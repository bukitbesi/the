/* Shared core for the AI writing assistants: AI Letter Writer (surat rasmi), AI Email and WhatsApp Reply Generator
   AI Resume and Cover Letter Writer and AI Wishes Generator (ucapan). Builds the instructions sent to the site's AI worker
   (POST /text, tasks letter, reply and resume; wishes use the reply budget), splits the reply into cards, and holds the Malaysian facts the pages quote: Employment
   Act 1955 s.12(2) notice of 4 weeks (under 2 years' service), 6 weeks (2 to under 5) or 8 weeks (5 years or more)
   unless the contract says otherwise, and s.13(1) pay in lieu of notice. Depends on TBBAi (ai-core.js) for the Malay
   style rules and text clean-up. Nothing typed is stored. Verified 16 December 2026. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./ai-core.js'));
  else root.TBBWriter = factory(root.TBBAi);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (A) {
  'use strict';
  var FACTS = { verified: '2026-12-16', notice: [4, 6, 8], limits: { letter: 2000, reply: 3000, resume: 3000 }, details: { letter: 1500, reply: 2400, resume: 2200, wish: 400 } };

  var cut = function (s, n) { s = String(s == null ? '' : s).replace(/\r/g, '').trim(); return s.length > n ? s.slice(0, n) : s; };
  var line = function (label, v) { return v ? label + ': ' + v + '\n' : ''; };
  var pick = function (map, k, def) { return Object.prototype.hasOwnProperty.call(map, k) ? k : def; };

  // Notice period under s.12(2) for the years worked (the contract may give more).
  function noticeWeeks(years) { var y = Number(years) || 0; return y < 2 ? FACTS.notice[0] : y < 5 ? FACTS.notice[1] : FACTS.notice[2]; }

  // ---- Letters: Malaysian formal letter (surat rasmi) or semi-formal letter, in Malay or English.
  var LETTERS = {
    resign: { en: 'a resignation letter giving notice; state the last working day as given, thank the employer and offer to hand over work', ms: 'surat letak jawatan dengan notis; nyatakan hari terakhir bekerja seperti yang diberi, ucapkan terima kasih kepada majikan dan tawarkan serahan tugas' },
    resign24: { en: 'a resignation letter with 24 hours\' notice; say that the employee will pay wages in lieu of the notice period or relies on the 24-hour term in the contract, whichever the details say, politely and without blaming anyone', ms: 'surat berhenti kerja 24 jam; nyatakan bahawa pekerja akan membayar gaji sebagai ganti tempoh notis atau bergantung pada syarat 24 jam dalam kontrak, mengikut butiran, dengan sopan tanpa menyalahkan sesiapa' },
    leave: { en: 'a leave application stating the dates, number of days, reason and who will cover the work', ms: 'surat permohonan cuti yang menyatakan tarikh, bilangan hari, sebab dan siapa yang akan menggantikan tugas' },
    school: { en: 'a letter from a parent to the class teacher explaining a child\'s absence from school, with the child\'s name, class, dates and reason', ms: 'surat ibu bapa kepada guru kelas untuk memaklumkan anak tidak hadir ke sekolah, dengan nama murid, kelas, tarikh dan sebab' },
    complaint: { en: 'a complaint letter that states the problem, when it happened, its effect and the action requested, firmly but politely', ms: 'surat aduan yang menyatakan masalah, bila berlaku, kesannya dan tindakan yang dipohon, tegas tetapi sopan' },
    request: { en: 'an application or request letter that states what is requested, why, and any supporting documents', ms: 'surat permohonan yang menyatakan perkara yang dipohon, sebabnya dan dokumen sokongan jika ada' },
    appeal: { en: 'an appeal letter that refers to the original decision, explains the grounds for the appeal and asks for reconsideration', ms: 'surat rayuan yang merujuk keputusan asal, menjelaskan alasan rayuan dan memohon pertimbangan semula' },
    thanks: { en: 'a thank-you or appreciation letter', ms: 'surat penghargaan atau ucapan terima kasih' }
  };
  var FORMAL_MS = 'Gunakan format surat rasmi Malaysia: alamat pengirim di atas, garisan, alamat penerima, tarikh, "Tuan/Puan," (atau nama penerima), tajuk dalam huruf besar bermula "PERKARA:", perenggan pertama "Dengan hormatnya saya merujuk perkara di atas." tanpa nombor, kemudian perenggan isi bernombor bermula daripada "2.", penutup "Sekian, terima kasih.", "Yang benar,", ruang tandatangan dan nama penuh. Jangan gunakan tanda * atau format Markdown.';
  var SEMI_MS = 'Gunakan format surat tidak rasmi yang sopan: tarikh, sapaan mesra, isi dalam perenggan biasa, penutup seperti "Sekian, terima kasih." dan nama pengirim. Jangan gunakan tanda * atau format Markdown.';
  var FORMAL_EN = 'Use the Malaysian formal letter layout: sender\'s address at the top, the date, the recipient\'s name, title and address, "Dear Sir/Madam," (or "Dear" and the name if given), a subject line starting "RE:" in capitals, short paragraphs, "Yours faithfully," (or "Yours sincerely," when the recipient is named), space for a signature and the full name. No asterisks or Markdown.';
  var SEMI_EN = 'Use a polite semi-formal layout: the date, "Dear" and the name, short paragraphs, "Best regards," and the sender\'s name. No asterisks or Markdown.';

  function letter(o) {
    var type = pick(LETTERS, o.type, 'resign'), ms = o.lang !== 'en', formal = o.style !== 'semi';
    var user = line(ms ? 'Pengirim' : 'From', cut(o.name, 120)) + line(ms ? 'Penerima' : 'To', cut(o.to, 200)) + (ms ? 'Butiran: ' : 'Details: ') + cut(o.details, FACTS.details.letter);
    var system = ms
      ? 'Anda penulis surat bahasa Melayu yang mahir untuk pembaca di Malaysia. Tulis ' + LETTERS[type].ms + '. ' + (formal ? FORMAL_MS : SEMI_MS) +
        ' Guna hanya fakta dalam butiran pengguna. Jika nama, alamat, tarikh atau nombor tidak diberi, tulis ruang kosong dalam kurungan seperti [Alamat anda] atau [Tarikh] dan jangan reka. Panduan bahasa:\n- ' + A.MS_RULES.join('\n- ') + '\nBalas dengan surat sahaja, tanpa nota atau pengenalan.'
      : 'You are an expert letter writer for readers in Malaysia. Write ' + LETTERS[type].en + '. ' + (formal ? FORMAL_EN : SEMI_EN) +
        ' Write in English (British spelling, as used in Malaysia). Use only facts in the user\'s details. Where a name, address, date or number is missing, write a placeholder in square brackets such as [Your address] or [Date]; never invent one. Return only the letter, with no notes or preface.';
    return { task: 'letter', temperature: 0.4, lang: ms ? 'ms' : 'en', user: user, system: system };
  }

  // ---- Replies to an email or WhatsApp message: three ready-to-send options.
  var GOALS = {
    reply: ['reply naturally to what the message asks', 'balas mengikut apa yang ditanya dalam mesej'],
    accept: ['accept or agree', 'terima atau setuju'],
    decline: ['decline politely and keep the relationship good', 'tolak dengan sopan dan kekalkan hubungan baik'],
    info: ['ask for the missing details needed before deciding', 'minta maklumat yang belum jelas sebelum membuat keputusan'],
    apology: ['apologise sincerely and say what will be done', 'mohon maaf dengan ikhlas dan nyatakan tindakan yang akan diambil'],
    followup: ['follow up politely on something still pending', 'susulan dengan sopan tentang perkara yang belum selesai'],
    thanks: ['thank them warmly', 'ucapkan terima kasih dengan mesra'],
    negotiate: ['negotiate politely (price, date or terms) and propose an alternative', 'berunding dengan sopan (harga, tarikh atau syarat) dan cadangkan alternatif']
  };
  var REPLY_TONES = {
    formal: ['formal and professional', 'rasmi dan profesional'], polite: ['polite and warm', 'sopan dan mesra'],
    friendly: ['friendly and casual', 'santai dan mesra'], firm: ['firm but respectful', 'tegas tetapi hormat']
  };
  var CHANNELS = { email: 1, whatsapp: 1 };

  function reply(o) {
    var msg = cut(o.text, FACTS.details.reply), goal = pick(GOALS, o.goal, 'reply'), tone = pick(REPLY_TONES, o.tone, 'polite'), ch = pick(CHANNELS, o.channel, 'email');
    var ms = (o.lang === 'same' || !o.lang ? A.detectLang(msg) : o.lang) === 'ms', i = ms ? 1 : 0, notes = cut(o.notes, 400);
    var user = (ms ? 'Mesej yang diterima:\n' : 'Message received:\n') + msg + (notes ? (ms ? '\n\nPerkara yang mahu disampaikan: ' : '\n\nWhat I want to say: ') + notes : '');
    var form = ch === 'whatsapp'
      ? (ms ? 'Ini balasan WhatsApp: ringkas, 1 hingga 4 ayat pendek, tanpa baris subjek, emoji hanya jika nada santai.' : 'These are WhatsApp replies: short, 1 to 4 short sentences, no subject line, emoji only if the tone is casual.')
      : (ms ? 'Ini balasan e-mel: sapaan, isi dalam perenggan pendek, penutup seperti "Terima kasih." dan [Nama anda]. Tanpa baris subjek.' : 'These are email replies: a greeting, short paragraphs, a sign-off such as "Best regards," and [Your name]. No subject line.');
    var system = (ms ? 'Anda membantu orang di Malaysia membalas mesej. Tulis 3 pilihan balasan yang berbeza dalam bahasa Melayu baku yang sopan. Tujuan: ' + GOALS[goal][1] + '. Nada: ' + REPLY_TONES[tone][1] + '. ' + form +
        ' Guna hanya fakta dalam mesej dan nota; jika perlu maklumat yang tiada, tulis dalam kurungan seperti [tarikh]. Nomborkan "1." hingga "3.", satu balasan bagi setiap nombor, tanpa tajuk atau ulasan.'
      : 'You help people in Malaysia reply to messages. Write 3 different reply options in English (British spelling). Goal: ' + GOALS[goal][0] + '. Tone: ' + REPLY_TONES[tone][0] + '. ' + form +
        ' Use only facts in the message and notes; where a detail is needed but missing, write a placeholder such as [date]. Number them "1." to "3.", one reply per number, with no titles or commentary.');
    return { task: 'reply', temperature: 0.7, lang: ms ? 'ms' : 'en', user: user, system: system };
  }

  // ---- Resume summary, achievement bullets and cover letter.
  var LEVELS = {
    fresh: ['a fresh graduate or school leaver: lead with education, projects, internship and co-curricular results', 'graduan baharu atau lepasan sekolah: utamakan pendidikan, projek, latihan industri dan pencapaian kokurikulum'],
    experienced: ['an experienced professional: lead with results, scope and responsibility', 'profesional berpengalaman: utamakan hasil, skop dan tanggungjawab'],
    change: ['someone changing career: link transferable skills to the new role', 'seseorang yang bertukar kerjaya: kaitkan kemahiran boleh pindah dengan jawatan baharu']
  };
  var PARTS = { all: 1, summary: 1, bullets: 1, cover: 1 };
  var HEAD = { en: { summary: 'PROFILE SUMMARY', bullets: 'EXPERIENCE BULLET POINTS', cover: 'COVER LETTER' }, ms: { summary: 'RINGKASAN PROFIL', bullets: 'PENCAPAIAN DAN TUGAS', cover: 'SURAT IRINGAN' } };

  function resume(o) {
    var ms = o.lang === 'ms', k = ms ? 'ms' : 'en', i = ms ? 1 : 0, level = pick(LEVELS, o.level, 'experienced'), part = pick(PARTS, o.part, 'all'), H = HEAD[k];
    var user = line(ms ? 'Jawatan dipohon' : 'Job applied for', cut(o.job, 150)) + line(ms ? 'Syarikat' : 'Company', cut(o.company, 120)) + line(ms ? 'Nama' : 'Name', cut(o.name, 100)) +
      (ms ? 'Pengalaman, pendidikan dan kemahiran:\n' : 'Experience, education and skills:\n') + cut(o.details, FACTS.details.resume);
    var want = part === 'all' ? ['summary', 'bullets', 'cover'] : [part];
    var spec = {
      summary: ms ? '"' + H.summary + '": 3 hingga 4 ayat tanpa kata ganti nama "saya", sesuai di bahagian atas resume.' : '"' + H.summary + '": 3 to 4 sentences without "I", for the top of the resume.',
      bullets: ms ? '"' + H.bullets + '": 3 hingga 7 poin bermula dengan "- " dan kata kerja aktif, satu poin bagi setiap fakta yang diberi; jangan tambah tugas, sifat atau hasil yang tidak disebut, dan guna angka hanya jika diberi.' : '"' + H.bullets + '": 3 to 7 points starting with "- " and a strong action verb, one point per fact the user gave; never add duties, qualities or results the user did not mention, and use numbers only where the user gave them.',
      cover: ms ? '"' + H.cover + '": surat iringan 180 hingga 250 patah perkataan kepada pengurus pengambilan, dengan [Tarikh], sapaan, 3 perenggan dan penutup "Yang benar," serta nama.' : '"' + H.cover + '": a 180 to 250 word cover letter to the hiring manager with [Date], a greeting, 3 paragraphs and "Yours sincerely," with the name.'
    };
    var system = (ms ? 'Anda penulis resume yang mahir untuk pasaran kerja Malaysia. Pengguna ialah ' + LEVELS[level][1] + '. Tulis dalam bahasa Melayu baku. Tulis bahagian berikut, setiap satu bermula dengan tajuknya dalam huruf besar pada baris sendiri: '
        : 'You are an expert resume writer for the Malaysian job market. The user is ' + LEVELS[level][0] + '. Write in English (British spelling). Write these sections, each starting with its heading in capitals on its own line: ') +
      want.map(function (w) { return spec[w]; }).join(' ') +
      (ms ? ' Guna hanya fakta yang diberi; jangan reka syarikat, gred, angka atau sijil. Jika perlu, guna ruang kosong seperti [nama syarikat]. Jangan masukkan nombor kad pengenalan, umur, agama, bangsa atau status perkahwinan. Tanpa tanda * atau Markdown.'
        : ' Use only facts the user gave; never invent employers, grades, figures or certificates. Use placeholders such as [company name] where needed. Do not include IC number, age, religion, race or marital status. No asterisks or Markdown.');
    return { task: 'resume', temperature: 0.5, lang: k, user: user, system: system };
  }

  // ---- Wishes (ucapan) for festivals and life events: several options or pantun. Sent with the reply budget.
  // Third field: 1 = Muslim occasion, 0 = another faith's festival (no Islamic prayer), 2 = any.
  var OCCASIONS = {
    raya: ['Hari Raya Aidilfitri', 'Hari Raya Aidilfitri (sertakan "Maaf Zahir dan Batin" jika sesuai)', 1],
    ramadan: ['the start of Ramadan', 'menyambut bulan Ramadan', 1],
    haji: ['Hari Raya Aidiladha', 'Hari Raya Aidiladha', 1],
    cny: ['Chinese New Year', 'Tahun Baru Cina', 0],
    deepavali: ['Deepavali', 'Deepavali', 0],
    christmas: ['Christmas', 'Hari Krismas', 0],
    newyear: ['the New Year', 'Tahun Baharu', 2],
    birthday: ['a birthday', 'hari jadi', 2],
    wedding: ['a wedding', 'majlis perkahwinan', 2],
    newbaby: ['the birth of a baby', 'kelahiran bayi', 2],
    graduation: ['a graduation', 'konvokesyen atau tamat pengajian', 2],
    getwell: ['getting well soon', 'semoga cepat sembuh', 2],
    condolence: ['condolences on a death', 'takziah atas kematian', 2],
    retirement: ['a retirement', 'persaraan', 2],
    farewell: ['farewell to a colleague leaving for a new job', 'perpisahan rakan sekerja yang bertukar kerja', 2]
  };
  var RECIPIENTS = {
    family: ['family members', 'ahli keluarga'], friend: ['a friend', 'kawan'], partner: ['a husband or wife', 'suami atau isteri'],
    boss: ['a boss', 'bos atau ketua'], colleague: ['colleagues', 'rakan sekerja'], customer: ['customers of a small business', 'pelanggan perniagaan kecil'],
    group: ['everyone in a WhatsApp group or social media followers', 'semua dalam kumpulan WhatsApp atau pengikut media sosial']
  };
  var WISH_TONES = {
    warm: ['warm and sincere', 'mesra dan ikhlas'], formal: ['formal and respectful', 'rasmi dan penuh hormat'],
    funny: ['light and funny, kind and never mocking', 'santai dan kelakar, baik hati dan tidak memperli'],
    islamic: ['warm, with a short Islamic prayer (doa) suited to the occasion', 'mesra, dengan doa ringkas yang sesuai mengikut Islam'],
    pantun: ['a Malay-style pantun', 'pantun']
  };
  var LENGTHS = {
    short: [5, '1 to 2 sentences, for a WhatsApp status or quick message', '1 hingga 2 ayat, sesuai untuk status atau mesej WhatsApp ringkas'],
    medium: [5, '3 to 4 sentences, for a card or a personal message', '3 hingga 4 ayat, sesuai untuk kad atau mesej peribadi'],
    long: [3, 'one paragraph of 60 to 100 words, for a speech, post or card', 'satu perenggan 60 hingga 100 patah perkataan, sesuai untuk ucapan, hantaran media sosial atau kad']
  };

  function wish(o) {
    var occ = pick(OCCASIONS, o.occasion, 'raya'), to = pick(RECIPIENTS, o.to, 'friend'), tone = pick(WISH_TONES, o.tone, 'warm'), len = pick(LENGTHS, o.size, 'short');
    var ms = o.lang !== 'en', i = ms ? 1 : 0;
    // Keep it respectful: no jokes about a death, no Islamic prayer for another faith's festival.
    if (occ === 'condolence' && tone === 'funny') tone = 'warm';
    if (tone === 'islamic' && OCCASIONS[occ][2] === 0) tone = 'warm';
    var n = tone === 'pantun' ? 3 : LENGTHS[len][0];
    var form = tone === 'pantun'
      ? (ms ? 'Setiap pilihan ialah pantun empat kerat berima a-b-a-b: dua baris pembayang tentang alam atau kehidupan di Malaysia, dan dua baris maksud yang membawa ucapan. Hujung baris 1 dan 3 mesti berbunyi sama, begitu juga baris 2 dan 4 (contoh: -an/-ung/-an/-ung). Setiap pantun mesti berlainan dan jangan ulang baris yang sama.' : 'Each option is a four-line pantun in English with an a-b-a-b rhyme: two lines of imagery from Malaysian nature or daily life, then two lines carrying the wish. Lines 1 and 3 must rhyme, and lines 2 and 4 must rhyme. Every pantun must be different; never repeat a line.')
      : (ms ? 'Panjang setiap pilihan: ' + LENGTHS[len][2] + '.' : 'Length of each option: ' + LENGTHS[len][1] + '.');
    var user = line(ms ? 'Majlis' : 'Occasion', OCCASIONS[occ][i]) + line(ms ? 'Kepada' : 'To', RECIPIENTS[to][i]) + line(ms ? 'Nama penerima' : 'Recipient name', cut(o.name, 80)) +
      line(ms ? 'Daripada' : 'From', cut(o.from, 80)) + line(ms ? 'Butiran tambahan' : 'Extra details', cut(o.details, FACTS.details.wish));
    var system = ms
      ? 'Anda penulis ucapan yang mahir untuk pembaca di Malaysia. Tulis ' + n + ' pilihan ucapan yang berbeza dalam bahasa Melayu untuk ' + OCCASIONS[occ][1] + ', ditujukan kepada ' + RECIPIENTS[to][1] + '. Nada: ' + WISH_TONES[tone][1] + '. ' + form +
        ' Guna nama dan butiran pengguna sahaja; jangan reka nama, umur atau peristiwa. Hormati semua agama dan kaum. Jangan sebut tahun, shio atau haiwan zodiak. Emoji hanya jika nada santai, paling banyak 2. Nomborkan "1." hingga "' + n + '.", tanpa tajuk atau ulasan, dan tanpa tanda * atau Markdown.'
      : 'You are an expert greeting writer for readers in Malaysia. Write ' + n + ' different wishes in English (British spelling) for ' + OCCASIONS[occ][0] + ', addressed to ' + RECIPIENTS[to][0] + '. Tone: ' + WISH_TONES[tone][0] + '. ' + form +
        ' Use only the names and details the user gave; never invent names, ages or events. Be respectful of every faith and culture. Never mention the year number or zodiac animal. Emoji only if the tone is light, at most 2. Number them "1." to "' + n + '.", with no titles or commentary, and no asterisks or Markdown.';
    return { task: 'reply', temperature: 0.8, lang: ms ? 'ms' : 'en', user: user, system: system };
  }

  // ---- Reply parsing: every tool returns a list of cards { title, text } for the page.
  function stripMd(t) { return String(t || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#{1,6}\s*/gm, '').replace(/^\s*\*\s+/gm, '- '); }
  function parse(tool, text) {
    var t = stripMd(A.clean(text)).trim();
    if (!t) return [];
    if (tool === 'reply' || tool === 'wish') {
      var out = [], cur = null;
      t.split('\n').forEach(function (raw) {
        var m = raw.match(/^\s*(?:option\s*|pilihan\s*)?(\d)\s*[.):\-]\s*(.*)$/i);
        if (m && Number(m[1]) === out.length + 1) { cur = { title: '', text: m[2] }; out.push(cur); }
        else if (cur) cur.text += '\n' + raw;
      });
      out = out.map(function (c) { return { title: '', text: c.text.replace(/^["“]|["”]$/g, '').trim() }; }).filter(function (c) { return c.text; });
      return out.length ? out : [{ title: '', text: t }];
    }
    if (tool === 'resume') {
      var heads = [HEAD.en.summary, HEAD.en.bullets, HEAD.en.cover, HEAD.ms.summary, HEAD.ms.bullets, HEAD.ms.cover], cards = [], card = null;
      t.split('\n').forEach(function (raw) {
        var h = raw.replace(/[":]/g, '').trim().toUpperCase();
        if (heads.indexOf(h) >= 0) { card = { title: h, text: '' }; cards.push(card); }
        else if (card) card.text += (card.text ? '\n' : '') + raw;
        else { card = { title: '', text: raw }; cards.push(card); }
      });
      return cards.map(function (c) { return { title: c.title, text: c.text.trim() }; }).filter(function (c) { return c.text; });
    }
    return [{ title: '', text: t }];
  }

  var builders = { letter: letter, reply: reply, resume: resume, wish: wish };
  function build(tool, o) { return (builders[tool] || letter)(o || {}); }

  return { FACTS: FACTS, LETTERS: LETTERS, GOALS: GOALS, REPLY_TONES: REPLY_TONES, LEVELS: LEVELS, PARTS: PARTS, HEAD: HEAD, OCCASIONS: OCCASIONS, RECIPIENTS: RECIPIENTS, WISH_TONES: WISH_TONES, LENGTHS: LENGTHS,
    noticeWeeks: noticeWeeks, letter: letter, reply: reply, resume: resume, wish: wish, build: build, parse: parse };
});
