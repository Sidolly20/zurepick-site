// Phase III-F: indexing eligibility, page-quality and content-lifecycle governance.
// Read-only. Produces review queues and quality signals; never changes published pages.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ORIGIN='https://zurepick.com';
const TODAY_DEFAULT='2026-12-04';
const decode=s=>String(s??'').replace(/&amp;/gi,'&').replace(/&nbsp;/gi,' ').replace(/&#39;|&apos;/gi,"'").replace(/&quot;/gi,'"').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const textOf=html=>decode(html.replace(/<!--[\s\S]*?-->/g,' ').replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi,' '));
const words=s=>textOf(s).toLowerCase().match(/[a-z0-9]+(?:['’-][a-z0-9]+)*/g)||[];
const family=file=>{
 if(file==='index.html')return'homepage';
 if(/^prediction-.+-vs-.+-\d{4}-\d\d-\d\d\.html$/.test(file))return'match';
 if(/^team-.+\.html$/.test(file))return'team';
 if(/^(predictions|weekly-review|week-in-review)-\d{4}-\d\d-\d\d\.html$/.test(file))return'archive';
 if(/(?:over|under|btts|double-chance|1x2|home-win|draw|away-win|both-teams).*predictions\.html$/.test(file))return'market';
 if(/(?:-predictions|predictions)\.html$/.test(file))return'league';
 if(/(?:calculator|converter|builder|checker|tool|pick-lab)/i.test(file))return'tool';
 if(/(?:explained|how-to|guide|meaning|strategy|value-betting)/i.test(file))return'educational';
 if(/(?:review|analysis|notebook|editorial|weekly)/i.test(file))return'editorial';
 if(/(?:privacy|terms|disclaimer|contact|about|responsible-gambling|404)/i.test(file))return'utility';
 return'other';
};
const familyRules={
 homepage:{minWords:500,sections:3,required:['daily','prediction']},
 match:{minWords:450,sections:4,required:['market','form']},
 team:{minWords:300,sections:3,required:['form']},
 league:{minWords:350,sections:3,required:['table','prediction']},
 market:{minWords:250,sections:2,required:['prediction']},
 educational:{minWords:350,sections:3,required:[]},
 editorial:{minWords:300,sections:3,required:[]},
 archive:{minWords:180,sections:2,required:[]},
 tool:{minWords:100,sections:1,required:[]},
 utility:{minWords:80,sections:1,required:[]},
 other:{minWords:180,sections:2,required:[]}
};
const stop=new Set(['the','and','for','with','from','that','this','have','will','your','their','into','over','under','home','away','team','match','game','football','prediction','predictions','tips','free','today','league','result','analysis','zurepick','are','was','were','has','had','but','not','our','you','they','its','can','how','what','when','where','why','who','all','one','two','more','than','then','also','about','after','before','between','each','which','while','will','may','should','could','would']);
const fingerprint=s=>new Set(words(s).filter(w=>w.length>=3&&!stop.has(w)));
const jaccard=(a,b)=>{if(!a.size||!b.size)return 0;let n=0;for(const x of a)if(b.has(x))n++;return n/(a.size+b.size-n);};
const getMeta=(head,name)=>[...head.matchAll(/<meta\b[^>]*>/gi)].map(m=>m[0]).map(tag=>{
 const a={};for(const x of tag.matchAll(/\s+([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g))a[x[1].toLowerCase()]=x[2]??x[3]??x[4];return a;
}).filter(a=>a.name?.toLowerCase()===name).map(a=>a.content??'');
const parsePage=(file,html,today)=>{
 const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]??'';
 const main=html.match(/<main\b[\s\S]*?<\/main>/i)?.[0]??html.match(/<body\b[\s\S]*?<\/body>/i)?.[0]??html;
 const title=decode(head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]??'');
 const h1=decode(main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]??'');
 const desc=getMeta(head,'description')[0]??'';
 const robots=getMeta(head,'robots').join(',').toLowerCase();
 const canonical=head.match(/<link\b(?=[^>]*rel=["']canonical["'])[^>]*href=["']([^"']+)["']/i)?.[1]??'';
 const visible=textOf(main),tokens=words(visible), headings=[...main.matchAll(/<h[2-4]\b[^>]*>([\s\S]*?)<\/h[2-4]>/gi)].map(m=>decode(m[1]));
 const noindex=/\bnoindex\b/.test(robots);
 const date=file.match(/(?:^prediction-.+-vs-.+-|^(?:predictions|weekly-review|week-in-review)-)(\d{4}-\d\d-\d\d)\.html$/)?.[1]??null;
 const lifecycle=date?(date<today?'past-fixture-or-archive':'upcoming-or-current'):'evergreen-or-live';
 const rules=familyRules[family(file)]??familyRules.other;
 const uniqueTokens=fingerprint(visible), bodySample=visible.slice(0,900);
 const flags=[];
 if(!title)flags.push('missing-title');
 if(!h1)flags.push('missing-h1');
 if(!desc)flags.push('missing-meta-description');
 if(!canonical)flags.push('missing-canonical');
 if(tokens.length<rules.minWords)flags.push('below-family-word-review-band');
 if(headings.length<rules.sections)flags.push('limited-section-depth-review');
 if(new Set(headings.map(x=>x.toLowerCase())).size!==headings.length)flags.push('repeated-section-heading');
 if(title.length>68)flags.push('long-title-review');
 if(desc.length>180)flags.push('long-description-review');
 for(const term of rules.required)if(!visible.toLowerCase().includes(term))flags.push(`family-signal-review:${term}`);
 if(noindex&&file.startsWith('prediction-'))flags.push('match-page-currently-noindex-by-policy');
 const structured=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>/application\/ld\+json/i.test(m[1])).map(m=>{try{return JSON.parse(m[2]);}catch{return null;}}).filter(Boolean);
 const types=structured.flatMap(x=>Array.isArray(x)?x:[x]).map(x=>x['@type']).flat().filter(Boolean);
 let readiness='review';
 if(flags.filter(x=>!x.endsWith('-by-policy')).length===0)readiness='candidate-for-human-review';
 if(tokens.length<Math.max(80,Math.floor(rules.minWords*0.55)))readiness='insufficient-content-review';
 if(flags.some(x=>['missing-title','missing-h1','missing-canonical'].includes(x)))readiness='needs-correction-review';
 const indexState=noindex?'noindex-preserved':'indexable';
 return {file,family:family(file),title,h1,descriptionLength:desc.length,canonical,robots,noindex,indexState,lifecycle,wordCount:tokens.length,uniqueTermCount:uniqueTokens.size,headingCount:headings.length,headings,structuredDataTypes:[...new Set(types)],readiness,flags,opening:bodySample,fingerprint:uniqueTokens};
};
export function auditPageQuality(root=process.cwd(),today=TODAY_DEFAULT){
 const files=fs.readdirSync(root).filter(f=>f.endsWith('.html')).sort();
 const pages=files.map(file=>parsePage(file,fs.readFileSync(path.join(root,file),'utf8'),today));
 const sitemapText=fs.existsSync(path.join(root,'sitemap.xml'))?fs.readFileSync(path.join(root,'sitemap.xml'),'utf8'):'';
 const sitemapUrls=new Set([...sitemapText.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map(m=>m[1]));
 const sitemapFiles=new Set([...sitemapUrls].map(u=>decodeURIComponent(u.split('/').pop()||'index.html')));
 const duplicatePairs=[];
 const groups=new Map();
 for(const p of pages){if(!groups.has(p.family))groups.set(p.family,[]);groups.get(p.family).push(p);}
 for(const [fam,arr] of groups){
  if(!['match','team','league','market','educational','editorial'].includes(fam))continue;
  for(let i=0;i<arr.length;i++)for(let j=i+1;j<arr.length;j++){
   const score=jaccard(arr[i].fingerprint,arr[j].fingerprint);
   if(score>=0.90)duplicatePairs.push({family:fam,a:arr[i].file,b:arr[j].file,similarity:Number(score.toFixed(3)),severity:score>=0.96?'high':'review'});
  }
 }
 const rows=pages.map(p=>{
  const inSitemap=sitemapFiles.has(p.file);
  const sitemapIssue=!p.noindex&&!inSitemap&&p.file!=='404.html';
  const lifecycleAction=p.noindex?(p.family==='match'?'retain-noindex-match-policy':p.family==='archive'?'retain-noindex-archive-policy':p.family==='team'?'retain-noindex-team-policy':'review-noindex-purpose'):(sitemapIssue?'review-sitemap-eligibility':'maintain-indexable-canonical');
  return {...p,inSitemap,lifecycleAction};
 });
 const familySummary={};
 for(const p of rows){
  const x=familySummary[p.family]??={pages:0,indexable:0,noindex:0,averageWords:0,belowBand:0,reviewFlags:0,structuredDataPages:0};
  x.pages++;x[p.noindex?'noindex':'indexable']++;x.averageWords+=p.wordCount;
  if(p.flags.includes('below-family-word-review-band'))x.belowBand++;
  if(p.flags.some(f=>!f.endsWith('-by-policy')))x.reviewFlags++;
  if(p.structuredDataTypes.length)x.structuredDataPages++;
 }
 for(const x of Object.values(familySummary))x.averageWords=Math.round(x.averageWords/x.pages);
 const indexable=rows.filter(p=>!p.noindex&&p.file!=='404.html');
 const noindex=rows.filter(p=>p.noindex);
 const missingCanonical=indexable.filter(p=>!p.canonical);
 const missingSitemap=indexable.filter(p=>!p.inSitemap&&p.canonical!==`${ORIGIN}/`);
 const report={
  summary:{
   htmlPages:rows.length,indexablePages:indexable.length,noindexPages:noindex.length,
   indexableCandidateForHumanReview:rows.filter(p=>p.readiness==='candidate-for-human-review'&&!p.noindex).length,
   insufficientContentReview:rows.filter(p=>p.readiness==='insufficient-content-review').length,
   pagesWithQualityFlags:rows.filter(p=>p.flags.some(f=>!f.endsWith('-by-policy'))).length,
   preservedNoindexPolicyFlags:rows.filter(p=>p.flags.some(f=>f.endsWith('-by-policy'))).length,
   highSimilarityPairs:duplicatePairs.filter(p=>p.severity==='high').length,
   similarityReviewPairs:duplicatePairs.length,
   indexableMissingFromSitemap:missingSitemap.length,
   noindexMatchPages:noindex.filter(p=>p.family==='match').length,
   noindexDatedArchives:noindex.filter(p=>p.family==='archive').length
  },
  familySummary,duplicatePairs,
  sitemapReview:missingSitemap.map(p=>({file:p.file,canonical:p.canonical,action:'manual-purpose-and-sitemap-review'})),
  pages:rows.map(({fingerprint,opening,...p})=>p)
 };
 return report;
}
export function writePageQualityAudit(root=process.cwd(),today=TODAY_DEFAULT){
 const r=auditPageQuality(root,today),out=path.join(root,'.seo-audit-output');fs.mkdirSync(out,{recursive:true});
 const esc=v=>{const s=String(v??'');return /[",\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;};
 const csv=[['file','family','indexState','lifecycle','readiness','wordCount','headingCount','uniqueTermCount','title','h1','canonical','inSitemap','lifecycleAction','flags'],...r.pages.map(p=>[p.file,p.family,p.indexState,p.lifecycle,p.readiness,p.wordCount,p.headingCount,p.uniqueTermCount,p.title,p.h1,p.canonical,p.inSitemap,p.lifecycleAction,p.flags.join(';')])];
 fs.writeFileSync(path.join(out,'page-quality-lifecycle-register.csv'),csv.map(row=>row.map(esc).join(',')).join('\n')+'\n');
 fs.writeFileSync(path.join(out,'page-quality-review.json'),JSON.stringify(r,null,2));
 const lines=[
 '# Phase III-F — Indexing Eligibility, Content Lifecycle and Page Quality Governance','',
 `- HTML pages inspected: ${r.summary.htmlPages}`,
 `- Indexable pages: ${r.summary.indexablePages}; noindex pages: ${r.summary.noindexPages}`,
 `- Pages with substantive quality review flags (excluding preserved noindex policy): ${r.summary.pagesWithQualityFlags}`,
 `- Match pages flagged only because of preserved noindex policy: ${r.summary.preservedNoindexPolicyFlags}`,
 `- Indexable pages that pass static checks and are candidates for human review: ${r.summary.indexableCandidateForHumanReview}`,
 `- Pages requiring insufficient-content review: ${r.summary.insufficientContentReview}`,
 `- High-similarity page pairs: ${r.summary.highSimilarityPairs}`,
 `- Total similarity review pairs: ${r.summary.similarityReviewPairs}`,
 `- Indexable pages missing from sitemap (excluding homepage canonical alias): ${r.summary.indexableMissingFromSitemap}`,
 '',
 '## Governance rules',
 '- Static word-count bands are triage signals, not Google ranking thresholds or guarantees. A shorter tool or utility page may fully satisfy its purpose; a long page can still be unhelpful.',
 '- A candidate-for-human-review is not an automatic indexation instruction. Editorial review must verify accuracy, originality, usefulness, evidence provenance, freshness and search intent.',
 '- Match pages default to noindex; only a small, reviewed set of completed reports can be indexed after strict evidence, content, metadata, structured-data and competition-hub checks. Dated archives and non-top team pages remain noindex.',
 '- Past fixtures and archives are not deleted. Past match pages remain noindex unless individually approved through the controlled match-report register; dated archives remain noindex.',
 '- Similarity scores use a lightweight token Jaccard comparison within selected page families. They are review signals, not proof of duplication or a search-engine penalty.',
 '- No automated system can reliably certify that writing is human-authored. Human editorial review is required for voice, originality, factual integrity and reader value.',
 '- Evidence-rich match pages should distinguish bookmaker-implied probabilities, stored model estimates, historical results and independently verified match facts. Do not present one as another.',
 '- Missing evidence must be disclosed, not filled with invented injuries, lineups, xG, tactical events, scorers or publication timestamps.',
 '',
 '## Lifecycle model',
 '1. Draft/build: generate from current, validated source data.',
 '2. Quality review: check page-family purpose, distinct content, metadata, evidence, links and freshness.',
 '3. Eligibility review: preserve noindex where policy requires it; consider indexing only after manual approval.',
 '4. Live maintenance: update only when meaningful source data changes; ensure lastmod reflects the actual change.',
 '5. Post-event: retain the historical page under its existing policy; do not automatically index completed fixtures.',
 '6. Retirement: only consider removal/redirect when a separate URL and content review proves the page is obsolete or redundant. This phase performs no deletion or redirects.',
 '',
 '## Change control',
 '- Read-only audit; no HTML, page copy, title, metadata, URL, canonical, robots directive, sitemap, data file or internal link is modified.',
 '- CSV and JSON outputs are review queues. All indexing, rewriting, redirecting and deletion decisions require explicit review.',
 ''
 ];
 fs.writeFileSync(path.join(root,'PHASE-III-F-REPORT.md'),lines.join('\n'));
 return {...r,output:out};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const r=writePageQualityAudit(process.argv[2]??process.cwd());
 console.log(JSON.stringify({summary:r.summary,familySummary:r.familySummary,output:r.output},null,2));
}
