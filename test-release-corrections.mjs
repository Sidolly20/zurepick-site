import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { computeAssetVersion, resolveAssetVersion, isIndexableSelfCanonicalHtml } from './release-governance.mjs';

let count = 0;
const check = (actual, expected) => { assert.equal(actual, expected); count++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zp-release-assets-'));
try {
  fs.writeFileSync(path.join(dir, 'a.js'), 'const a=1;');
  fs.writeFileSync(path.join(dir, 'b.css'), 'body{margin:0}');
  fs.writeFileSync(path.join(dir, 'index.html'), '<link rel="stylesheet" href="zp.css?v=legacy-cache-key">');
  const one = computeAssetVersion(dir, ['a.js', 'b.css']);
  check(resolveAssetVersion(dir, ['a.js', 'b.css']), 'legacy-cache-key');
  check(resolveAssetVersion(dir, ['a.js', 'b.css']), 'legacy-cache-key');
  check(computeAssetVersion(dir, ['b.css', 'a.js']), one);
  fs.writeFileSync(path.join(dir, 'a.js'), 'const a=2;');
  check(computeAssetVersion(dir, ['a.js', 'b.css']) !== one, true);
  check(resolveAssetVersion(dir, ['a.js', 'b.css']) !== 'legacy-cache-key', true);
  check(isIndexableSelfCanonicalHtml('<meta name="robots" content="index,follow"><link rel="canonical" href="https://zurepick.com/pick-lab.html">', 'pick-lab.html'), true);
  check(isIndexableSelfCanonicalHtml('<meta name="robots" content="noindex,follow"><link rel="canonical" href="https://zurepick.com/pick-lab.html">', 'pick-lab.html'), false);
  check(isIndexableSelfCanonicalHtml('<meta name="robots" content="index,follow"><link rel="canonical" href="https://zurepick.com/other.html">', 'pick-lab.html'), false);
  check(isIndexableSelfCanonicalHtml('<meta name="robots" content="index,follow">', 'pick-lab.html'), false);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(`${count} release-correction assertions passed`);
