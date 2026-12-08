// Validate generated SEO files and local resources without third-party packages.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { icons } from './icons.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Everything public is checked as deployed, from docs/; sources come from tools-src/.
const pub = path.join(root, 'docs');
const read = name => fs.readFileSync(name.startsWith('tools-src/') ? path.join(root, name) : path.join(pub, name), 'utf8');
const site = JSON.parse(read('tools-src/site.json'));
const tools = JSON.parse(read('tools-src/tools.json')).filter(t => t.live);
const html = read('index.html');
assert(!/\{\{[A-Z0-9_]+\}\}/.test(html), 'Unresolved template placeholders');
assert.equal((html.match(/<h1\b/g) || []).length, 1, 'Exactly one main heading');
assert(html.includes(`<link rel="canonical" href="${site.origin}/">`), 'Canonical URL');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
assert.equal(new Set(ids).size, ids.length, 'Unique element IDs');
for (const m of html.matchAll(/\bhref="#([^"]+)"/g)) assert(ids.includes(m[1]), `Missing fragment ${m[1]}`);
for (const m of html.matchAll(/\b(?:src|href)="(\/assets\/[^"?#]+)"/g)) {
  assert(fs.statSync(path.join(pub, m[1])).size > 0, `Missing or empty resource ${m[1]}`);
}
const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
// The home page features the 18 flagship tools (tools.json "flagship" rank) and links every category hub.
const flagship = tools.filter(t => Number.isInteger(t.flagship)).sort((a, b) => a.flagship - b.flagship);
assert.equal(flagship.length, 18, 'Eighteen flagship tools');
const list = graph.find(item => item['@type'] === 'ItemList');
assert.equal(list.numberOfItems, flagship.length, 'Home schema count matches featured tools');
assert.deepEqual(list.itemListElement.map(item => item.url), flagship.map(item => item.url));
const cardLinks = page => [...page.matchAll(/<li class="card" data-cat="[^"]+">[\s\S]*?class="card-link" href="([^"]+)"/g)].map(m => m[1]);
// Cards on this host use root-relative links.
const rel = u => u.replace(site.origin, '');
assert.deepEqual(cardLinks(html), flagship.map(item => rel(item.url)), 'Home cards match featured tools');
assert(!/class="go"|Use tool &rarr;/.test(html), 'Card titles are the only card anchors');
assert.equal(new Set(tools.map(item => item.icon)).size, tools.length, 'Unique icon keys');
assert.equal(new Set(tools.map(item => icons[item.icon])).size, tools.length, 'Distinct SVG artwork');
// Category hubs: one static page per live category listing exactly that category's tools.
const liveCats = Object.keys(site.categories).filter(c => tools.some(t => t.cat === c));
const hubOf = c => '/' + site.categories[c].slug + '/';
for (const c of liveCats) {
  const hub = read(hubOf(c).slice(1) + 'index.html'), inCat = tools.filter(t => t.cat === c).sort((a, b) => (a.flagship || 99) - (b.flagship || 99)); // flagship tools first
  assert(html.includes(`class="card-link" href="${hubOf(c)}"`), `Home links the ${c} hub`);
  assert.deepEqual(cardLinks(hub), inCat.map(item => rel(item.url)), `Hub ${hubOf(c)} lists its category`);
  const toolIcons = [...hub.matchAll(/data-icon="([^"]+)" aria-hidden="true"><svg\b/g)].map(m => m[1]);
  assert.deepEqual(toolIcons, inCat.map(item => item.icon), `Every card on ${hubOf(c)} has its own inline icon`);
  const hg = JSON.parse(hub.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const il = hg.find(n => n['@type'] === 'ItemList');
  assert.deepEqual(il.itemListElement.map(i => i.url), inCat.map(t => t.url), `Hub ItemList on ${hubOf(c)}`);
  assert(hg.some(n => n['@type'] === 'CollectionPage' && n.mainEntity['@id'] === il['@id']), `CollectionPage on ${hubOf(c)}`);
  const words = hub.match(/<p class="answer">([\s\S]*?)<\/p>/)[1] + ' ' + hub.match(/<div class="container hub-about">([\s\S]*?)<\/div>/)[1].replace(/<[^>]+>/g, ' ');
  const n = words.trim().split(/\s+/).length;
  assert(n >= 200 && n <= 300, `Hub intro on ${hubOf(c)} is 200-300 words (${n})`);
}
const faq = graph.find(item => item['@type'] === 'FAQPage');
assert.equal(faq.mainEntity.length, (html.match(/<details>/g) || []).length, 'FAQ schema matches visible questions');
for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
const llms = read('llms.txt');
for (const tool of tools) assert(llms.includes(`](${tool.url})`), `Missing LLM tool ${tool.name}`);
for (const tool of JSON.parse(read('tools-src/tools.json')).filter(t => !t.live)) assert(!llms.includes(tool.url), `Unpublished LLM link ${tool.name}`);
// ---- generated pages in docs/
const pageDirs = fs.readdirSync(pub, { withFileTypes: true })
  .filter(d => d.isDirectory() && d.name !== 'assets').map(d => '/' + d.name + '/');
const pageHtml = new Map(pageDirs.map(p => [p, read(p.slice(1) + 'index.html')]));
// sitemap.xml is an index of section sitemaps on this host; together they list every page exactly once.
const locs = xml => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const sitemapIndex = read('sitemap.xml');
assert(/^<\?xml[^>]*>\n<sitemapindex xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/.test(sitemapIndex), 'sitemap.xml is a sitemap index');
const childSitemaps = locs(sitemapIndex);
assert.deepEqual(childSitemaps.map(u => u.replace(site.origin + '/', '')).sort(), fs.readdirSync(pub).filter(f => /^sitemap-[a-z]+\.xml$/.test(f)).sort(), 'Index lists every section sitemap');
assert(['pages', 'calculators', 'tools', 'solat'].every(n => childSitemaps.includes(`${site.origin}/sitemap-${n}.xml`)), 'Pages, calculators, tools and prayer time sitemaps');
const childXml = childSitemaps.map(u => read(u.replace(site.origin + '/', '')));
const locations = childXml.flatMap(locs);
assert.deepEqual(locations.sort(), [site.origin + '/', ...pageDirs.map(p => site.origin + p)].sort(), 'Sitemaps list the home page and every generated page once');
const indexDates = [...sitemapIndex.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(m => m[1]);
childXml.forEach((x, i) => {
  const dates = [...x.matchAll(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)].map(m => m[1]);
  assert.equal(dates.length, locs(x).length, `Every URL has a lastmod in ${childSitemaps[i]}`);
  assert.equal(indexDates[i], dates.sort().pop(), `Index lastmod is the newest in ${childSitemaps[i]}`);
});
const routeExists = href => href === '/' || pageHtml.has(href) || fs.existsSync(path.join(pub, href));
for (const [p, page] of pageHtml) {
  const where = ` on ${p}`;
  assert(!/\{\{[A-Z0-9_]+\}\}/.test(page), 'Unresolved placeholders' + where);
  assert.equal((page.match(/<h1\b/g) || []).length, 1, 'One h1' + where);
  assert(page.includes(`<link rel="canonical" href="${site.origin + p}">`), 'Canonical' + where);
  const title = page.match(/<title>([^<]+)<\/title>/)[1];
  assert(title.length <= 70, `Title under 70 characters${where}: ${title.length}`);
  const pids = [...page.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(pids).size, pids.length, 'Unique IDs' + where);
  for (const m of page.matchAll(/\bhref="#([^"]+)"/g)) assert(pids.includes(m[1]), `Missing fragment ${m[1]}${where}`);
  for (const m of page.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g)) for (const id of m[1].split(' ')) assert(pids.includes(id), `Missing ARIA target ${id}${where}`);
  for (const m of page.matchAll(/\b(?:src|href)="(\/[^"?#]*)/g)) assert(routeExists(m[1]), `Broken internal link ${m[1]}${where}`);
  const g = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  assert(g.some(n => n['@type'] === 'BreadcrumbList'), 'Breadcrumb schema' + where);
  const pf = g.find(n => n['@type'] === 'FAQPage');
  assert.equal(pf ? pf.mainEntity.length : 0, (page.match(/<details>/g) || []).length, 'FAQ schema matches visible questions' + where);
  for (const m of page.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)) {
    const other = m[2].replace(site.origin, '');
    assert(other === '/' || pageHtml.has(other), `hreflang target exists${where}`);
    assert(pageHtml.get(other)?.includes(`href="${site.origin + p}"`) ?? true, `hreflang is reciprocal${where}`);
  }
  for (const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
  assert(!/href="[^"]*\?cat=/.test(page), 'Category links use hub URLs, not ?cat=' + where);
}
assert(!/href="[^"]*\?cat=/.test(html), 'Home category links use hub URLs');
// Bilingual directory: / (en-MY) and /ms/ (ms-MY) point at each other, both with / as x-default.
const msHub = pageHtml.get(site.msHub.path);
assert(msHub && msHub.startsWith('<!DOCTYPE html>\n<html lang="ms"'), 'Malay directory hub is a Malay page');
for (const page of [html, msHub]) {
  assert(page.includes(`hreflang="en-MY" href="${site.origin}/"`), 'en-MY alternate to /');
  assert(page.includes(`hreflang="ms-MY" href="${site.origin}${site.msHub.path}"`), 'ms-MY alternate to /ms/');
  assert(page.includes(`hreflang="x-default" href="${site.origin}/"`), 'x-default is /');
}
// Every live bilingual tool has its Malay page on /ms/, and cards show EN | BM instead of a description suffix.
for (const t of tools.filter(t => t.pair && t.url.startsWith(site.origin))) {
  const ms = t.lang === 'ms' ? rel(t.url) : '/' + t.pair + '/';
  assert(msHub.includes(`class="card-link" href="${ms}"`), `/ms/ lists ${ms}`);
}
assert(!/(English and Bahasa Melayu|Bahasa Melayu and English)\.<\/p>/.test(html + msHub), 'No language suffix in card descriptions');
// Related tools: one merged block per tool page (hand-picked links first, then at least three tag-graph picks), with at
// least 4 internal tool links, placed before the share bar. The old separate hand-picked section must be gone.
const toolPagePaths = [...pageHtml].filter(([, page]) => page.includes('"@type":"WebApplication"')).map(([p]) => p);
for (const p of toolPagePaths) {
  const page = pageHtml.get(p), block = page.match(/<section class="container prose related-tools" aria-labelledby="related-heading">([\s\S]*?)<\/section>/);
  assert(block, `Related tools block on ${p}`);
  assert(!page.includes('id="related-h"'), `One related tools block on ${p}`);
  const links = [...block[1].match(/<div class="related">([\s\S]*?)<\/div>/)[1].matchAll(/<a href="([^"]+)"/g)].map(m => m[1]);
  assert(new Set(links).size === links.length, `No duplicate related links on ${p}`);
  const internal = links.filter(l => l.startsWith('/'));
  assert(internal.length >= 4, `At least 4 internal related tools on ${p} (${internal.length})`);
  for (const l of internal) assert(pageHtml.has(l) && l !== p, `Related link ${l} on ${p} is another page on this site`);
  for (const l of links.filter(l => !l.startsWith('/'))) assert(/^https:\/\//.test(l), `Related link ${l} on ${p} is absolute https`);
  if (page.includes('class="container share"')) assert(page.indexOf('related-heading') < page.indexOf('class="container share"'), `Related tools sit above the share bar on ${p}`);
}
// One entity graph with the blog: the Organization and blog WebSite @ids the main site declares.
const ORG = site.mainSite + '/#organization';
for (const [p, page] of [['/', html], ...pageHtml]) {
  const g = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  assert(!page.includes(site.mainSite + '/#org"'), `Old #org entity id on ${p}`);
  assert.equal(g.find(n => n['@type'] === 'Organization')['@id'], ORG, `Organization @id on ${p}`);
  const ws = g.find(n => n['@type'] === 'WebSite');
  assert(ws.isPartOf && ws.isPartOf['@id'] === site.mainSite + '/#website' && ws.publisher['@id'] === ORG, `WebSite is part of the blog on ${p}`);
  const app = g.find(n => n['@type'] === 'WebApplication');
  if (app) {
    assert(Array.isArray(app.featureList) && app.featureList.length, `featureList on ${p}`);
    assert(/^\d{4}-\d{2}-\d{2}$/.test(app.softwareVersion) && /^\d{4}-\d{2}-\d{2}$/.test(app.dateModified) && /^(en|ms)-MY$/.test(app.inLanguage), `softwareVersion, dateModified and inLanguage on ${p}`);
  }
  // HowTo steps must be the visible list, in order.
  const howto = g.find(n => n['@type'] === 'HowTo');
  const ol = page.match(/<ol data-howto>([\s\S]*?)<\/ol>/);
  assert.equal(Boolean(howto), Boolean(ol), `HowTo schema only with a visible step list on ${p}`);
  if (howto) {
    const visible = [...ol[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().replace(/&amp;/g, '&'));
    assert.deepEqual(howto.step.map(s => s.text), visible, `HowTo steps match the page on ${p}`);
  }
}
for (const slug of ['pdf-converter', 'passport-photo-malaysia', 'whatsapp-sticker-maker', 'unused-css-remover']) {
  assert(pageHtml.get(`/${slug}/`).includes('"@type":"HowTo"'), `HowTo schema on /${slug}/`);
}
// Editorial silo: tools with a blog guide show it below the calculator in both languages; featured.json feeds the blog.
for (const t of tools.filter(t => t.blogUrl)) {
  for (const p of [rel(t.url), ...(t.pair ? ['/' + t.pair + '/'] : [])]) {
    const page = pageHtml.get(p), card = page.indexOf('<aside class="container guide"');
    assert(card > page.indexOf('class="calc') && page.includes(`<a href="${t.blogUrl}"`), `Blog guide card below the calculator on ${p}`);
  }
}
const featured = JSON.parse(read('featured.json'));
assert.equal(featured.items.length, 8, 'featured.json has 8 calculators');
assert.equal(new Set(featured.items.map(i => i.url)).size, 8, 'featured.json items are distinct');
for (const i of featured.items) {
  assert(i.title && i.summary && i.category && i.slug && typeof i.badge === 'string', `featured.json fields for ${i.url}`);
  assert(pageHtml.has(rel(i.url)) && i.url === `${site.origin}/${i.slug}/` && tools.some(t => t.url === i.url && t.featured), `featured.json item is a live featured tool: ${i.url}`);
}
assert(featured.items.filter(i => i.seasonal).length <= 3, 'At most 3 seasonal picks');
// Orphan guard: count the distinct pages linking to each tool page (nav, hubs, related blocks and body links all count).
const incoming = new Map(toolPagePaths.map(p => [p, new Set()]));
for (const [from, page] of [['/', html], ...pageHtml]) {
  for (const m of page.matchAll(/<a\b[^>]*\bhref="([^"#?]+)/g)) {
    const to = m[1].startsWith(site.origin + '/') ? m[1].slice(site.origin.length) : m[1];
    if (to !== from && incoming.has(to)) incoming.get(to).add(from);
  }
}
const orphans = [...incoming].filter(([, from]) => from.size < 3).map(([p, from]) => `${p} (${from.size})`);
assert.deepEqual(orphans, [], `Tool pages with fewer than 3 incoming internal links: ${orphans.join(', ')}`);
assert.equal((html.match(/<p class="langs">/g) || []).length, flagship.filter(t => t.pair).length, 'EN | BM pill on bilingual home cards');
for (const f of fs.readdirSync(path.join(pub, 'assets/js'))) new vm.Script(read('assets/js/' + f));
assert(childXml.every(x => x.includes('xmlns:xhtml')) && childXml.some(x => x.includes('hreflang="ms-MY"')), 'Sitemaps carry hreflang alternates');
// Pinterest feeds (one per board): every tool page (not the generated state prayer time pages) has a pin image, and every item points at a real file on this host.
const feeds = fs.readdirSync(pub).filter(f => /^pinterest-[a-z]+\.xml$/.test(f));
assert(feeds.length > 0, 'Pinterest feeds built');
const pinned = new Set();
for (const f of feeds) {
  const x = read(f);
  for (const m of x.matchAll(/<enclosure url="([^"]+)" length="(\d+)"/g)) {
    assert(m[1].startsWith(site.origin + '/assets/pins/'), `Pin image on this host in ${f}`);
    assert.equal(fs.statSync(path.join(pub, m[1].slice(site.origin.length))).size, +m[2], `Pin size matches in ${f}`);
  }
  for (const m of x.matchAll(/<guid isPermaLink="true">([^<]+)<\/guid>/g)) { assert(pageHtml.has(m[1].replace(site.origin, '')), `Pin links a page in ${f}`); pinned.add(m[1].replace(site.origin, '')); }
}
for (const [p, page] of pageHtml) if (page.includes('"@type":"WebApplication"') && (p === '/prayer-times-malaysia/' || !/^\/(waktu-solat|prayer-times)-/.test(p))) assert(pinned.has(p), `Missing Pinterest pin for ${p}: run node tools-src/pins.mjs`);
assert(read('robots.txt').includes(`Sitemap: ${site.origin}/sitemap.xml`), 'Robots sitemap URL');
// Robots: nothing is disallowed. UTM-tagged URLs stay crawlable so Google can read their canonical tag and merge them.
{
  const robotsCore = createRequire(import.meta.url)('../assets/js/robots-core.js'), robots = read('robots.txt');
  assert(!robots.includes('Disallow:'), 'Public resources, noindex 404 and UTM URLs remain crawlable');
  for (const u of ['/', '/word-counter/', '/404.html', '/sitemap.xml', '/word-counter/?utm_source=pinterest&utm_medium=social'])
    for (const bot of ['Googlebot', 'Bingbot', 'Mediapartners-Google']) assert(robotsCore.test(robots, site.origin + u, bot).allowed, `${bot} may crawl ${u}`);
}
// The Blogger redirect block is pasted into an XML theme: every "&" must start an entity or Blogger refuses to save.
assert(!/&(?!(amp|lt|gt|quot|apos|#\d+);)/.test(fs.readFileSync(new URL('../documentation/blogger-redirects.xml', import.meta.url), 'utf8')), 'blogger-redirects.xml is valid XML (escape & as &amp;)');
// Canonical and og:url: absolute, this host, no query or fragment, trailing slash, the page's own path, identical.
for (const [p, page] of [['/', html], ...pageHtml]) {
  const canon = page.match(/<link rel="canonical" href="([^"]+)">/)[1], og = page.match(/<meta property="og:url" content="([^"]+)">/)[1];
  assert(/^https:\/\/[^/?#]+(\/[a-z0-9-]+)*\/$/.test(canon) && canon === site.origin + p, `Clean trailing-slash canonical on ${p}: ${canon}`);
  assert.equal(og, canon, `og:url matches the canonical on ${p}`);
}
assert(read('404.html').includes('content="noindex,follow"'), '404 indexing directive');

const manifest = JSON.parse(read('manifest.webmanifest'));
assert.equal(manifest.id, '/');
assert.equal(manifest.scope, '/');
assert.equal(manifest.start_url, '/');
assert.equal(manifest.display, 'standalone');
assert(html.includes('<link rel="manifest" href="/manifest.webmanifest">'), 'Manifest linked in page');
for (const icon of manifest.icons) {
  const bytes = fs.readFileSync(path.join(pub, icon.src));
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG', 'Manifest icons are PNGs');
  const size = `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
  assert.equal(size, icon.sizes, 'Declared icon dimensions match image');
}
assert(manifest.icons.some(icon => icon.sizes === '192x192' && icon.purpose === 'any'));
assert(manifest.icons.some(icon => icon.sizes === '512x512' && icon.purpose === 'any'));
assert(manifest.icons.some(icon => icon.purpose === 'maskable'));
assert(read('offline.html').includes('content="noindex,follow"'), 'Offline fallback cannot be indexed');
const worker = read('sw.js');
assert(!worker.includes('__CACHE_VERSION__') && !worker.includes('__PRECACHE_JSON__'), 'Worker template compiled');
new vm.Script(worker);
// Run the worker's fetch handler: crawl and feed files go straight to the network (no respondWith), pages do not.
{
  const on = {};
  vm.runInNewContext(worker, { self: { addEventListener: (type, fn) => { on[type] = fn; }, location: { origin: site.origin }, registration: {} }, URL, caches: {}, fetch() {}, setTimeout, clearTimeout });
  const handled = (u, mode) => { let used = false; on.fetch({ request: { method: 'GET', url: site.origin + u, mode }, respondWith(r) { used = true; Promise.resolve(r).catch(() => {}); }, waitUntil(w) { Promise.resolve(w).catch(() => {}); } }); return used; };
  for (const u of ['/sitemap.xml', '/sitemap-calculators.xml', '/sitemap-tools.xml', '/sitemap-solat.xml', '/sitemap-pages.xml', '/robots.txt', '/llms.txt', '/featured.json'])
    for (const mode of ['navigate', 'cors', 'no-cors']) assert(!handled(u, mode), `Service worker leaves ${u} (${mode}) to the network`);
  assert(handled('/', 'navigate') && handled('/word-counter/', 'navigate'), 'Service worker still serves pages offline');
}
new vm.Script(read('assets/PWA/pwa.min.js'));
const precache = JSON.parse(worker.match(/const PRECACHE = (\[[^;]+\]);/)[1]);
const builtFile = url => url.endsWith('/') ? path.join(pub, url, 'index.html') : path.join(pub, url);
for (const resource of precache) assert(fs.statSync(builtFile(resource)).size > 0, `Missing offline asset ${resource}`);
const workerPages = JSON.parse(worker.match(/const PAGES = new Set\((\[[^;]+\])\);/)[1]);
assert.deepEqual(workerPages.sort(), ['/', ...pageDirs].sort(), 'Every page is available offline');
assert(!worker.includes('__PAGES_JSON__'), 'Worker page list compiled');
assert(!worker.includes('__LAZY_JSON__'), 'Worker lazy list compiled');
const lazy = JSON.parse(worker.match(/const LAZY = new Set\((\[[^;]*\])\);/)[1]);
for (const resource of lazy) assert(fs.statSync(path.join(pub, resource)).size > 0, `Missing lazy asset ${resource}`);
assert(fs.statSync(path.join(pub, 'assets/vendor/LICENSES.txt')).size > 0, 'Vendor licences published');
assert(precache.includes('/assets/PWA/pwa.min.js') && precache.includes('/offline.html'), 'Offline app assets');
assert(precache.every(url => url.startsWith('/') && !url.startsWith('//')), 'Same-origin precache only');
assert(!/<a\b[^>]*target="_blank"/.test(html), 'Directory links use the same tab');
// JPEG dimensions come from the first start-of-frame marker.
const jpegSize = file => {
  const b = fs.readFileSync(path.join(pub, file));
  assert.equal(b.readUInt16BE(0), 0xffd8, `${file} is a JPEG`);
  for (let i = 2; i < b.length;) {
    const marker = b.readUInt16BE(i);
    if (marker >= 0xffc0 && marker <= 0xffc3) return `${b.readUInt16BE(i + 7)}x${b.readUInt16BE(i + 5)}`;
    i += 2 + b.readUInt16BE(i + 2);
  }
  assert.fail(`${file} has no frame header`);
};
assert.equal(jpegSize(site.ogImage.url), `${site.ogImage.width}x${site.ogImage.height}`, 'Social image matches declared size');
assert(html.includes('content="summary_large_image"'), 'Large social card for a wide image');
for (const shot of manifest.screenshots) assert.equal(jpegSize(shot.src), shot.sizes, `Screenshot ${shot.src} size`);
assert(manifest.screenshots.some(s => s.form_factor === 'wide') && manifest.screenshots.some(s => s.form_factor === 'narrow'), 'Rich install screenshots');
assert.equal(read(site.indexNowKey + '.txt').trim(), site.indexNowKey, 'IndexNow key file');
assert(!html.includes('{count}') && !llms.includes('{count}'), 'FAQ count placeholders resolved');
const ads = site.adsense || {};
if (ads.client) {
  assert.equal((html.match(/<ins class="adsbygoogle"/g) || []).length, 3, 'Three ad units');
  assert(!/<script[^>]+adsbygoogle\.js/.test(html), 'AdSense library is lazy-loaded, never render-blocking');
  assert(read('ads.txt').includes(ads.client.replace('ca-', '')), 'ads.txt names the publisher');
} else {
  assert(!html.includes('adsbygoogle'), 'No ad markup without a publisher ID');
}
if (site.gtm) {
  // GTM loads on interaction or idle from an inline loader, after Consent Mode defaults; never a blocking tag.
  for (const page of [html, ...pageHtml.values()]) {
    assert(!/<script[^>]+googletagmanager\.com/.test(page), 'GTM is lazy-loaded, never render-blocking');
    assert(page.includes(`gtm.js?id=${site.gtm}`) && page.indexOf('gtag("consent","default"') < page.indexOf('gtm.js?id='), 'GTM loader after consent defaults');
    assert(page.includes(`ns.html?id=${site.gtm}`), 'GTM noscript fallback');
  }
} else {
  assert(!html.includes('googletagmanager'), 'No GTM markup without a container ID');
}
assert(html.includes('id="themeToggle"'), 'Theme toggle present');
assert(read('CNAME').trim() === new URL(site.origin).hostname, 'CNAME matches canonical host');
assert(fs.existsSync(path.join(pub, '.nojekyll')), 'Pages serves docs/ without Jekyll');
console.log(`Validated ${tools.length} tools, SEO files, scripts, PWA manifest, icons and offline assets.`);
