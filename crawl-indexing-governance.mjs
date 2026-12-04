// Phase III-E: crawl budget, indexing lifecycle and search-discovery governance.
// Read-only audit. It does not alter HTML, URLs, sitemap, robots.txt or publication policy.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ORIGIN='https://zurepick.com';
const decode=s=>String(s??'').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'");
const attrs=tag=>{const o={};for(const m of tag.matchAll(/\s+([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g))o[m[1].toLowerCase()]=decode(m[2]??m[3]??m[4]);return o;};
const localTarget=(value,file)=>{if(!value||/^(?:#|data:|mailto:|tel:|javascript:|blob:)/i.test(value))return null;try{const u=new URL(value,ORIGIN+'/'+file);if(u.origin!==ORIGIN)return null;const p=decodeURIComponent(u.pathname).replace(/^\//,'');return p.endsWith('/')||!p?p+'index.html':p;}catch{return null;}};
const family=f=>f==='index.html'?'homepage':/^prediction-/.test(f)?'match':/^team-/.test(f)?'team':/^(predictions-\d{4}-|weekly-review-\d{4}-|week-in-review-\d{4}-)/.test(f)?'dated-archive':/(-predictions|predictions)\.html$/.test(f)?'competition-or-market':/(calculator|converter|builder|checker|tool|pick-lab)/i.test(f)?'tool':/(guide|explained|how-to|meaning|strategy|value-betting)/i.test(f)?'education':'other';
const readPage=(root,file)=>{
 const html=fs.readFileSync(path.join(root,file),'utf8'),head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]??'';
 const tags=[...head.matchAll(/<(?:meta|link)\b[^>]*>/gi)].map(m=>attrs(m[0]));
 const meta=n=>tags.filter(t=>t.name?.toLowerCase()===n).map(t=>t.content??'');
 const canonical=tags.filter(t=>t.rel?.toLowerCase()==='canonical').map(t=>t.href);
 const robots=meta('robots').join(',').toLowerCase();
 return {file,family:family(file),noindex:/\bnoindex\b/.test(robots),nofollow:/\bnofollow\b/.test(robots),robots,canonical,title:head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim()??'',html};
};
const parseSitemap=(xml)=>{
 const urls=[];
 for(const m of xml.matchAll(/<url\b[^>]*>([\s\S]*?)<\/url>/gi)){
  const loc=m[1].match(/<loc>\s*([^<]+?)\s*<\/loc>/i)?.[1];
  const lm=m[1].match(/<lastmod>\s*([^<]+?)\s*<\/lastmod>/i)?.[1]??null;
  if(loc)urls.push({url:decode(loc),lastmod:lm});
 }
 return urls;
};
export function auditCrawlIndexing(root=process.cwd(),today=new Date().toISOString().slice(0,10)){
 const files=fs.readdirSync(root).filter(f=>f.endsWith('.html')).sort(),fileSet=new Set(files),pages=new Map(files.map(f=>[f,readPage(root,f)]));
 const sitemapPath=path.join(root,'sitemap.xml'),robotsPath=path.join(root,'robots.txt');
 const sitemapText=fs.existsSync(sitemapPath)?fs.readFileSync(sitemapPath,'utf8'):'';
 const robotsText=fs.existsSync(robotsPath)?fs.readFileSync(robotsPath,'utf8'):'';
 const sitemap=parseSitemap(sitemapText),sitemapSet=new Set(),errors=[],warnings=[],excluded=[];
 const add=(arr,code,file,detail)=>arr.push({code,file,detail});
 const robotsBlocked=rules=>{
  let ua='*',blocked=false;
  for(const raw of rules.split(/\r?\n/)){const line=raw.split('#')[0].trim();if(!line)continue;const i=line.indexOf(':');if(i<0)continue;const k=line.slice(0,i).trim().toLowerCase(),v=line.slice(i+1).trim();if(k==='user-agent')ua=v.toLowerCase();else if(k==='disallow'&&ua==='*'&&v==='/' )blocked=true;}
  return blocked;
 };
 const sitemapLocCounts=new Map();
 for(const item of sitemap){
  sitemapLocCounts.set(item.url,(sitemapLocCounts.get(item.url)||0)+1);
  if(sitemapSet.has(item.url))add(errors,'duplicate-sitemap-url','sitemap.xml',item.url);
  sitemapSet.add(item.url);
  if(!item.url.startsWith(ORIGIN+'/')&&!item.url.startsWith(ORIGIN+'/'))add(errors,'foreign-or-invalid-sitemap-origin','sitemap.xml',item.url);
  const target=localTarget(item.url,'index.html'),p=target?pages.get(target):null;
  if(!p)add(errors,'sitemap-target-missing','sitemap.xml',item.url);
  else{
   if(p.noindex)add(errors,'noindex-page-in-sitemap',target,item.url);
   if(p.canonical.length!==1||p.canonical[0]!==item.url)add(errors,'sitemap-canonical-mismatch',target,item.url);
   if(item.lastmod&&!/^\d{4}-\d{2}-\d{2}$/.test(item.lastmod))add(warnings,'nonstandard-lastmod',target,item.lastmod);
   if(item.lastmod&&item.lastmod>today)add(warnings,'future-lastmod',target,item.lastmod);
  }
 }
 if(!sitemap.length||!/<urlset\b/i.test(sitemapText)||!/<\/urlset>/i.test(sitemapText))add(errors,'invalid-or-empty-sitemap','sitemap.xml','Expected a non-empty XML urlset.');
 if(!robotsText.includes(`Sitemap: ${ORIGIN}/sitemap.xml`))add(errors,'sitemap-directive-missing','robots.txt',`Expected Sitemap: ${ORIGIN}/sitemap.xml`);
 if(robotsBlocked(robotsText))add(errors,'sitewide-robots-block','robots.txt','Disallow: / applies to all user agents.');
 const noindexFiles=[],indexableFiles=[],missingFromSitemap=[],noindexInSitemap=[];
 for(const [file,p] of pages){
  if(p.noindex){noindexFiles.push(file);if(sitemapSet.has(`${ORIGIN}/${file}`))noindexInSitemap.push(file);}
  else if(file!=='404.html'){
   indexableFiles.push(file);
   const canonical=p.canonical[0];
   if(!canonical)add(errors,'indexable-canonical-missing',file,'Indexable page has no canonical.');
   else if(localTarget(canonical,file)!==file)add(warnings,'canonical-points-elsewhere',file,canonical);
   if(!sitemapSet.has(canonical))missingFromSitemap.push({file,canonical});
  }
 }
 // Existing build intentionally excludes the dated daily page from sitemap; keep this explicit and visible.
 const intentionalSitemapExclusions=new Set(['football-predictions-today.html','index.html']);
 for(const item of missingFromSitemap){
  if(item.file==='football-predictions-today.html')excluded.push({...item,reason:'Explicitly excluded by build-pages.mjs sitemap filter; review whether homepage canonical coverage is sufficient.'});
  else add(warnings,'indexable-page-not-in-sitemap',item.file,item.canonical);
 }
 const internalLinks=[],queryLinks=[],blockedTargets=[];
 for(const file of files){
  const p=pages.get(file),markup=p.html.replace(/<!--[^]*?-->/g,'').replace(/(<(?:script|style)\b[^>]*>)[^]*?<\/(?:script|style)>/gi,'$1');
  for(const m of markup.matchAll(/<a\b[^>]*>/gi)){
   const a=attrs(m[0]),href=a.href;if(!href)continue;
   const target=localTarget(href,file);if(target===null)continue;
   if(/[?&]/.test(href))queryLinks.push({source:file,href,target});
   if(!fileSet.has(target))continue;
   internalLinks.push({source:file,target});
   if(pages.get(target)?.noindex)blockedTargets.push({source:file,target});
  }
 }
 const sitemapLastmods=sitemap.filter(x=>x.lastmod).map(x=>x.lastmod).sort();
 const lastmodCounts={};for(const x of sitemapLastmods)lastmodCounts[x]=(lastmodCounts[x]||0)+1;
 const summary={
  htmlPages:files.length,indexablePages:indexableFiles.length,noindexPages:noindexFiles.length,
  sitemapUrls:sitemap.length,sitemapIndexableCoverage:indexableFiles.length?Math.round((indexableFiles.length-missingFromSitemap.length)/indexableFiles.length*100):100,
  indexableMissingFromSitemap:missingFromSitemap.length,noindexPagesInSitemap:noindexInSitemap.length,
  localInternalLinks:internalLinks.length,internalLinksToNoindex:blockedTargets.length,
  parameterisedInternalLinks:queryLinks.length,queryParameterTargets:[...new Set(queryLinks.map(x=>x.target))].length,
  sitemapLastmodEntries:sitemapLastmods.length,uniqueLastmodDates:Object.keys(lastmodCounts).length,
  robotsSitewideBlocked:robotsBlocked(robotsText),errors:errors.length,warnings:warnings.length
 };
 return {summary,pages:[...pages.values()].map(({html,...x})=>x),sitemap,errors,warnings,missingFromSitemap,noindexFiles,noindexInSitemap,queryLinks,internalLinksToNoindex:blockedTargets,lastmodCounts,excluded};
}
export function writeCrawlIndexingAudit(root=process.cwd(),today=new Date().toISOString().slice(0,10)){
 const r=auditCrawlIndexing(root,today),out=path.join(root,'.seo-audit-output');fs.mkdirSync(out,{recursive:true});
 const csvCell=v=>{const s=String(v??'');return /[",\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;};
 fs.writeFileSync(path.join(out,'indexing-eligibility-register.csv'),[['file','family','robots','noindex','canonical','inSitemap'],...r.pages.map(p=>[p.file,p.family,p.robots,p.noindex,p.canonical[0]??'',r.sitemap.some(s=>localTarget(s.url,p.file)===p.file)])].map(row=>row.map(csvCell).join(',')).join('\n')+'\n');
 fs.writeFileSync(path.join(out,'crawl-discovery-review.json'),JSON.stringify({summary:r.summary,errors:r.errors,warnings:r.warnings,missingFromSitemap:r.missingFromSitemap,noindexInSitemap:r.noindexInSitemap,queryLinks:r.queryLinks,internalLinksToNoindex:r.internalLinksToNoindex,excluded:r.excluded,lastmodCounts:r.lastmodCounts},null,2));
 const lines=[
 '# Phase III-E — Crawl Budget, Indexing Strategy and Search Discovery Audit','',
 `- HTML pages inspected: ${r.summary.htmlPages}`,
 `- Indexable pages: ${r.summary.indexablePages}; noindex pages: ${r.summary.noindexPages}`,
 `- Sitemap URLs: ${r.summary.sitemapUrls}`,
 `- Indexable sitemap coverage (canonical URL comparison): ${r.summary.sitemapIndexableCoverage}%`,
 `- Indexable pages missing from sitemap: ${r.summary.indexableMissingFromSitemap}`,
 `- Noindex pages included in sitemap: ${r.summary.noindexPagesInSitemap}`,
 `- Local internal links: ${r.summary.localInternalLinks}`,
 `- Internal links targeting noindex pages: ${r.summary.internalLinksToNoindex}`,
 `- Parameterised internal links: ${r.summary.parameterisedInternalLinks}`,
 `- Sitemap lastmod entries: ${r.summary.sitemapLastmodEntries}; unique dates: ${r.summary.uniqueLastmodDates}`,
 `- Blocking errors: ${r.summary.errors}; review warnings: ${r.summary.warnings}`,'',
 '## Policy interpretation',
 '- Prediction match pages default to noindex. A small reviewed allow-list of completed, evidence-rich match reports may be indexable only while each page passes the strict quality gate and has an indexable competition landing page.',
 '- The previews generator explicitly applies noindex, follow to non-top team pages and dated archive pages, while keeping robots.txt crawl access open so crawlers can observe noindex.',
 '- A noindex URL must remain crawlable if its noindex directive is the intended exclusion mechanism. Do not block it in robots.txt before search engines can see the directive.',
 '- Sitemap membership is based on canonical indexable URLs, including only match reports that pass the reviewed allow-list gate. A sitemap is a discovery hint, not an indexing guarantee.',
 '- The build explicitly excludes football-predictions-today.html from sitemap output. The homepage canonical represents the primary daily-predictions entry point; this exclusion is documented for review, not changed.',
 '- Parameterised internal links, links to noindex pages and sitemap omissions are reported for review; they are not automatically removed or rewritten.',
 '- Lastmod dates are checked for syntax and future dates. This static archive cannot prove that a lastmod date reflects a substantive content change.' ,'',
 '## Crawl-budget safeguards',
 '- At this site scale, crawl budget should not be treated as the primary ranking bottleneck without Search Console crawl-statistics evidence.',
 '- Prioritise clean discovery, stable canonical URLs, useful internal links, accurate sitemap membership and removal of accidental crawl traps.',
 '- Do not add arbitrary Disallow rules for match pages or noindex pages. Doing so can prevent crawlers from seeing the page-level robots directive.',
 '- Do not create parameterised indexable URL variants unless each represents a deliberate, unique search intent and has a self-consistent canonical strategy.',
 '',
 '## Change control',
 '- Read-only audit. No HTML, generated content, URL, canonical, robots directive, sitemap entry, prediction data, or existing internal link is modified.',
 '- Findings are triage candidates. Search Console URL inspection, crawl stats and page indexing reports are needed to validate Google-side discovery and indexing outcomes.',
 ''
 ];
 fs.writeFileSync(path.join(root,'PHASE-III-E-REPORT.md'),lines.join('\n'));
 return {...r,output:out};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const r=writeCrawlIndexingAudit(process.argv[2]??process.cwd());
 console.log(JSON.stringify(r.summary,null,2));
 if(r.errors.length)process.exitCode=1;
}
