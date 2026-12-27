// Old match pages can point at pages that no longer exist. Keep the words and drop the dead link.
import fs from 'node:fs';
const have = new Set(fs.readdirSync('.'));
let fixed = 0;
for (const file of have) {
  if (!file.endsWith('.html') || file.endsWith('.src.html')) continue;
  const html = fs.readFileSync(file, 'utf8');
  const out = html.replaceAll('href="both-teams-to-score-predictions.html"', 'href="btts-predictions.html"').replace(/<a\b[^>]*?\shref="(?:\.\/|\/)?((?:prediction|team|predictions|note)-[^"#?/]+\.html)"[^>]*>([\s\S]*?)<\/a>/g, (all, target, inner) => (have.has(target) ? all : (fixed++, `<span>${inner}</span>`)));
  if (out !== html) fs.writeFileSync(file, out);
}
console.log(`Dead links removed: ${fixed}`);
