import fs from 'node:fs';
import path from 'node:path';

const MAX_VERIFY_DAYS = 90;
const IGNORE_DIRS = new Set(['.git', 'node_modules', '.github', 'dist-ignore']);

const errors = [];
const warnings = [];

function walk(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, results);
    } else {
      results.push(fullPath);
    }
  }
  return results;
}

function checkHtml(filePath) {
  const html = fs.readFileSync(filePath, 'utf8');

  // Skip HTML partials/fragments that do not contain a full document
  if (!/<html[\s>]/i.test(html)) return;
  // Blogger XML themes (expr:/b: markup) and build templates ({{PLACEHOLDER}}) are not served pages
  if (/^\s*<\?xml/.test(html) || /\sexpr:[a-z]+=|<b:/i.test(html)) return;
  if (/\{\{[A-Z0-9_]+\}\}/.test(html)) return;
  // noindex pages (404, offline) need no canonical or description
  const noindex = /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html);

  // 1. Title & Meta Description
  if (!/<title>[^<]+<\/title>/i.test(html)) {
    errors.push(`${filePath}: Missing or empty <title> tag`);
  }
  if (!noindex && !/<meta[^>]+name=["']description["'][^>]+content=["'][^"']+["']/i.test(html)) {
    warnings.push(`${filePath}: Missing or empty meta description`);
  }

  // 2. Canonical Tag (must exist and appear once)
  const canonicals = html.match(/<link[^>]+rel=["']canonical["'][^>]*>/gi) || [];
  if (canonicals.length === 0 && !noindex) {
    errors.push(`${filePath}: Missing <link rel="canonical">`);
  } else if (canonicals.length > 1) {
    errors.push(`${filePath}: Multiple canonical tags found (${canonicals.length})`);
  }

  // 3. JSON-LD Schema Validation
  const ldRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  let ldIndex = 0;
  while ((match = ldRegex.exec(html)) !== null) {
    ldIndex++;
    try {
      const parsed = JSON.parse(match[1].trim());
      if (!parsed['@context'] && !Array.isArray(parsed)) {
        warnings.push(`${filePath}: JSON-LD block #${ldIndex} missing "@context"`);
      }
    } catch (err) {
      errors.push(`${filePath}: Invalid JSON-LD block #${ldIndex} (${err.message})`);
    }
  }

  // 4. Duplicate Ad Loader Guardrail (AdSense / Sulvo)
  const adsenseLoads = (html.match(/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/gi) || []).length;
  if (adsenseLoads > 1) {
    errors.push(`${filePath}: Duplicate AdSense loader scripts (${adsenseLoads} found)`);
  }
  const sulvoLoads = (html.match(/sulvo\.com/gi) || []).length;
  if (sulvoLoads > 1 && adsenseLoads > 0) {
    warnings.push(`${filePath}: Both AdSense and Sulvo references detected — verify ad-stack cleanliness`);
  }
}

function checkFaresFreshness(filePath) {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    errors.push(`${filePath}: Invalid JSON (${err.message})`);
    return;
  }

  const entries = Array.isArray(data)
    ? data
    : Array.isArray(data.cities)
      ? data.cities
      : Object.entries(data).map(([key, val]) => ({ id: key, ...val }));

  const now = Date.now();
  const maxAgeMs = MAX_VERIFY_DAYS * 24 * 60 * 60 * 1000;

  for (const item of entries) {
    if (!item || typeof item !== 'object') continue;
    if (item.status === 'draft') continue; // Drafts are intentionally noindex

    const label = item.name || item.city || item.id || 'unknown-city';
    if (!item.lastVerified) {
      warnings.push(`${filePath} [${label}]: Missing "lastVerified" date`);
      continue;
    }

    const verifiedAt = Date.parse(item.lastVerified);
    if (Number.isNaN(verifiedAt)) {
      errors.push(`${filePath} [${label}]: Unparseable "lastVerified" date ("${item.lastVerified}")`);
      continue;
    }

    const ageDays = Math.floor((now - verifiedAt) / (24 * 60 * 60 * 1000));
    if (now - verifiedAt > maxAgeMs) {
      errors.push(`${filePath} [${label}]: Fare data is ${ageDays} days old (exceeds ${MAX_VERIFY_DAYS}-day limit)`);
    }
  }
}

const files = walk('.');
for (const file of files) {
  if (file.endsWith('.html')) checkHtml(file);
  if (path.basename(file) === 'fares.json') checkFaresFreshness(file);
}

if (warnings.length) {
  console.log('\nWARNINGS:');
  warnings.forEach((w) => console.log(`  - ${w}`));
}

if (errors.length) {
  console.error('\nERRORS (blocking deploy):');
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}

console.log(`SEO & freshness check passed (${files.length} files scanned, ${warnings.length} warnings).`);
