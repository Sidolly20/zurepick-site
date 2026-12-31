// Corner estimates from the free football-data.co.uk CSV files (no key). Cached in data/corners.json for 24 hours.
import fs from 'node:fs';
const FILE = 'data/corners.json';
const LEAGUES = { 'England|Premier League': 'E0', 'England|Championship': 'E1', 'Spain|La Liga': 'SP1', 'Italy|Serie A': 'I1', 'Germany|Bundesliga': 'D1', 'France|Ligue 1': 'F1' };
// CSV short name -> our fixture name
const NAMES = Object.fromEntries(`Man United=Manchester United;Man City=Manchester City;Nott'm Forest=Nottingham Forest;Wolves=Wolverhampton;Tottenham=Tottenham Hotspur;Leeds=Leeds United;Newcastle=Newcastle United;Brighton=Brighton & Hove Albion;Liverpool=Liverpool FC;Ipswich=Ipswich Town;Coventry=Coventry City;Hull=Hull City;West Brom=West Bromwich Albion;QPR=Queens Park Rangers;Preston=Preston North End;Charlton=Charlton Athletic;Derby=Derby County;Blackburn=Blackburn Rovers;Birmingham=Birmingham City;Cardiff=Cardiff City;Norwich=Norwich City;West Ham=West Ham United;Swansea=Swansea City;Stoke=Stoke City;Lincoln=Lincoln City;Bolton=Bolton Wanderers;Santander=Real Racing Club;La Coruna=Deportivo de A Coruña;Sociedad=Real Sociedad;Ath Madrid=Atlético Madrid;Ath Bilbao=Athletic Club;Betis=Real Betis;Celta=Celta Vigo;Alaves=Deportivo Alavés;Vallecano=Rayo Vallecano;Espanol=Espanyol;Malaga=Málaga CF;Barcelona=FC Barcelona;Levante=Levante UD;Roma=AS Roma;Napoli=SSC Napoli;Milan=AC Milan;Lyon=Olympique Lyonnais;Marseille=Olympique de Marseille;Paris SG=Paris Saint-Germain;Rennes=Stade Rennais;Brest=Stade Brestois;Lens=RC Lens;Nice=OGC Nice;Lille=LOSC Lille;Monaco=AS Monaco;Auxerre=AJ Auxerre;Strasbourg=RC Strasbourg;Union Berlin=1. FC Union Berlin;Ein Frankfurt=Eintracht Frankfurt;Hamburg=Hamburger SV;Paderborn=SC Paderborn 07;Dortmund=Borussia Dortmund;Mainz=1. FSV Mainz 05;Stuttgart=VfB Stuttgart;FC Koln=1. FC Köln;Freiburg=SC Freiburg;Hoffenheim=TSG Hoffenheim;Bayern Munich=FC Bayern München;Elversberg=SV 07 Elversberg;M'gladbach=Borussia M'gladbach;Leverkusen=Bayer 04 Leverkusen;Schalke 04=FC Schalke 04;Augsburg=FC Augsburg;Werder Bremen=SV Werder Bremen`.split(';').map((p) => p.split('=')));

async function load() {
  let c = { at: 0, files: {} };
  try { c = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
  if (Date.now() - c.at < 864e5) return c.files;
  let got = 0;
  for (const code of Object.values(LEAGUES)) {
    try {
      const r = await fetch(`https://www.football-data.co.uk/mmz4281/2627/${code}.csv`, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(r.status);
      const [head, ...lines] = (await r.text()).replace(/^\uFEFF/, '').trim().split(/\r?\n/).map((l) => l.split(','));
      const i = ['HomeTeam', 'AwayTeam', 'HC', 'AC'].map((k) => head.indexOf(k));
      if (i.includes(-1)) throw new Error('columns missing');
      c.files[code] = lines.filter((l) => l[i[0]] && l[i[2]] && l[i[3]]).map((l) => [l[i[0]], l[i[1]], +l[i[2]], +l[i[3]]]);
      got++;
    } catch (e) { console.log(`Corners ${code}: ${e.message}`); }
  }
  console.log(`Corners: ${got} of 6 files downloaded`);
  if (got) { c.at = Date.now(); fs.writeFileSync(FILE, JSON.stringify(c)); }
  return c.files;
}

const over = (mean, line) => { let p = Math.exp(-mean), sum = p; for (let k = 1; k < line; k++) { p *= mean / k; sum += p; } return 1 - sum; };

export async function cornerModel(teamKey) {
  const files = await load();
  return (m) => {
    const rows = files[LEAGUES[`${m.cn}|${m.lg}`]];
    if (!rows) return null;
    // last 10: the home side's home games, the away side's away games (at least 5 each)
    const last = (team, side) => rows.filter((r) => teamKey(NAMES[r[side]] || r[side]) === teamKey(team)).slice(-10);
    const h = last(m.h, 0), a = last(m.a, 1);
    if (h.length < 5 || a.length < 5) return null;
    const avg = (g, i) => g.reduce((s, r) => s + r[i], 0) / g.length;
    // Stay close to the league average: tested on this season's results, team form alone overstated badly
    const league = avg(rows, 2) + avg(rows, 3);
    const form = (avg(h, 2) + avg(h, 3) + avg(a, 2) + avg(a, 3)) / 2;
    const total = league + 0.3 * (form - league);
    return { total, o85: over(total, 9), o95: over(total, 10) };
  };
}
