import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {audit,inspect,localTarget} from './seo-audit.mjs';
const site='https://zurepick.com';
const html=(name='index.html',robots='index,follow',body='')=>`<!doctype html><html><head><title>Example</title><meta name='description' content='Example page'><meta content='${robots}' name='robots'><link href='${site}/${name==='index.html'?'':name}' rel='canonical'><script type='application/ld+json'>{"@type":"WebPage"}</script></head><body>${body}</body></html>`;
function fixture(fn){const root=fs.mkdtempSync(path.join(os.tmpdir(),'zp-seo-'));try{fs.writeFileSync(path.join(root,'index.html'),html());fs.writeFileSync(path.join(root,'robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);fs.writeFileSync(path.join(root,'sitemap.xml'),`<urlset><url><loc>${site}/</loc></url></urlset>`);fn(root);}finally{fs.rmSync(root,{recursive:true,force:true});}}
const write=(r,f,s)=>fs.writeFileSync(path.join(r,f),s);
test('attribute order, quoting and noindex',()=>{const a=inspect(html('example.html','noindex, follow'));assert.equal(a.noindex,true);assert.deepEqual(a.canonical,[site+'/example.html']);});
test('local URL resolution',()=>{assert.equal(localTarget('/','index.html'),'index.html');assert.equal(localTarget('zp.css?v=123#x','index.html'),'zp.css');assert.equal(localTarget('https://example.com/a','index.html'),null);assert.equal(localTarget('#main','index.html'),null);});
test('valid miniature site',()=>fixture(r=>assert.deepEqual(audit(r).errors,[])));
test('broken link is blocking',()=>fixture(r=>{write(r,'index.html',html('index.html','index,follow','<a href="missing.html">Missing</a>'));assert.match(audit(r).errors.join('\n'),/missing local href/);}));
test('broken JSON-LD is blocking',()=>fixture(r=>{write(r,'index.html',html().replace('{"@type":"WebPage"}','{'));assert.match(audit(r).errors.join('\n'),/invalid JSON-LD/);}));
test('noindex sitemap page is blocking',()=>fixture(r=>{write(r,'index.html',html('index.html','noindex,follow'));assert.match(audit(r).errors.join('\n'),/noncanonical or noindex/);}));
test('duplicate sitemap URL is blocking',()=>fixture(r=>{write(r,'sitemap.xml',`<urlset><url><loc>${site}/</loc></url><url><loc>${site}/</loc></url></urlset>`);assert.match(audit(r).errors.join('\n'),/duplicate/);}));
test('crawl block is blocking',()=>fixture(r=>{write(r,'robots.txt',`User-agent: *\nDisallow: /\nSitemap: ${site}/sitemap.xml`);assert.match(audit(r).errors.join('\n'),/sitewide crawl block/);}));
test('match and source template noindex protected',()=>fixture(r=>{for(const f of ['prediction-test.html','ai-assistant.src.html'])write(r,f,html(f));assert.equal(audit(r).errors.filter(e=>e.includes('protected noindex')).length,2);}));
test('canonical target must exist',()=>fixture(r=>{write(r,'index.html',html().replace(`href='${site}/'`,`href='${site}/missing.html'`));assert.match(audit(r).errors.join('\n'),/invalid canonical/);}));
test('script text is not interpreted as HTML links',()=>fixture(r=>{write(r,'index.html',html('index.html','index,follow','<script>const x = `<a href="missing.html">`;</script>'));assert.deepEqual(audit(r).errors,[]);}));


test('allows only a quality-approved match report from the reviewed register',()=>fixture(r=>{
 const f='prediction-arsenal-vs-chelsea-2026-12-02.html', lp='premier-league-predictions.html';
 const long=Array.from({length:100},(_,i)=>`football analysis evidence context ${i}`).join(' ');
 const sections=['Match report: stored market signals and result','Reconstructed match context','What the market thinks','Recent form','Goals','Our picks and their result','Scoreline evidence','Home and away comparison','Interpreting the prices','What happened in the match','Limitations and methodology'].map(x=>`<section><h2>${x}</h2><p>${long}</p></section>`).join('');
 const types=['WebPage','BreadcrumbList','FAQPage'].map(t=>`<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':t})}</script>`).join('');
 const title='Arsenal 2–1 Chelsea: Detailed Premier League Match Report (2 Dec)';
 const match=`<html><head><title>${title}</title><meta name="description" content="A detailed review of Arsenal 2–1 Chelsea, with final score, pre-match market signals, recent form and transparent prediction assessment."><meta name="robots" content="index,follow"><link rel="canonical" href="${site}/${f}">${types}</head><body><main><h1>Arsenal 2–1 Chelsea: match report</h1>${sections}</main></body></html>`;
 write(r,f,match);write(r,lp,html(lp,'index,follow'));
 fs.mkdirSync(path.join(r,'data'),{recursive:true});write(r,'data/indexable-match-pages.json',JSON.stringify({version:1,pages:[{file:f,league:'Premier League',leaguePage:lp,date:'2026-12-02',title}]}));
 write(r,'sitemap.xml',`<urlset><url><loc>${site}/</loc></url><url><loc>${site}/${f}</loc></url><url><loc>${site}/${lp}</loc></url></urlset>`);
 assert.deepEqual(audit(r).errors,[]);
}));
