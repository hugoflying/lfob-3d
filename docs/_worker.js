// LFOB 3D : relais ADS-B + METAR (Cloudflare Pages).
// Les flux ADS-B publics refusent les appels directs d'un navigateur : ce relais les lit à sa place.
// Le centre est figé sur LFOB pour que le relais ne serve à rien d'autre.
const LAT = 49.4544, LON = 2.1128, RAYON_NM = 40;
const SOURCES = [
  ['adsb.lol', `https://api.adsb.lol/v2/point/${LAT}/${LON}/${RAYON_NM}`],
  ['adsb.fi', `https://opendata.adsb.fi/api/v3/lat/${LAT}/lon/${LON}/dist/${RAYON_NM}`],
];
const METAR = 'https://aviationweather.gov/api/data/metar?ids=LFOB&format=json';
const CHAMPS = ['hex', 'flight', 'r', 't', 'category', 'alt_baro', 'alt_geom', 'gs', 'track', 'track_rate', 'roll',
  'true_heading', 'baro_rate', 'geom_rate', 'squawk', 'nav_qnh', 'lat', 'lon', 'seen_pos', 'seen'];
const memo = {};

const lire = async (url, ms, entetes = {}) => {
  const r = await fetch(url, { headers: { 'User-Agent': 'lfob-3d (usage personnel)', Accept: 'application/json', ...entetes }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
};
// Seule la page GitHub Pages de hugoflying peut appeler ce relais depuis une autre adresse
const rep = (corps, status = 200) => new Response(corps, { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': 'https://hugoflying.github.io' } });

async function garde(cle, dureeMs, produire) {
  const m = memo[cle], t = Date.now();
  if (m && t - m.t < dureeMs) return m.corps;
  const corps = JSON.stringify(await produire());
  memo[cle] = { t: Date.now(), corps };
  return corps;
}

// Avec une clé FlyItalyADSB (secret FLYITALY_KEY dans Cloudflare), c'est la source principale : 30 lectures/min au plus.
async function adsb(cle) {
  const erreurs = [], sources = cle
    ? [['FlyItalyADSB', `https://api.flyitalyadsb.com/api/aircraft/v2/lat/${LAT}/lon/${LON}/dist/${RAYON_NM}/`, { 'X-Api-Key': cle }]] : SOURCES;
  for (const [nom, url, entetes] of sources) {
    try {
      const j = await lire(url, 6000, entetes);
      const liste = j.ac || j.aircraft;
      if (!Array.isArray(liste)) throw new Error('réponse inattendue');
      const ac = liste.filter(a => a.lat != null && a.lon != null)
        .map(a => Object.fromEntries(CHAMPS.filter(c => a[c] != null).map(c => [c, a[c]])));
      return { source: nom, ac, pas: cle ? 4000 : 2000 };
    } catch (e) { erreurs.push(`${nom} : ${e.message}`); }
  }
  throw new Error(erreurs.join(' ; '));
}

// Le trafic est partagé entre tous les visiteurs, pour ne pas dépasser le quota
async function trafic(env, ctx) {
  const cle = (env.FLYITALY_KEY || '').trim(), adr = new Request('https://lfob-3d.interne/adsb');
  const deja = await caches.default.match(adr).catch(() => null);
  if (deja) return rep(await deja.text(), Number(deja.headers.get('X-Etat')));
  let corps, etat = 200, duree = cle ? 4 : 2;
  try { corps = JSON.stringify({ ...await adsb(cle), t: Date.now() }); }
  catch (e) { corps = JSON.stringify({ erreur: e.message }); etat = 502; duree = 30; }
  ctx.waitUntil(caches.default.put(adr, new Response(corps, { headers: { 'Cache-Control': `max-age=${duree}`, 'X-Etat': String(etat) } })).catch(() => {}));
  return rep(corps, etat);
}

export default {
  async fetch(req, env, ctx) {
    const { pathname } = new URL(req.url);
    try {
      if (pathname === '/api/adsb') return await trafic(env, ctx);
      if (pathname === '/api/metar') return rep(await garde('metar', 120000, async () => (await lire(METAR, 8000))[0] || null));
    } catch (e) { return rep(JSON.stringify({ erreur: e.message }), 502); }
    return env.ASSETS.fetch(req);
  },
};
