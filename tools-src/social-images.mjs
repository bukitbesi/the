// Renders one 1200x630 Open Graph card and one 1000x1500 Pinterest pin for every tool page.
// Only images whose text or icon changed are redrawn (assets/social/manifest.json holds the hashes).
// Run before build.mjs after a title, feature list or icon changes:
//   node tools-src/social-images.mjs [--force] [--only slug,slug]
// PLAYWRIGHT_MODULE may point to a playwright install, CHROMIUM_PATH to a browser executable.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { OG, PIN, buildBlogPins, buildPins, imageHash, loadCatalog, loadPages, manifestFile, ogHtml, pinHtml } from './social.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(dir, '..');
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const site = JSON.parse(fs.readFileSync(path.join(dir, 'site.json'), 'utf8'));
const logo = 'data:image/webp;base64,' + fs.readFileSync(path.join(root, site.logo.local512)).toString('base64');

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.includes('--only') ? new Set(args[args.indexOf('--only') + 1].split(',')) : null;
const pages = loadPages();
const catalog = loadCatalog();
const pins = [...buildPins(pages, catalog), ...buildBlogPins(pages, catalog)];
const manifestPath = path.join(root, manifestFile);
const old = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
const next = Object.fromEntries(pins.map(p => [p.key, imageHash(p)]));
const stale = pins.filter(p => only ? only.has(p.key) : force || old[p.key] !== next[p.key]);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const tab = await browser.newPage({ viewport: { width: PIN.width, height: PIN.height } });
  const shoot = async (html, size, url) => {
    const file = path.join(root, url);
    await tab.setViewportSize(size);
    await tab.setContent(html, { waitUntil: 'load' });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await tab.screenshot({ path: file, type: 'jpeg', quality: 84 });
  };
  for (const pin of stale) {
    if (pin.og) await shoot(ogHtml(pin, logo), OG, pin.og);
    await shoot(pinHtml(pin, logo), PIN, pin.pin);
  }
} finally {
  await browser.close();
}
if (!only) {
  // Images for removed pages go too, so assets/social always matches the site.
  const wanted = new Set(pins.flatMap(p => [p.og, p.pin]).filter(Boolean).map(f => path.normalize(path.join(root, f))));
  for (const sub of ['og', 'pin']) {
    const folder = path.join(root, 'assets/social', sub);
    for (const f of fs.readdirSync(folder)) if (!wanted.has(path.normalize(path.join(folder, f)))) fs.rmSync(path.join(folder, f));
  }
  fs.writeFileSync(manifestPath, JSON.stringify(next, null, 1) + '\n');
}
console.log(`Rendered ${stale.length} of ${pins.length} social image sets.`);
