// node baseline.mjs save   (before)  |  node baseline.mjs check  (after)
import fs from 'fs';
const files=[...fs.readdirSync('.'),...(fs.existsSync('c')?fs.readdirSync('c').map(f=>'c/'+f):[])].filter(f=>f.endsWith('.html'));
const get=(s,r)=>(s.match(r)||[])[1]||'';
const now={};for(const f of files){const s=fs.readFileSync(f,'utf8');now[f]={title:get(s,/<title>([^<]*)/),canonical:get(s,/rel="canonical" href="([^"]*)/),robots:get(s,/name="robots" content="([^"]*)/),links:[...new Set([...s.matchAll(/<a [^>]*href="([^"#?]+\.html)/g)].map(m=>m[1]))].sort()}}
if(process.argv[2]==='save'){fs.writeFileSync('baseline.json',JSON.stringify(now));console.log('saved',files.length)}
else{const old=JSON.parse(fs.readFileSync('baseline.json'));const n={missing:0,title:0,canonical:0,robots:0,lostLinks:0};
for(const[f,o]of Object.entries(old)){const x=now[f];if(!x){n.missing++;continue}for(const k of['title','canonical','robots'])if(o[k]!==x[k])n[k]++;if(o.links.some(l=>!x.links.includes(l)))n.lostLinks++}
console.log('now',files.length,JSON.stringify(n))}
