// Local static SEO gate. No requests, mutations, or ranking claims.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadApprovedMatchPages, assessMatchPage } from './match-indexation-governance.mjs';
import { evidenceEligible } from './evidence-indexation.mjs';
const origin = 'https://zurepick.com';
const decode = s => s.replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'");
export function attrs(tag) { const out = {}; for(const m of tag.matchAll(/\s+([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) out[m[1].toLowerCase()]=decode(m[2]??m[3]??m[4]); return out; }
export function localTarget(value, file) { if (!value || /^(?:#|data:|mailto:|tel:|javascript:|blob:)/i.test(value)) return null; try { const u=new URL(value,origin+'/'+file); if(u.origin!==origin) return null; const p=decodeURIComponent(u.pathname).replace(/^\//,''); return p.endsWith('/')||!p ? p+'index.html' : p; } catch {return null;} }
export function inspect(html) { const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]??''; const tags=[...head.matchAll(/<(?:meta|link)\b[^>]*>/gi)].map(m=>attrs(m[0])); const metas=n=>tags.filter(t=>t.name?.toLowerCase()===n).map(t=>t.content??''); return {title:head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim()??'',description:metas('description'),noindex:metas('robots').some(s=>/\bnoindex\b/i.test(s)),canonical:tags.filter(t=>t.rel?.toLowerCase()==='canonical').map(t=>t.href),jsonld:[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>attrs(' '+m[1]).type==='application/ld+json').map(m=>m[2])}; }
export function audit(root=process.cwd()) {
 const files=fs.readdirSync(root).filter(f=>f.endsWith('.html')).sort(), pages=new Map(), errors=[], warnings=[]; let refs=0, jsonld=0;
 const approvedRegister=loadApprovedMatchPages(root), approvedMatches=new Map(approvedRegister.pages.map(x=>[x.file,x]));
 const todayWAT=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos'}).format(new Date());
 const error=(f,m)=>errors.push(`${f}: ${m}`); const exists=f=>{if(!f)return false; const p=path.resolve(root,f); return p.startsWith(path.resolve(root)+path.sep)&&fs.existsSync(p)&&fs.statSync(p).isFile();};
 for(const f of files){ const html=fs.readFileSync(path.join(root,f),'utf8'), p=inspect(html); pages.set(f,p);
  if(!p.title) error(f,'missing title');
  if(!p.noindex&&f!=='404.html'&&(!p.description.length||!p.description[0])) error(f,'missing description');
  if(f!=='404.html'&&p.canonical.length!==1) error(f,'expected one canonical');
  for(const c of p.canonical){const target=localTarget(c,f);if(!c?.startsWith(origin+'/')||!exists(target))error(f,`invalid canonical ${c}`);}
  if(f==='ai-assistant.src.html'&&!p.noindex)error(f,'protected noindex policy violated');
  if(/^prediction-/.test(f)&&!p.noindex){
   const approved=approvedMatches.get(f);
   if(!approved){const ev=(()=>{try{return new Set(JSON.parse(fs.readFileSync(path.join(root,'.seo-audit-output','evidence-indexation.json'),'utf8')).indexed)}catch{return new Set()}})();
    if(!ev.has(f))error(f,'protected noindex policy violated: match page is neither on the reviewed allow-list nor in the evidence-based index list');
    else if(!evidenceEligible(root,f,html,origin))error(f,'evidence-indexed match page no longer meets the evidence rules');}
   else {const leaguePath=path.join(root,approved.leaguePage);const leagueHtml=fs.existsSync(leaguePath)?fs.readFileSync(leaguePath,'utf8'):'';const quality=assessMatchPage(html,f,{today:todayWAT,leaguePageHtml:leagueHtml});if(!quality.eligible)error(f,`approved match page failed quality gate: ${quality.reasons.join(', ')}`);}
  }
  for(const ld of p.jsonld){jsonld++;try{JSON.parse(ld);}catch{error(f,'invalid JSON-LD');}}
  // Skip script/style bodies and comments; check actual HTML resource references.
  const markup=html.replace(/<!--[^]*?-->/g,'').replace(/(<(?:script|style)\b[^>]*>)[^]*?<\/(?:script|style)>/gi,'$1');
  for(const m of markup.matchAll(/<(?:a|link|script|img|source|iframe|video|audio)\b[^>]*>/gi)){const a=attrs(m[0]);for(const k of ['href','src','poster']){if(!a[k])continue; const t=localTarget(a[k],f);if(t===null)continue;refs++;if(!exists(t))error(f,`missing local ${k}: ${a[k]}`);}}
 }
 const xml=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8'), urls=[...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map(m=>decode(m[1]));
 if(!urls.length||!/<urlset\b/.test(xml)||!/<\/urlset>/.test(xml))error('sitemap.xml','missing URL set');
 const seen=new Set();for(const u of urls){if(seen.has(u))error('sitemap.xml',`duplicate ${u}`);seen.add(u);const f=localTarget(u,'index.html'),p=pages.get(f);if(!u.startsWith(origin+'/')||!p)error('sitemap.xml',`invalid page ${u}`);else if(p.noindex||p.canonical[0]!==u)error('sitemap.xml',`noncanonical or noindex ${u}`);}
 const robots=fs.readFileSync(path.join(root,'robots.txt'),'utf8');if(!robots.includes(`Sitemap: ${origin}/sitemap.xml`))error('robots.txt','missing sitemap declaration');if(/^\s*Disallow:\s*\/\s*$/mi.test(robots))error('robots.txt','sitewide crawl block');
 const indexable=[...pages].filter(([f,p])=>!p.noindex&&f!=='404.html');for(const [f,p] of indexable){if(!seen.has(p.canonical[0]))warnings.push(`${f}: canonical absent from sitemap`);}
 return {html:files.length,matchPages:files.filter(f=>/^prediction-/.test(f)).length,teamPages:files.filter(f=>/^team-/.test(f)).length,indexable:indexable.length,noindex:[...pages.values()].filter(p=>p.noindex).length,sitemap:urls.length,jsonld,refs,errors:[...new Set(errors)],warnings};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const result=audit(process.argv[2]); console.log(JSON.stringify(result,null,2)); if(result.errors.length)process.exitCode=1;}
