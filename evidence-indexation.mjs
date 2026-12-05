// Rule-based indexation for match pages. A page is indexable only when its own data backs it up:
// at least 4 of 5 evidence modules (standings comparison, head-to-head with 3+ meetings, dated results, scoreline model, form comparison),
// real depth (words, headings), valid schema, a self-canonical, and an indexable league page. Everything else stays noindex,follow.
import fs from 'node:fs';
import path from 'node:path';

const strip = (s) => s.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const INDEX = '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">';
export const RULES = { minWords: 1000, minHeadings: 12, minModules: 4, maxPages: 150 };

export function assessEvidence(html, file, origin, leagueHtml) {
  const head = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? '', main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? '';
  const title = (head.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '').trim(), desc = head.match(/name="description" content="([^"]*)"/i)?.[1] ?? '';
  const canon = head.match(/rel="canonical" href="([^"]*)"/i)?.[1] ?? '';
  const types = new Set([...head.matchAll(/"@type":\s*"(\w+)"/g)].map((m) => m[1]));
  const words = strip(main).split(' ').filter(Boolean).length, headings = (main.match(/<h[23][\s>]/g) || []).length;
  const modules = {
    standings: main.includes('side by side'), headToHead: main.includes('id="h2h"') && main.includes('h2h-strip'),
    results: main.includes('id="results"'), scorelines: main.includes('id="scorelines"'), formComparison: main.includes('id="form-comparison"'),
  };
  const n = Object.values(modules).filter(Boolean).length;
  const checks = {
    selfCanonical: canon === `${origin}/${file}`, title: title.length >= 25 && title.length <= 70, description: desc.length >= 70 && desc.length <= 200,
    depth: words >= RULES.minWords && headings >= RULES.minHeadings, evidence: n >= RULES.minModules,
    schema: ['WebPage', 'BreadcrumbList', 'FAQPage'].every((t) => types.has(t)), leagueIndexable: !!leagueHtml && !/name="robots"[^>]*noindex/i.test(leagueHtml),
  };
  return { file, words, headings, modules: n, score: words + 250 * n, eligible: Object.values(checks).every(Boolean), failed: Object.entries(checks).filter(([, v]) => !v).map(([k]) => k) };
}

export function evidenceEligible(root, file, html, origin) {
  const lg = html.match(/All <a href="([a-z0-9-]+-predictions\.html)"/)?.[1];
  const lp = lg && fs.existsSync(path.join(root, lg)) ? fs.readFileSync(path.join(root, lg), 'utf8') : '';
  return assessEvidence(html, file, origin, lp).eligible;
}

export function applyEvidenceIndexation(root, { origin }) {
  const found = [];
  for (const file of fs.readdirSync(root).filter((f) => /^prediction-[a-z0-9-]+-\d{4}-\d{2}-\d{2}\.html$/.test(f))) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const lg = html.match(/All <a href="([a-z0-9-]+-predictions\.html)"/)?.[1];
    const lp = lg && fs.existsSync(path.join(root, lg)) ? fs.readFileSync(path.join(root, lg), 'utf8') : '';
    found.push({ ...assessEvidence(html, file, origin, lp), html });
  }
  const chosen = found.filter((x) => x.eligible).sort((a, b) => b.score - a.score).slice(0, RULES.maxPages);
  for (const x of chosen) {
    const out = /<meta\s+name="robots"[^>]*>/i.test(x.html) ? x.html.replace(/<meta\s+name="robots"[^>]*>/i, INDEX) : x.html.replace(/<\/head>/i, `${INDEX}</head>`);
    if (out !== x.html) fs.writeFileSync(path.join(root, x.file), out);
  }
  const report = { rules: RULES, considered: found.length, indexed: chosen.map((x) => x.file), skipped: found.filter((x) => !x.eligible).reduce((m, x) => { for (const k of x.failed) m[k] = (m[k] || 0) + 1; return m; }, {}) };
  fs.mkdirSync(path.join(root, '.seo-audit-output'), { recursive: true });
  fs.writeFileSync(path.join(root, '.seo-audit-output', 'evidence-indexation.json'), JSON.stringify(report, null, 2));
  return report;
}
