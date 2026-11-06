// One source of truth for the per-page social images and Pinterest pins. build.mjs, social-images.mjs,
// pinterest-csv.mjs and validate.mjs all read it, so the images, tags, feeds and CSV files cannot drift apart.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { icons, renderIcon } from './icons.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const site = JSON.parse(fs.readFileSync(path.join(dir, 'site.json'), 'utf8'));

// Bump when the card design below changes: every image then re-renders.
export const DESIGN = 1;
export const OG = { width: 1200, height: 630 };
export const PIN = { width: 1000, height: 1500 };
export const LIMITS = { title: 100, description: 500 };
export const imageDir = 'assets/social';
export const manifestFile = 'assets/social/manifest.json';

// One Pinterest board per topic and language. An RSS feed publishes to exactly one board, so each pair gets its own feed.
// A board name must not contain "/": the bulk CSV reads that as Board/Section.
export const boards = {
  'salary-tax': {
    en: 'Malaysia Salary, Tax and Business Calculators', ms: 'Kalkulator Gaji, Cukai dan Perniagaan Malaysia',
    from: '#2a1f9e', to: '#6c4ce0', pages: ['salary-calculator-malaysia', 'income-tax-calculator-malaysia', 'eis-calculator-malaysia',
      'employer-cost-calculator-malaysia', 'overtime-calculator-malaysia', 'prorated-salary-calculator-malaysia',
      'annual-leave-calculator-malaysia', 'termination-benefits-calculator-malaysia', 'working-days-calculator-malaysia',
      'sspa-salary-calculator', 'sst-calculator-malaysia', 'str-calculator-malaysia', 'freelance-rate-calculator-malaysia',
      'profit-margin-calculator-malaysia', 'roas-calculator']
  },
  'savings-loans': {
    en: 'Malaysia Savings, Investment and Loan Calculators', ms: 'Kalkulator Simpanan, Pelaburan dan Pinjaman Malaysia',
    from: '#0b3d6b', to: '#0f7fb8', pages: ['epf-calculator', 'asb-dividend-calculator', 'fixed-deposit-calculator-malaysia',
      'unit-trust-calculator-malaysia', 'retirement-savings-calculator-malaysia', 'retirement-age-calculator-malaysia',
      'sspn-calculator', 'bursa-share-fee-calculator', 'gold-price-malaysia', 'ar-rahnu-calculator-malaysia',
      'personal-loan-calculator-malaysia', 'debt-consolidation-calculator-malaysia', 'ptptn-repayment-calculator',
      'currency-converter-malaysia', 'education-cost-calculator-malaysia']
  },
  'home-bills': {
    en: 'Malaysia Home, Property and Bill Calculators', ms: 'Kalkulator Rumah, Hartanah dan Bil Malaysia',
    from: '#04524b', to: '#0d9488', pages: ['home-loan-calculator-malaysia', 'refinance-calculator-malaysia',
      'rent-vs-buy-calculator-malaysia', 'rpgt-calculator-malaysia', 'land-size-converter-malaysia',
      'tenancy-stamp-duty-calculator-malaysia', 'assessment-tax-calculator-malaysia', 'tnb-bill-calculator',
      'water-bill-calculator-malaysia', 'solar-calculator-malaysia']
  },
  'car-road': {
    en: 'Malaysia Car and Road Cost Calculators', ms: 'Kalkulator Kos Kereta dan Jalan Raya Malaysia',
    from: '#8f1d14', to: '#e0531f', pages: ['car-loan-calculator-malaysia', 'road-tax-calculator-malaysia', 'ncd-calculator-malaysia',
      'fuel-cost-calculator-malaysia', 'ev-vs-petrol-cost-calculator-malaysia', 'driving-licence-cost-malaysia',
      'traffic-summons-calculator-malaysia']
  },
  islamic: {
    en: 'Islamic Calculators for Malaysian Muslims', ms: 'Kalkulator Islam untuk Muslim Malaysia',
    from: '#0f3d24', to: '#1f7a45', pages: ['zakat-calculator-malaysia', 'gold-zakat-calculator-malaysia', 'faraid-calculator',
      'fidyah-calculator', 'hajj-cost-calculator-malaysia', 'iddah-calculator', 'mas-kahwin-malaysia',
      'qibla-direction-malaysia', 'hijri-date-converter']
  },
  'family-study': {
    en: 'Health, Family and Student Calculators Malaysia', ms: 'Kalkulator Kesihatan, Keluarga dan Pelajar Malaysia',
    from: '#8a1252', to: '#db2777', pages: ['age-calculator-malaysia', 'bmi-calculator-malaysia', 'calorie-calculator-malaysia',
      'due-date-calculator-malaysia', 'cgpa-calculator', 'cgpa-to-percentage', 'shoe-size-converter']
  },
  parcel: {
    en: 'Malaysia Parcel Tracking and Courier Finder', ms: 'Semak Tracking Parcel dan Cari Kurier Malaysia',
    from: '#7c3a06', to: '#c9700c', pages: ['parcel-tracking-malaysia', 'pos-laju-tracking', 'jnt-tracking', 'ninja-van-tracking',
      'gdex-tracking', 'citylink-tracking', 'pos-laju-near-me', 'jnt-near-me', 'ninja-van-near-me']
  },
  'online-tools': {
    en: 'Free Online Tools for Developers, Creators and AI', ms: 'Alat Dalam Talian Percuma dan AI',
    from: '#14142b', to: '#3b3b8f', pages: ['ai-prompt-generator', 'image-to-prompt', 'javascript-minifier', 'css-minifier',
      'unused-css-remover', 'html-beautifier']
  }
};

const copy = {
  en: { calc: 'Free Malaysian calculator', tool: 'Free online tool', cta: 'Try it free', includes: 'Includes', close: 'Free to use, no signup.' },
  ms: { calc: 'Kalkulator percuma Malaysia', tool: 'Alat percuma', cta: 'Cuba percuma', includes: 'Termasuk', close: 'Percuma, tanpa daftar.' }
};

const slugOf = p => p.replace(/\//g, '');
const pageBoard = new Map(Object.entries(boards).flatMap(([id, b]) => b.pages.map(slug => [slug, id])));

export function loadPages() {
  const folder = path.join(dir, 'pages');
  return fs.readdirSync(folder).filter(f => f.endsWith('.html')).sort().map(file => {
    const m = fs.readFileSync(path.join(folder, file), 'utf8').match(/^<!--page\r?\n([\s\S]*?)\r?\n-->\r?\n/);
    if (!m) throw new Error(`Missing front matter in pages/${file}`);
    return JSON.parse(m[1]);
  });
}
export const loadCatalog = () => JSON.parse(fs.readFileSync(path.join(dir, 'tools.json'), 'utf8')).filter(t => t.live);

// "EPF Calculator Malaysia 2026: KWSP Dividend & Retirement" becomes a big headline and a smaller line.
const splitTitle = title => {
  const i = title.indexOf(': ');
  return i < 0 ? [title, ''] : [title.slice(0, i), title.slice(i + 2)];
};
const pickBullets = features => {
  const short = features.filter(f => f.length <= 46);
  return (short.length >= 3 ? short : [...features].sort((a, b) => a.length - b.length)).slice(0, 3);
};
const describe = (base, features, t) => {
  for (let n = Math.min(4, features.length); n >= 0; n--) {
    const list = n ? ` ${t.includes}: ${features.slice(0, n).join('; ')}.` : '';
    const text = `${base}${list} ${t.close}`;
    if (text.length <= LIMITS.description) return text;
  }
  return base.slice(0, LIMITS.description);
};

function iconFor(page, catalogByPath) {
  const entry = [page.path, ...Object.values(page.alternates || {})].map(p => catalogByPath.get(p)).find(Boolean);
  if (entry) return entry.icon;
  if (/near-me|terdekat/.test(page.path)) return 'courier-near-me';
  if (/tracking/.test(page.path)) return 'parcel-tracking-malaysia';
  throw new Error(`No icon for ${page.path}: add it to tools.json`);
}

// Every published tool page on this host, in both languages. Pairs share a board through the English slug.
export function buildPins(pages, catalog) {
  const byPath = new Map(pages.map(p => [p.path, p]));
  const catalogByPath = new Map(catalog.filter(t => t.url.startsWith(site.origin + '/')).map(t => [t.url.slice(site.origin.length), t]));
  return pages.filter(p => p.app && p.sitemap !== false).map(p => {
    const en = p.lang === 'en' ? p : byPath.get(p.alternates?.en) || p;
    const board = pageBoard.get(slugOf(en.path));
    if (!board) throw new Error(`No Pinterest board for ${en.path}: add it to boards in tools-src/social.mjs`);
    const t = copy[p.lang];
    const slug = slugOf(p.path);
    const [head, sub] = splitTitle(p.title);
    return {
      key: slug, kind: 'page', path: p.path, url: site.origin + p.path, lang: p.lang, board,
      boardName: boards[board][p.lang], title: p.title, head, sub, bullets: pickBullets(p.app.features || []),
      kicker: board === 'online-tools' || board === 'parcel' ? t.tool : t.calc, cta: t.cta, icon: iconFor(p, catalogByPath),
      description: describe(p.description, p.app.features || [], t), keywords: (p.about || []).join(', '),
      alt: `${p.title}. ${site.brand} Tools`, date: p.datePublished,
      og: `/${imageDir}/og/${slug}.jpg`, pin: `/${imageDir}/pin/${slug}.jpg`
    };
  });
}

// Tools still hosted on the main blog. Pinterest rejects RSS links outside the claimed domain, so these go through the CSV.
export function buildBlogPins(pages, catalog) {
  const moved = new Set(pages.flatMap(p => [].concat(p.bloggerFrom || []).map(r => Array.isArray(r) ? r[0] : r)));
  const t = copy.en;
  return catalog.filter(c => !c.url.startsWith(site.origin + '/') && !moved.has(c.url)).map(c => ({
    key: 'blog-' + c.icon, kind: 'blog', url: c.url, lang: 'en', board: 'online-tools', boardName: boards['online-tools'].en,
    title: `${c.name}: Free Online Tool`, head: c.name, sub: c.desc, bullets: [], kicker: t.tool, cta: t.cta, icon: c.icon,
    description: `${c.desc} ${t.close}`, keywords: [c.name, site.categories[c.cat].label].join(', '),
    alt: `${c.name}. ${site.brand} Tools`, pin: `/${imageDir}/pin/blog-${c.icon}.jpg`
  }));
}

// Changes only when something printed on the image changes, so a rebuild never churns hundreds of binary files.
export const imageHash = pin => createHash('sha256').update(JSON.stringify([DESIGN, pin.head, pin.sub, pin.bullets, pin.kicker,
  pin.cta, pin.board, icons[pin.icon]])).digest('hex').slice(0, 16);

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const host = new URL(site.origin).hostname;
const page = (w, h, css, body, fit) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:${w}px;height:${h}px;overflow:hidden;font-family:system-ui,"Segoe UI",Roboto,Arial,sans-serif;color:#fff}
.brand{display:flex;align-items:center;font-weight:700}
.brand img{border-radius:22%;background:#fff}
.tile{background:#fff;display:flex;align-items:center;justify-content:center}
.tile svg{width:100%;height:100%}
h1{font-weight:800;letter-spacing:-.02em;line-height:1.08}
${css}</style></head><body>${body}<script>
// Shrink each text box until it fits, so long titles never clip.
for (const [sel, min, limit] of ${JSON.stringify(fit)}) {
  const el = document.querySelector(sel); if (!el) continue;
  let size = parseFloat(getComputedStyle(el).fontSize);
  while ((el.offsetHeight > limit || el.scrollWidth > el.clientWidth) && size > min) el.style.fontSize = (size -= 2) + 'px';
}
</script></body></html>`;

export function ogHtml(pin, logo) {
  const b = boards[pin.board];
  return page(OG.width, OG.height, `
body{background:linear-gradient(135deg,${b.from},${b.to});padding:52px 60px;display:grid;grid-template-columns:1fr 300px;grid-template-rows:auto 1fr auto;column-gap:48px}
.brand{grid-column:1/3;gap:14px;font-size:27px}.brand img{width:54px;height:54px}
.text{display:flex;flex-direction:column;justify-content:center;min-height:0;gap:16px}
h1{font-size:78px}
h2{font-size:33px;font-weight:500;line-height:1.25;opacity:.94}
.tile{align-self:center;width:300px;height:300px;border-radius:44px;padding:58px;color:${b.from}}
.foot{grid-column:1/3;display:flex;justify-content:space-between;font-size:25px;font-weight:600}
.foot span:first-child{opacity:.94}`, `
<div class="brand"><img src="${logo}" alt=""><span>${esc(site.brand)} Tools</span></div>
<div class="text"><h1>${esc(pin.head)}</h1>${pin.sub ? `<h2>${esc(pin.sub)}</h2>` : ''}</div>
<div class="tile">${renderIcon(pin.icon)}</div>
<div class="foot"><span>${esc(pin.kicker)}</span><span>${host}</span></div>`, [['h1', 40, 270], ['h2', 22, 86]]);
}

export function pinHtml(pin, logo) {
  const b = boards[pin.board];
  const list = pin.bullets.length
    ? `<ul>${pin.bullets.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
    : `<p class="lead">${esc(pin.sub)}</p>`;
  return page(PIN.width, PIN.height, `
body{background:linear-gradient(160deg,${b.from},${b.to});padding:60px 64px;display:flex;flex-direction:column}
.brand{gap:18px;font-size:34px}.brand img{width:72px;height:72px}
.mid{flex:1;display:flex;flex-direction:column;justify-content:center;min-height:0}
.tile{width:180px;height:180px;border-radius:40px;padding:34px;color:${b.from};margin-bottom:28px;flex:none}
.kicker{font-size:34px;font-weight:700;opacity:.94;margin-bottom:14px}
h1{font-size:128px;flex:none}
h2{font-size:44px;font-weight:500;line-height:1.25;margin-top:20px;opacity:.94;flex:none}
.card{background:#fff;color:#16162a;border-radius:32px;padding:32px 36px;height:300px;overflow:hidden;display:flex;align-items:center;flex:none}
ul{list-style:none;padding:0;display:grid;gap:18px;width:100%}
li{font-size:34px;font-weight:600;line-height:1.22;padding-left:52px;position:relative}
li:before{content:"";position:absolute;left:4px;top:6px;width:30px;height:15px;border-left:6px solid ${b.to};border-bottom:6px solid ${b.to};transform:rotate(-45deg)}
.lead{font-size:38px;font-weight:600;line-height:1.3}
.foot{display:flex;justify-content:space-between;align-items:center;margin-top:34px;font-size:32px;font-weight:600;flex:none}
.cta{background:#ffd84d;color:#16162a;font-weight:800;padding:18px 34px;border-radius:99px;font-size:36px}`, `
<div class="brand"><img src="${logo}" alt=""><span>${esc(site.brand)} Tools</span></div>
<div class="mid"><div class="tile">${renderIcon(pin.icon)}</div>
<div class="kicker">${esc(pin.kicker)}</div>
<h1>${esc(pin.head)}</h1>
${pin.sub && pin.bullets.length ? `<h2>${esc(pin.sub)}</h2>` : ''}</div>
<div class="card">${list}</div>
<div class="foot"><span class="cta">${esc(pin.cta)} &rarr;</span><span>${host}</span></div>`, [['h1', 60, 430], ['h2', 28, 116], ['.lead', 26, 236]]);
}
