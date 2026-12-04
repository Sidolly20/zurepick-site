// Controlled indexation for a small, reviewed set of completed match reports.
// The register is an allow-list. Everything else remains crawlable but noindex.
import fs from 'node:fs';
import path from 'node:path';

export const MATCH_INDEXATION_REGISTER = 'data/indexable-match-pages.json';
const ORIGIN = 'https://zurepick.com';
const decode = (s) => String(s ?? '').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&nbsp;/gi, ' ');
const strip = (s) => decode(String(s ?? '').replace(/<!--[^]*?-->/g, ' ').replace(/<(script|style|noscript)\b[^]*?<\/(?:script|style|noscript)>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')).trim();
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/\s+([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map((m) => [m[1].toLowerCase(), decode(m[2] ?? m[3] ?? m[4])]));
const words = (s) => (strip(s).match(/[a-z0-9]+(?:['’-][a-z0-9]+)*/gi) || []).length;

export function loadApprovedMatchPages(root = process.cwd()) {
  const file = path.join(root, MATCH_INDEXATION_REGISTER);
  if (!fs.existsSync(file)) return { version: 1, pages: [] };
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (data.version !== 1 || !Array.isArray(data.pages) || data.pages.length > 25) throw new Error('Invalid match indexation register: expected version 1 and at most 25 reviewed pages.');
  const seen = new Set();
  for (const p of data.pages) {
    if (!p || !/^prediction-[a-z0-9-]+-\d{4}-\d{2}-\d{2}\.html$/.test(p.file) || seen.has(p.file)) throw new Error(`Invalid or duplicate match page in indexation register: ${p?.file}`);
    if (!/^[a-z0-9-]+-predictions\.html$/.test(p.leaguePage || '')) throw new Error(`Missing valid competition landing page for ${p.file}`);
    seen.add(p.file);
  }
  return data;
}

export function assessMatchPage(html, file, { today = new Date().toISOString().slice(0, 10), leaguePageHtml = '' } = {}) {
  const reasons = [];
  const date = file.match(/-(\d{4}-\d{2}-\d{2})\.html$/)?.[1] ?? '';
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? '';
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[0] ?? '';
  const title = decode(head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').trim();
  const h1 = strip(main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '');
  const description = [...head.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0])).find((a) => a.name?.toLowerCase() === 'description')?.content ?? '';
  const canonical = [...head.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0])).find((a) => a.rel?.toLowerCase() === 'canonical')?.href ?? '';
  const headings = [...main.matchAll(/<h[2-4]\b[^>]*>([\s\S]*?)<\/h[2-4]>/gi)].map((m) => strip(m[1]));
  const visibleWords = words(main);
  const types = new Set([...head.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter((m) => /application\/ld\+json/i.test(m[1])).flatMap((m) => {
    try { const parsed = JSON.parse(m[2]); return (Array.isArray(parsed) ? parsed : [parsed]).flatMap((x) => Array.isArray(x?.['@type']) ? x['@type'] : [x?.['@type']]).filter(Boolean); } catch { return []; }
  }));
  const h1HasScore = /\b\d+\s*[–-]\s*\d+\b/.test(h1);
  const lowerHeadings = headings.map((x) => x.toLowerCase());
  const hasRecentForm = lowerHeadings.some((x) => x.includes('recent form'));
  const hasMarketAnalysis = lowerHeadings.some((x) => x.includes('market'));
  const hasResultAnalysis = lowerHeadings.some((x) => x.includes('result') || x.includes('score'));
  const robots = [...head.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0])).find((a) => a.name?.toLowerCase() === 'robots')?.content?.toLowerCase() ?? '';
  const canonicalExpected = `${ORIGIN}/${file}`;
  const checks = {
    validMatchFilename: /^prediction-[a-z0-9-]+-\d{4}-\d{2}-\d{2}\.html$/.test(file),
    completedFixtureDate: !!date && date < today,
    matchReportHeading: /match report/i.test(h1) && h1HasScore,
    substantiveVisibleContent: visibleWords >= 900,
    sectionDepth: headings.length >= 10,
    titleQuality: title.length >= 25 && title.length <= 68,
    metaDescription: description.length >= 80 && description.length <= 160,
    selfCanonical: canonical === canonicalExpected,
    recentFormEvidence: hasRecentForm,
    marketEvidence: hasMarketAnalysis,
    resultOrScoreEvidence: hasResultAnalysis,
    requiredStructuredData: ['WebPage', 'BreadcrumbList', 'FAQPage'].every((x) => types.has(x)),
    competitionLandingPageExists: !!leaguePageHtml,
    competitionLandingPageIndexable: !!leaguePageHtml && !/<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i.test(leaguePageHtml),
  };
  for (const [name, passed] of Object.entries(checks)) if (!passed) reasons.push(name);
  return { eligible: reasons.length === 0, file, date, title, h1, visibleWords, headingCount: headings.length, structuredDataTypes: [...types].sort(), currentRobots: robots, checks, reasons };
}

export function applyApprovedMatchIndexation(root = process.cwd(), { today = new Date().toISOString().slice(0, 10), origin = ORIGIN } = {}) {
  const register = loadApprovedMatchPages(root);
  const indexed = [], withheld = [];
  for (const item of register.pages) {
    const filePath = path.join(root, item.file);
    const leaguePath = path.join(root, item.leaguePage);
    if (!fs.existsSync(filePath) || !fs.existsSync(leaguePath)) { withheld.push({ file: item.file, reasons: ['page-or-competition-landing-page-missing'] }); continue; }
    let html = fs.readFileSync(filePath, 'utf8');
    const assessment = assessMatchPage(html, item.file, { today, leaguePageHtml: fs.readFileSync(leaguePath, 'utf8') });
    if (!assessment.eligible) {
      html = html.replace(/<meta\s+name=["']robots["'][^>]*>/i, '<meta name="robots" content="noindex,follow">');
      fs.writeFileSync(filePath, html);
      withheld.push({ file: item.file, reasons: assessment.reasons });
      continue;
    }
    const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? '';
    if (!/<meta\s+name=["']robots["']/i.test(head)) html = html.replace(/<\/head>/i, '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1"></head>');
    else html = html.replace(/<meta\s+name=["']robots["'][^>]*>/i, '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">');
    // Keep canonical host aligned with the build's configured origin.
    if (origin !== ORIGIN) html = html.replaceAll(ORIGIN, origin);
    if (html !== fs.readFileSync(filePath, 'utf8')) fs.writeFileSync(filePath, html);
    indexed.push({ ...assessment, league: item.league, leaguePage: item.leaguePage });
  }
  const report = { generatedAt: new Date().toISOString(), policy: 'small reviewed allow-list; all other prediction pages remain noindex,follow', approvedInRegister: register.pages.length, indexedCount: indexed.length, withheldCount: withheld.length, indexed, withheld };
  const out = path.join(root, '.seo-audit-output'); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'match-indexation-pilot.json'), JSON.stringify(report, null, 2));
  return report;
}
