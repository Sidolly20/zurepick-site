// Run right after build-pages.mjs. Older dated pages (e.g. prediction-...-2026-12-05.html) are no longer rewritten by the builder,
// so they would keep the old header and footer. This copies the current header, theme script and footer from a freshly built page into them.
// It never touches titles, canonicals, robots, body content or filenames.
import fs from 'node:fs';
const ref = fs.readFileSync('about.html', 'utf8');
const cut = (s, a, b) => { const i = s.indexOf(a); if (i < 0) return ''; const j = s.indexOf(b, i); return j < 0 ? '' : s.slice(i, j + b.length); };
const themeJs = cut(ref, '<script>(function(){var t;try{t=localStorage.zpTheme', '</script>');
const header = cut(ref, '<header class="nh">', '</header>').replace(/ aria-current="page"/g, '');
const footer = cut(ref, '<footer class="site f2">', '</footer>');
const footJs = cut(ref.slice(ref.indexOf('<footer class="site f2">')), '<script>(function(){if(matchMedia', '</script>');
if (!themeJs || !header || !footer) { console.log('reskin-legacy: reference blocks not found, nothing changed'); process.exit(0); }
let built; try { built = new Set(JSON.parse(fs.readFileSync('.built-files.json', 'utf8'))); } catch { console.log('reskin-legacy: .built-files.json missing (the build did not finish), nothing changed'); process.exit(0); }
let n = 0;
for (const f of fs.readdirSync('.').filter((f) => f.endsWith('.html'))) {
  let s = fs.readFileSync(f, 'utf8');
  if (built.has(f) || /\.src\.html$/.test(f) || !s.includes('zp.css') || !/<footer( class="site( f2)?")?>/.test(s) || !/<header( class="(v2|nh)")?>/.test(s)) continue; // pages the builder wrote this run are already current
  const h0 = s.search(/<header( class="(v2|nh)")?>/), h1 = s.indexOf('</header>', h0) + 9, f0 = s.search(/<footer( class="site( f2)?")?>/), f1 = s.indexOf('</footer>', f0) + 9;
  if (h0 < 0 || h1 < 9 || f0 < 0 || f1 < 9 || h1 > f0) continue;
  // keep every link the old header/footer carried: anything the new blocks do not already link to goes into a "More pages" fold
  const A = (t) => [...t.matchAll(/<a [^>]*href="([^"#?]+\.html)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], m[2].replace(/<[^>]+>/g, '').trim()]);
  const have = new Set(A(header + footer).map((x) => x[0]));
  const extra = [...new Map(A(s.slice(h0, h1) + s.slice(f0, f1)).filter(([h, t]) => h !== 'index.html' && t && !have.has(h)))];
  const foot = extra.length ? footer.replace('<div class="fbot">', '<div class="fxs"><details class="fx"><summary><b>More pages</b></summary><div>' + extra.map(([h, t]) => '<a href="' + h + '">' + t + '</a>').join('') + '</div></details></div><div class="fbot">') : footer;
  const pre = s.slice(0, h0).replace(/<script>\(function\(\)\{var t;try\{t=localStorage\.zpTheme[\s\S]*?<\/script>/, '');
  s = pre + themeJs + header + s.slice(h1, f0) + foot + footJs + s.slice(f1).replace(footJs, '');
  s = s.replace(/<link rel="stylesheet" href="zp\.css[^"]*">/, '<link rel="stylesheet" href="np.css?v=' + (process.env.BUILD || Date.now()) + '">');
  fs.writeFileSync(f, s); n++;
}
console.log('reskin-legacy: updated', n, 'older pages');
