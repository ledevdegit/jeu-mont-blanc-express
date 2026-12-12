import * as THREE from "three";

/* ============================================================
   Mont-Blanc Express - le jeu
   Donnees : (c) contributeurs OpenStreetMap (ODbL) via Overpass API
   Relief  : Mapzen Terrain Tiles (AWS), secours Open-Meteo / OpenTopoData (Copernicus, SRTM)
   Fonds   : IGN Geoplateforme (FR) & Swisstopo (CH), references carto
   ============================================================ */

const OVERPASS_ENDPOINTS = [
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.osm.ch/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const REL_FR = 6690550;
const REL_CH = 6690551;
const TILE_Z = 11;
const ELEV_URL = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const ELEV_EXAG = 2.2;
const ELEV_API = { grid: null, mode: "tiles" };
const SAT_URL = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
const SAT = { tex: null, lat0: 0, lat1: 0, lon0: 0, lon1: 0 };

const MARGIN_LAT = 0.1, MARGIN_LON_W = 0.11, MARGIN_LON_E = 0.14;
function fbm2(x, y, seed) {
  let a = 0, amp = 1, f = 1, tot = 0;
  for (let o = 0; o < 4; o++) {
    const s = Math.sin(x * f * 127.1 + y * f * 311.7 + (seed + o) * 74.7) * 43758.5453;
    a += ((s - Math.floor(s)) * 2 - 1) * amp;
    tot += amp; amp *= 0.5; f *= 2.13;
  }
  return a / tot;
}
function trackDistApprox(lat, lon) {
  let best = 1e9;
  const step = Math.max(1, Math.floor(S.track.length / 240));
  for (let i = 0; i < S.track.length; i += step) {
    const d = Math.hypot((S.track[i].lat - lat) * 111320, (S.track[i].lon - lon) * 111320 * COS0);
    if (d < best) best = d;
  }
  return best;
}
function terrainDetail(lat, lon, h) {
  if (h < 950) return 0;
  const d = trackDistApprox(lat, lon);
  const mask = Math.max(0, Math.min(1, (d - 180) / 500));
  return mask * Math.min(1, (h - 950) / 900) * 30 * fbm2(lon * 55, lat * 55, 3);
}

const FALLBACK_STOPS = [
  ["Saint-Gervais-les-Bains - Le Fayet", 45.9066338, 6.7012241, 2, 1],
  ["Chedde", 45.9264009, 6.7201200, 0, 0],
  ["Servoz", 45.9244297, 6.7636882, 1, 1],
  ["Vaudagne", 45.9088517, 6.7726673, 0, 0],
  ["Viaduc Sainte-Marie", 45.8971231, 6.7850442, 0, 0],
  ["Les Houches", 45.8938944, 6.7973821, 1, 1],
  ["Taconnaz", 45.8992116, 6.8258742, 0, 0],
  ["Les Bossons", 45.9071929, 6.8396668, 0, 0],
  ["Les Pelerins", 45.9126113, 6.8474388, 0, 0],
  ["Les Moussoux", 45.9166373, 6.8589907, 0, 0],
  ["Chamonix - Aiguille du Midi", 45.9199256, 6.8667247, 2, 0],
  ["Chamonix Mont-Blanc", 45.9226900, 6.8739274, 2, 1],
  ["Les Praz-de-Chamonix", 45.9394603, 6.8887396, 1, 0],
  ["Les Tines", 45.9510000, 6.8991640, 1, 0],
  ["La Joux", 45.9657075, 6.9101790, 0, 0],
  ["Argentiere", 45.9821031, 6.9274392, 2, 1],
  ["Montroc-le-Planet", 45.9968377, 6.9340310, 1, 0],
  ["Le Buet", 46.0188050, 6.9204119, 1, 0],
  ["Vallorcine", 46.0326397, 6.9329967, 2, 1],
  ["Le Chatelard-Frontiere", 46.0532873, 6.9502321, 2, 1],
  ["Le Chatelard Village", 46.0602858, 6.9578741, 1, 0],
  ["Finhaut", 46.0824780, 6.9761851, 2, 1],
  ["La Medettaz", 46.1087371, 7.0077706, 0, 0],
  ["Le Tretien", 46.1022985, 6.9978056, 1, 0],
  ["Les Marecottes", 46.0878000, 7.0052000, 1, 1],
  ["Salvan", 46.1018000, 7.0318000, 1, 1],
  ["Les Fumeaux", 46.0960000, 7.0400000, 0, 0],
  ["Vernayaz MC", 46.1000000, 7.0530000, 1, 0],
  ["Martigny-Croix", 46.0866903, 7.0584865, 0, 0],
  ["Martigny-Bourg", 46.0933308, 7.0701216, 0, 0],
  ["Martigny", 46.1057990, 7.0791346, 2, 0],
];

const FALLBACK_TRACK = [
  [45.9066, 6.7012], [45.9130, 6.7090], [45.9264, 6.7201], [45.9290, 6.7300], [45.9270, 6.7450],
  [45.9255, 6.7550], [45.9244, 6.7637], [45.9180, 6.7680], [45.9110, 6.7705], [45.9089, 6.7727],
  [45.9020, 6.7780], [45.8985, 6.7820], [45.8971, 6.7850], [45.8939, 6.7974], [45.8955, 6.8090],
  [45.8980, 6.8180], [45.8992, 6.8259], [45.9030, 6.8330], [45.9072, 6.8397], [45.9100, 6.8440],
  [45.9126, 6.8474], [45.9145, 6.8530], [45.9166, 6.8590], [45.9185, 6.8630], [45.9199, 6.8667],
  [45.9227, 6.8739], [45.9280, 6.8790], [45.9340, 6.8840], [45.9395, 6.8887], [45.9450, 6.8940],
  [45.9510, 6.8992], [45.9580, 6.9050], [45.9657, 6.9102], [45.9730, 6.9170], [45.9780, 6.9220],
  [45.9821, 6.9274], [45.9890, 6.9320], [45.9968, 6.9340], [46.0040, 6.9300], [46.0120, 6.9250],
  [46.0188, 6.9204], [46.0260, 6.9260], [46.0326, 6.9330], [46.0420, 6.9400], [46.0533, 6.9502],
  [46.0603, 6.9579], [46.0680, 6.9640], [46.0825, 6.9762], [46.0930, 6.9880], [46.1023, 6.9978],
  [46.1087, 7.0078], [46.1050, 7.0180], [46.1010, 7.0295], [46.0985, 7.0360], [46.0960, 7.0400],
  [46.0990, 7.0460], [46.1000, 7.0530], [46.0867, 7.0585], [46.0900, 7.0640], [46.0933, 7.0701],
  [46.1058, 7.0791],
];

const RAMES = {
  z600: { nom: "Z 600", annee: "1961 - PLM", vmax: 70, acc: 0.55, desc: "Rouge & crème - l'authentique", body: 0xc41e2f, band: 0xf3e9d2, roof: 0x8d8d8d, nose: 0xc41e2f, front: 0xf3e9d2 },
  z800: { nom: "Z 800", annee: "1997 - ADTranz-Vevey", vmax: 70, acc: 0.75, desc: "Blanc & rouge - le cheval de bataille", body: 0xe9e9e6, band: 0xc1121f, roof: 0x8a8f94, nose: 0xc1121f, front: 0x22262b },
  z850: { nom: "Z 850", annee: "2023 - Stadler", vmax: 70, acc: 0.95, desc: "Panoramique Mont-Blanc Express", body: 0xf2f2ef, band: 0x23272d, roof: 0x6e747b, nose: 0x23272d, front: 0xc1121f },
};

const LAT0 = 46.0, LON0 = 6.92, R_EARTH = 6378137;
const COS0 = Math.cos((LAT0 * Math.PI) / 180);
function llToXZ(lat, lon) {
  return {
    x: ((lon - LON0) * Math.PI * R_EARTH * COS0) / 180,
    z: (-(lat - LAT0) * Math.PI * R_EARTH) / 180,
  };
}
function tileX(lon, z) { return Math.floor(((lon + 180) / 360) * 2 ** z); }
function tileY(lat, z) {
  const s = Math.sin((lat * Math.PI) / 180);
  return Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z);
}

const tileCache = new Map();
const tilePending = new Map();
function loadTile(z, x, y) {
  const key = `${z}/${x}/${y}`;
  if (tileCache.has(key) || tilePending.has(key)) return tilePending.get(key) || Promise.resolve();
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      try {
        const cv = document.createElement("canvas");
        cv.width = 256; cv.height = 256;
        const ctx = cv.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const d = ctx.getImageData(0, 0, 256, 256).data;
        const h = new Float32Array(256 * 256);
        for (let i = 0; i < 256 * 256; i++) {
          h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
        }
        tileCache.set(key, h);
      } catch (e) { tileCache.set(key, null); }
      resolve();
    };
    img.onload = done;
    img.onerror = () => { settled = true; tileCache.set(key, null); resolve(); };
    img.src = ELEV_URL(z, x, y);
    setTimeout(done, 8000);
  });
  tilePending.set(key, p);
  return p;
}
function tileHeight(lat, lon) {
  const fx = ((lon + 180) / 360) * 2 ** TILE_Z;
  const s = Math.sin((lat * Math.PI) / 180);
  const fy = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** TILE_Z;
  const x = tileX(lon, TILE_Z), y = tileY(lat, TILE_Z);
  const h = tileCache.get(`${TILE_Z}/${x}/${y}`);
  if (!h) return null;
  const px = fx - x, py = fy - y;
  const x0 = Math.min(254, Math.max(0, Math.floor(px))), y0 = Math.min(254, Math.max(0, Math.floor(py)));
  const dx = px - x0, dy = py - y0;
  const h00 = h[y0 * 256 + x0], h10 = h[y0 * 256 + x0 + 1], h01 = h[(y0 + 1) * 256 + x0], h11 = h[(y0 + 1) * 256 + x0 + 1];
  return h00 * (1 - dx) * (1 - dy) + h10 * dx * (1 - dy) + h01 * (1 - dx) * dy + h11 * dx * dy;
}
function gridHeight(lat, lon) {
  const g = ELEV_API.grid;
  if (!g) return null;
  const cx = Math.min(g.nx - 1.001, Math.max(0, (lon - g.lon0) / g.dLon));
  const cy = Math.min(g.ny - 1.001, Math.max(0, (lat - g.lat0) / g.dLat));
  const x0 = Math.floor(cx), y0 = Math.floor(cy), dx = cx - x0, dy = cy - y0;
  const at = (yy, xx) => g.data[yy * g.nx + xx];
  return at(y0, x0) * (1 - dx) * (1 - dy) + at(y0, x0 + 1) * dx * (1 - dy) + at(y0 + 1, x0) * (1 - dx) * dy + at(y0 + 1, x0 + 1) * dx * dy;
}
function rawHeight(lat, lon) {
  const v = tileHeight(lat, lon);
  if (v !== null) return v;
  return gridHeight(lat, lon);
}
function heightAt(lat, lon) {
  const v = rawHeight(lat, lon);
  return (v === null ? 800 : Math.max(0, v)) * ELEV_EXAG;
}

function overpassQuery(query) {
  let i = 0;
  const attempt = () => {
    if (i >= OVERPASS_ENDPOINTS.length) throw new Error("Overpass injoignable");
    const url = OVERPASS_ENDPOINTS[i++] + "?data=" + encodeURIComponent(query);
    return fetch(url, { signal: AbortSignal.timeout(45000) })
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(() => attempt());
  };
  return attempt();
}

const S = {
  track: [], samples: [], cum: [], total: 0,
  stops: [], segments: [], loops: [], forests: [], offline: false, _tiles: [],
};

const $ = (id) => document.getElementById(id);
function progress(pct, txt) {
  $("loadbar").firstElementChild.style.width = pct + "%";
  $("loadstep").textContent = txt;
}

async function loadTrack() {
  try {
    const q = `[out:json][timeout:90];(relation(${REL_FR});relation(${REL_CH}););way(r)["railway"="rail"];out geom;`;
    const data = await overpassQuery(q);
    const ways = [];
    for (const el of data.elements) {
      if (el.type !== "way" || !el.geometry || el.geometry.length < 2) continue;
      ways.push({ pts: el.geometry.map((g) => ({ lat: g.lat, lon: g.lon })), tags: el.tags || {} });
    }
    if (ways.length < 10) throw new Error("trace trop court");
    const key = (p) => p.lat.toFixed(6) + "," + p.lon.toFixed(6);
    const endMap = new Map();
    ways.forEach((w, i) => {
      [w.pts[0], w.pts[w.pts.length - 1]].forEach((p, e) => {
        const k = key(p);
        if (!endMap.has(k)) endMap.set(k, []);
        endMap.get(k).push({ i, e });
      });
    });
    const used = new Array(ways.length).fill(false);
    const fayet = FALLBACK_STOPS[0];
    let startW = 0, startE = 0, bestD = 1e9;
    ways.forEach((w, i) => {
      [w.pts[0], w.pts[w.pts.length - 1]].forEach((p, e) => {
        const d = (p.lat - fayet[1]) ** 2 + (p.lon - fayet[2]) ** 2;
        if (d < bestD) { bestD = d; startW = i; startE = e; }
      });
    });
    const chain = [];
    let cur = startW, curE = startE;
    while (cur !== -1 && !used[cur]) {
      used[cur] = true;
      const w = ways[cur];
      const seq = curE === 0 ? w.pts : [...w.pts].reverse();
      for (const p of seq) chain.push({ lat: p.lat, lon: p.lon, tags: w.tags });
      const tail = seq[seq.length - 1];
      const k = key(tail);
      let next = -1, nextE = 0;
      for (const cand of endMap.get(k) || []) {
        if (!used[cand.i]) { next = cand.i; nextE = cand.e; break; }
      }
      if (next === -1) break;
      const nw = ways[next];
      nextE = key(nw.pts[0]) === k ? 0 : 1;
      cur = next; curE = nextE;
    }
    const out = [];
    for (const p of chain) {
      if (out.length) {
        const q2 = out[out.length - 1];
        const d = Math.hypot((p.lat - q2.lat) * 111320, (p.lon - q2.lon) * 111320 * COS0);
        if (d < 2) continue;
      }
      out.push({ lat: p.lat, lon: p.lon, tags: p.tags || {} });
    }
    S.track = out;
    return true;
  } catch (e) {
    S.offline = true;
    S.track = FALLBACK_TRACK.map(([lat, lon]) => ({ lat, lon, tags: {} }));
    return false;
  }
}

async function loadStops() {
  if (!S.offline) {
    try {
      const q = `[out:json][timeout:60];(relation(${REL_FR});relation(${REL_CH}););node(r);out body;`;
      const data = await overpassQuery(q);
      const named = data.elements.filter(
        (n) => n.type === "node" && n.tags && n.tags.name && ["stop", "station", "halt"].includes(n.tags.railway)
      );
      if (named.length >= 15) {
        S.stops = named.map((n) => ({
          name: n.tags.name, lat: n.lat, lon: n.lon,
          major: n.tags.railway === "station" ? 1 : 0,
          loop: false, user: false,
        }));
        for (const st of S.stops) {
          const fb = FALLBACK_STOPS.find((f) => f[0] === st.name);
          if (fb) { st.major = fb[3]; st.loop = !!fb[4]; }
        }
      }
    } catch (e) { /* repli */ }
  }
  if (!S.stops.length) {
    S.stops = FALLBACK_STOPS.map(([name, lat, lon, major, loop]) => ({
      name, lat, lon, major, loop: !!loop, user: false,
    }));
  }
}

const FOREST_BANDS = [
  [45.92, 6.73], [45.90, 6.78], [45.905, 6.83], [45.92, 6.87], [45.95, 6.90],
  [45.99, 6.93], [46.025, 6.93], [46.07, 6.96], [46.10, 7.00], [46.10, 7.04], [46.10, 7.07],
];
async function loadForests() {
  const polys = [];
  if (!S.offline) {
    for (const band of FOREST_BANDS) {
      const clat = band[0], clon = band[1];
      try {
        const bb = `${(clat - 0.02).toFixed(3)},${(clon - 0.03).toFixed(3)},${(clat + 0.02).toFixed(3)},${(clon + 0.03).toFixed(3)}`;
        const q = `[out:json][timeout:50];way["landuse"="forest"](${bb});way["natural"="wood"](${bb});out geom;`;
        const data = await overpassQuery(q);
        for (const el of data.elements) {
          if (el.type === "way" && el.geometry && el.geometry.length > 2) {
            polys.push(el.geometry.map((g) => [g.lat, g.lon]));
          }
        }
      } catch (e) { /* bande ignoree */ }
    }
  }
  S.forests = polys;
}

function groundDist(a, b) {
  return Math.hypot((a.lat - b.lat) * 111320, (a.lon - b.lon) * 111320 * COS0);
}
function buildSamples() {
  S.cum = [0];
  for (let i = 1; i < S.track.length; i++) S.cum.push(S.cum[i - 1] + groundDist(S.track[i - 1], S.track[i]));
  S.total = S.cum[S.cum.length - 1];
  let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
  for (const p of S.track) {
    minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon); maxLon = Math.max(maxLon, p.lon);
  }
  const tiles = new Set();
  for (let x = tileX(minLon - 0.13, TILE_Z); x <= tileX(maxLon + 0.16, TILE_Z); x++)
    for (let y = tileY(maxLat + 0.12, TILE_Z); y <= tileY(minLat - 0.12, TILE_Z); y++)
      tiles.add(`${x}/${y}`);
  S._tiles = [...tiles];
  S.samples = S.track.map((p) => {
    const ll = llToXZ(p.lat, p.lon);
    return { lat: p.lat, lon: p.lon, x: ll.x, z: ll.z, y: 0 };
  });
}
async function loadTiles() {
  let done = 0, anyOk = false;
  for (let i = 0; i < S._tiles.length; i += 12) {
    const chunk = S._tiles.slice(i, i + 12);
    await Promise.all(chunk.map((t) => { const parts = t.split("/"); return loadTile(TILE_Z, +parts[0], +parts[1]); }));
    anyOk = anyOk || chunk.some((t) => tileCache.get(t));
    done += chunk.length;
    progress(30 + (done / S._tiles.length) * 40, `Relief : ${done}/${S._tiles.length} tuiles`);
    if (!anyOk && done >= 12) break;
  }
  if (!anyOk) for (const t of S._tiles) if (!tileCache.has(t)) tileCache.set(t, null);
}
function bakeElevation() {
  for (const s of S.samples) {
    const h = rawHeight(s.lat, s.lon);
    s.h = h === null ? 800 : Math.max(0, h);
    s.y = s.h * ELEV_EXAG;
  }
}
function fetchElevOpenMeteo(lats, lons) {
  const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats.join(",")}&longitude=${lons.join(",")}`;
  return fetch(url, { signal: AbortSignal.timeout(30000) })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((j) => {
      if (!j.elevation || j.elevation.length !== lats.length) throw new Error("open-meteo: reponse incomplete");
      return j.elevation.map((e) => (e == null ? 800 : e));
    });
}
async function fetchElevOpenTopo(lats, lons) {
  const locs = lats.map((a, i) => `${a.toFixed(5)},${lons[i].toFixed(5)}`).join("|");
  const url = `https://api.opentopodata.org/v1/srtm90m?locations=${locs}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(r.status);
  const j = await r.json();
  if (!j.results) throw new Error("opentopodata: reponse incomplete");
  return j.results.map((x) => (x.elevation == null ? 800 : x.elevation));
}
async function loadElevGrid() {
  let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
  for (const p of S.track) {
    minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon); maxLon = Math.max(maxLon, p.lon);
  }
  minLat -= 0.12; maxLat += 0.12; minLon -= 0.13; maxLon += 0.16;
  const nx = 104, ny = 80;
  const g = { nx, ny, lat0: minLat, dLat: (maxLat - minLat) / (ny - 1), lon0: minLon, dLon: (maxLon - minLon) / (nx - 1), data: new Float32Array(nx * ny) };
  const pts = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) pts.push([minLat + j * g.dLat, minLon + i * g.dLon]);
  const CH = 100;
  const batches = [];
  for (let i = 0; i < pts.length; i += CH) batches.push(pts.slice(i, i + CH));
  let provider = "meteo", done = 0, failed = 0;
  const sleep = (ms) => new Promise((r2) => setTimeout(r2, ms));
  const runBatch = async (b) => {
    const lats = b.map((p) => p[0]), lons = b.map((p) => p[1]);
    if (provider === "meteo") {
      try { return await fetchElevOpenMeteo(lats, lons); }
      catch (e) { provider = "topo"; }
    }
    try { return await fetchElevOpenTopo(lats, lons); }
    catch (e) { failed++; return b.map(() => 800); }
  };
  const PAR = 5;
  for (let i = 0; i < batches.length; i += PAR) {
    const slice = batches.slice(i, i + PAR);
    const res = await Promise.all(slice.map((b, k) => (provider === "topo" ? sleep(k * 1100).then(() => runBatch(b)) : runBatch(b))));
    res.forEach((vals, k) => {
      const b = slice[k];
      b.forEach((p, n2) => { g.data[Math.round((p[0] - minLat) / g.dLat) * nx + Math.round((p[1] - minLon) / g.dLon)] = vals[n2]; });
    });
    done += slice.length;
    progress(30 + (done / batches.length) * 40, `Relief (API ${provider === "topo" ? "OpenTopoData" : "Open-Meteo"}) : ${done}/${batches.length} lots`);
  }
  if (failed >= batches.length - 1) { ELEV_API.grid = null; return; }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v = g.data[j * nx + i];
    if (!v && v !== 0) g.data[j * nx + i] = 800;
  }
  ELEV_API.grid = g;
  ELEV_API.mode = "grid";
}
async function ensureElevation() {
  const good = S._tiles.filter((t) => tileCache.get(t)).length;
  if (S._tiles.length && good / S._tiles.length >= 0.5) { ELEV_API.mode = "tiles"; return; }
  await loadElevGrid();
}
function idxAt(s) {
  s = Math.max(0, Math.min(S.total, s));
  let lo = 0, hi = S.cum.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (S.cum[mid] <= s) lo = mid; else hi = mid; }
  return lo;
}
function posAt(s) {
  const i = idxAt(s);
  const j = Math.min(S.samples.length - 1, i + 1);
  const a = S.samples[i], b = S.samples[j];
  const ds = S.cum[j] - S.cum[i];
  const t = ds === 0 ? 0 : (s - S.cum[i]) / ds;
  return new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
}
function gradeAt(s) {
  const d = 60, i0 = idxAt(Math.max(0, s - d)), i1 = idxAt(Math.min(S.total, s + d));
  const dy = S.samples[i1].h - S.samples[i0].h;
  const ds = Math.max(1, S.cum[i1] - S.cum[i0]);
  return dy / ds;
}
function projectOnTrack(lat, lon) {
  let best = { s: 0, d: 1e18 };
  const step = Math.max(1, Math.floor(S.track.length / 4000));
  for (let i = 0; i < S.track.length; i += step) {
    const d = (S.track[i].lat - lat) ** 2 + (S.track[i].lon - lon) ** 2;
    if (d < best.d) best = { s: S.cum[i], d };
  }
  const di = Math.max(1, Math.floor(step / 4));
  const i0 = Math.max(0, idxAt(Math.max(0, best.s - 300)));
  const i1 = Math.min(S.track.length - 1, idxAt(Math.min(S.total, best.s + 300)));
  for (let i = i0; i <= i1; i += di) {
    const d = (S.track[i].lat - lat) ** 2 + (S.track[i].lon - lon) ** 2;
    if (d < best.d) best = { s: S.cum[i], d };
  }
  return best.s;
}

let renderer, scene, camera, terrainMesh, ballastMesh, pickMesh;
function initScene() {
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  $("app").appendChild(renderer.domElement);
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe2f6);
  scene.fog = new THREE.Fog(0xcfe2f6, 5000, 26000);
  camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, 40000);
  scene.add(new THREE.HemisphereLight(0xbfd9ff, 0x54624a, 1.15));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.0);
  sun.position.set(-4000, 6500, 3500);
  scene.add(sun);
  const skyGeo = new THREE.SphereGeometry(24000, 24, 14);
  const skyTop = new THREE.Color(0x2f6fce), skyMid = new THREE.Color(0x9cc4ee), skyBot = new THREE.Color(0xdceafc);
  const skyCols = new Float32Array(skyGeo.attributes.position.count * 3);
  const sp = skyGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const t = Math.max(-0.2, Math.min(1, sp.getY(i) / 24000));
    const c = t > 0.22 ? skyMid.clone().lerp(skyTop, (t - 0.22) / 0.78) : skyBot.clone().lerp(skyMid, Math.max(0, (t + 0.2) / 0.42));
    skyCols[i * 3] = c.r; skyCols[i * 3 + 1] = c.g; skyCols[i * 3 + 2] = c.b;
  }
  skyGeo.setAttribute("color", new THREE.BufferAttribute(skyCols, 3));
  scene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
}

function terrainExtent() {
  let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
  for (const p of S.track) {
    minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon); maxLon = Math.max(maxLon, p.lon);
  }
  minLat -= MARGIN_LAT; maxLat += MARGIN_LAT; minLon -= MARGIN_LON_W; maxLon += MARGIN_LON_E;
  return { minLat, maxLat, minLon, maxLon };
}
function satTileSpanMeters(z) {
  return (40075017 * COS0) / 2 ** z;
}
async function loadSatellite() {
  const ext = terrainExtent();
  const latMid = (ext.minLat + ext.maxLat) / 2;
  let z = 10, tx = 0, ty = 0;
  for (let zz = 15; zz >= 9; zz--) {
    const span = satTileSpanMeters(zz);
    tx = Math.ceil((((ext.maxLon - ext.minLon) * 111320 * COS0) / span));
    ty = Math.ceil((((ext.maxLat - ext.minLat) * 111320) / span));
    if (tx * ty <= 160 && tx * 256 <= 8192 && ty * 256 <= 8192) { z = zz; break; }
  }
  const span = satTileSpanMeters(z);
  const x0 = tileX(ext.minLon, z), y0 = tileY(ext.maxLat, z);
  SAT.lat0 = ext.minLat; SAT.lat1 = ext.maxLat; SAT.lon0 = ext.minLon; SAT.lon1 = ext.maxLon;
  SAT.z = z; SAT.x0 = x0; SAT.y0 = y0; SAT.tx = tx; SAT.ty = ty;
  const cv = document.createElement("canvas");
  cv.width = tx * 256; cv.height = ty * 256;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#5d7050";
  ctx.fillRect(0, 0, cv.width, cv.height);
  const jobs = [];
  for (let j = 0; j < ty; j++) for (let i = 0; i < tx; i++) jobs.push({ i, j });
  let done = 0, ok = 0;
  const grab = (job) => new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    let settled2 = false;
    const fin = (success) => {
      if (settled2) return;
      settled2 = true;
      if (success) { try { ctx.drawImage(img, job.i * 256, job.j * 256); ok++; } catch (e) {} }
      done++;
      progress(72 + (done / jobs.length) * 6, `Imagerie satellite : ${done}/${jobs.length} tuiles`);
      resolve();
    };
    img.onload = () => fin(true);
    img.onerror = () => fin(false);
    img.src = SAT_URL(z, x0 + job.i, y0 + job.j);
    setTimeout(() => fin(false), 15000);
  });
  for (let k = 0; k < jobs.length; k += 10) await Promise.all(jobs.slice(k, k + 10).map(grab));
  if (ok < jobs.length * 0.3) { SAT.tex = null; return; }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
  SAT.tex = tex;
}

function pointInForests(lat, lon) {
  if (!S.forests.length) return false;
  for (const poly of S.forests) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const yi = poly[i][0], xi = poly[i][1], yj = poly[j][0], xj = poly[j][1];
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}

function buildTerrain() {
  const ext = terrainExtent();
  const minLat = ext.minLat, maxLat = ext.maxLat, minLon = ext.minLon, maxLon = ext.maxLon;
  const N = 300;
  const c0 = llToXZ(maxLat, minLon), c1 = llToXZ(minLat, maxLon);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array((N + 1) * (N + 1) * 3);
  const col = new Float32Array((N + 1) * (N + 1) * 3);
  const uv = new Float32Array((N + 1) * (N + 1) * 2);
  const latStep = (maxLat - minLat) / N, lonStep = (maxLon - minLon) / N;
  const cGreen = new THREE.Color(0x51724a), cRock = new THREE.Color(0x8b8578),
    cSnow = new THREE.Color(0xf4f8fb), cField = new THREE.Color(0x7d8f5a),
    cForest = new THREE.Color(0x2f4d2c);
  let vi = 0;
  for (let j = 0; j <= N; j++) {
    const lat = maxLat - j * latStep;
    for (let i = 0; i <= N; i++) {
      const lon = minLon + i * lonStep;
      const ll = llToXZ(lat, lon);
      const h = heightAt(lat, lon);
      pos[vi] = ll.x; pos[vi + 1] = h + terrainDetail(lat, lon, h / ELEV_EXAG); pos[vi + 2] = ll.z;
      const uvBase = vi / 3 * 2;
      const s2 = Math.sin((lat * Math.PI) / 180);
      const fx = ((lon + 180) / 360) * 2 ** SAT.z;
      const fy = (0.5 - Math.log((1 + s2) / (1 - s2)) / (4 * Math.PI)) * 2 ** SAT.z;
      uv[uvBase] = (fx - SAT.x0) / SAT.tx;
      uv[uvBase + 1] = (fy - SAT.y0) / SAT.ty;
      let c;
      if (h > 2500) c = cSnow;
      else if (h > 2000) c = cRock.clone().lerp(cSnow, Math.min(1, (h - 2000) / 500));
      else if (h > 1450) c = cGreen.clone().lerp(cRock, Math.min(1, (h - 1450) / 550));
      else c = cField.clone().lerp(cGreen, Math.min(1, h / 900));
      if (h < 2350 && pointInForests(lat, lon)) c.lerp(cForest, 0.75);
      col[vi] = c.r; col[vi + 1] = c.g; col[vi + 2] = c.b;
      vi += 3;
    }
  }
  const idx = [];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  terrainMesh = new THREE.Mesh(geo, SAT.tex
    ? new THREE.MeshLambertMaterial({ map: SAT.tex })
    : new THREE.MeshLambertMaterial({ vertexColors: true }));
  scene.add(terrainMesh);
}

function buildTrees() {
  if (!S.forests.length) return;
  const coneGeo = new THREE.ConeGeometry(1.6, 5.2, 6);
  coneGeo.translate(0, 3.4, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.3, 1.6, 5);
  trunkGeo.translate(0, 0.8, 0);
  const coneMat = new THREE.MeshLambertMaterial({ color: 0x1e3d20 });
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4a3524 });
  const cap = 9000;
  const cone = new THREE.InstancedMesh(coneGeo, coneMat, cap);
  const trunk = new THREE.InstancedMesh(trunkGeo, trunkMat, cap);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3();
  let n = 0, seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  outer: for (const poly of S.forests) {
    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    for (const pt of poly) {
      minLat = Math.min(minLat, pt[0]); maxLat = Math.max(maxLat, pt[0]);
      minLon = Math.min(minLon, pt[1]); maxLon = Math.max(maxLon, pt[1]);
    }
    const areaM2 = (maxLat - minLat) * 111320 * ((maxLon - minLon) * 111320 * COS0);
    const want = Math.min(300, Math.floor(areaM2 / 9000));
    let placed = 0, tries = 0;
    while (placed < want && tries < want * 12 && n < cap) {
      tries++;
      const lat = minLat + rnd() * (maxLat - minLat), lon = minLon + rnd() * (maxLon - minLon);
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const yi = poly[i][0], xi = poly[i][1], yj = poly[j][0], xj = poly[j][1];
        if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (!inside) continue;
      const h = heightAt(lat, lon);
      if (h > 2150 || h < 450) continue;
      const ll = llToXZ(lat, lon);
      pv.set(ll.x, h + terrainDetail(lat, lon, h / ELEV_EXAG), ll.z);
      q.identity();
      const sc2 = 0.7 + rnd() * 0.9;
      sc.set(sc2, sc2 * (0.8 + rnd() * 0.6), sc2);
      m.compose(pv, q, sc);
      cone.setMatrixAt(n, m); trunk.setMatrixAt(n, m);
      n++; placed++;
      if (n >= cap) break outer;
    }
  }
  cone.count = n; trunk.count = n;
  scene.add(cone); scene.add(trunk);
}

function buildTrack() {
  const step = 2.5;
  const n = Math.floor(S.total / step);
  const half = 0.35, railW = 0.08, railH = 0.14;
  const up = new THREE.Vector3(0, 1, 0);
  function pushRail(s, side) {
    const p = posAt(s), p2 = posAt(Math.min(S.total, s + 4));
    const tan = p2.clone().sub(p).normalize();
    const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const base = p.clone().addScaledVector(nrm, side * half).add(new THREE.Vector3(0, 0.25, 0));
    return [
      base.clone().addScaledVector(nrm, -railW / 2),
      base.clone().addScaledVector(nrm, railW / 2),
      base.clone().addScaledVector(nrm, railW / 2).addScaledVector(up, railH),
      base.clone().addScaledVector(nrm, -railW / 2).addScaledVector(up, railH),
    ];
  }
  const positions = [], colors = [], idxs = [];
  const dark = new THREE.Color(0x4a4a4a), light = new THREE.Color(0x9aa3ad);
  let vi = 0;
  for (let i = 0; i <= n; i++) {
    const s = Math.min(S.total, i * step);
    const ga = pushRail(s, 1), gb = pushRail(s, -1);
    for (const ring of [ga, gb]) {
      for (const v of ring) {
        positions.push(v.x, v.y, v.z);
        const c = i % 2 === 0 ? dark : light;
        colors.push(c.r, c.g, c.b);
      }
    }
    if (i > 0) {
      for (let r = 0; r < 2; r++) {
        const o = r * 4;
        for (let k = 0; k < 4; k++) {
          const k2 = (k + 1) % 4;
          idxs.push(vi - 8 + o + k, vi - 8 + o + k2, vi + o + k, vi + o + k, vi - 8 + o + k2, vi + o + k2);
        }
      }
    }
    vi += 8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(idxs);
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })));

  const tieGeo = new THREE.BoxGeometry(1.9, 0.12, 0.26);
  const tieMat = new THREE.MeshLambertMaterial({ color: 0x5c4632 });
  const ties = new THREE.InstancedMesh(tieGeo, tieMat, Math.floor(S.total / 1.4) + 8);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  let ti = 0;
  for (let s = 0; s < S.total; s += 1.4) {
    const a = posAt(s), b = posAt(Math.min(S.total, s + 3));
    const tan = b.clone().sub(a);
    const yaw = Math.atan2(tan.x, tan.z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    p.set(a.x, a.y + 0.18, a.z);
    m.compose(p, q, sc);
    ties.setMatrixAt(ti++, m);
  }
  ties.count = ti;
  scene.add(ties);

  const bp = [], bi = [], bc = [];
  const cBall = new THREE.Color(0x6a655c);
  let bvi = 0;
  for (let i = 0; i <= n; i++) {
    const s = Math.min(S.total, i * step);
    const p = posAt(s), p2 = posAt(Math.min(S.total, s + 4));
    const tan = p2.clone().sub(p).normalize();
    const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    for (const side of [-1.7, 1.7]) {
      bp.push(p.x + nrm.x * side, p.y + 0.05, p.z + nrm.z * side);
      bc.push(cBall.r, cBall.g, cBall.b);
    }
    if (i > 0) bi.push(bvi - 2, bvi - 1, bvi, bvi, bvi - 1, bvi + 1);
    bvi += 2;
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute("position", new THREE.Float32BufferAttribute(bp, 3));
  bg.setAttribute("color", new THREE.Float32BufferAttribute(bc, 3));
  bg.setIndex(bi);
  bg.computeVertexNormals();
  ballastMesh = new THREE.Mesh(bg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  scene.add(ballastMesh);

  const pp = [], pii = [];
  let pvi = 0;
  for (let i = 0; i <= n; i++) {
    const s = Math.min(S.total, i * step);
    const p = posAt(s), p2 = posAt(Math.min(S.total, s + 4));
    const tan = p2.clone().sub(p).normalize();
    const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    for (const side of [-6, 6]) pp.push(p.x + nrm.x * side, p.y + 0.5, p.z + nrm.z * side);
    if (i > 0) pii.push(pvi - 2, pvi - 1, pvi, pvi, pvi - 1, pvi + 1);
    pvi += 2;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.Float32BufferAttribute(pp, 3));
  pg.setIndex(pii);
  pickMesh = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
  scene.add(pickMesh);
}

function buildStructures() {
  S.segments = [];
  let cur = null;
  for (let i = 0; i < S.track.length; i++) {
    const t = S.track[i].tags || {};
    const type = t.bridge && t.bridge !== "no" ? "bridge" : t.tunnel && t.tunnel !== "no" ? "tunnel" : null;
    if (type) {
      if (!cur || cur.type !== type) {
        if (cur) S.segments.push(cur);
        cur = { type, name: t.name || null, i0: i, i1: i };
      } else {
        cur.i1 = i;
        if (t.name && !cur.name) cur.name = t.name;
      }
    } else if (cur) { S.segments.push(cur); cur = null; }
  }
  if (cur) S.segments.push(cur);

  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x9d9585 });
  const portalMat = new THREE.MeshLambertMaterial({ color: 0x555049 });
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a, side: THREE.DoubleSide });
  for (const seg of S.segments) {
    const len = seg.s1 - seg.s0;
    if (len <= 0 || len > 4000) continue;
    if (seg.type === "bridge") {
      const stepP = Math.min(16, Math.max(8, len / 12));
      for (let s = seg.s0; s <= seg.s1; s += stepP) {
        const p = posAt(s);
        const gh = heightAt(p.lat, p.lon);
        const h = Math.max(2, p.y - gh);
        if (h < 2.5) continue;
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, h, 1.0), stoneMat);
        pier.position.set(p.x, gh + h / 2, p.z);
        scene.add(pier);
      }
      if (seg.name && len > 40) {
        const nArch = Math.max(2, Math.round(len / 22));
        for (let k = 0; k < nArch; k++) {
          const s = seg.s0 + (k + 0.5) * (len / nArch);
          const p = posAt(s), p2 = posAt(s + 2);
          const tan = p2.clone().sub(p).normalize();
          const yaw = Math.atan2(tan.x, tan.z);
          const arch = new THREE.Mesh(new THREE.TorusGeometry((len / nArch) * 0.42, 0.5, 6, 14, Math.PI), stoneMat);
          arch.position.set(p.x, p.y - 0.6, p.z);
          arch.rotation.y = yaw;
          scene.add(arch);
        }
      }
    } else {
      for (const sEnd of [seg.s0, seg.s1]) {
        const p = posAt(sEnd), p2 = posAt(Math.min(S.total, sEnd + 4));
        const tan = p2.clone().sub(p).normalize();
        const yaw = Math.atan2(tan.x, tan.z);
        const portal = new THREE.Mesh(new THREE.BoxGeometry(6, 6, 1.2), portalMat);
        portal.position.set(p.x, p.y + 2.4, p.z);
        portal.rotation.y = yaw;
        scene.add(portal);
        const hole = new THREE.Mesh(new THREE.CircleGeometry(2.2, 16), darkMat);
        hole.position.set(p.x + tan.x * 0.7, p.y + 1.9, p.z + tan.z * 0.7);
        hole.rotation.y = yaw + Math.PI / 2;
        scene.add(hole);
      }
    }
  }
  const sSteMarie = S.stops.find((x) => x.name && x.name.includes("Sainte-Marie"));
  if (sSteMarie && !S.segments.some((g) => g.type === "bridge" && Math.abs(g.s0 - sSteMarie.s) < 600)) {
    S.segments.push({ type: "bridge", name: "Viaduc Sainte-Marie (Arve)", s0: sSteMarie.s - 40, s1: sSteMarie.s + 160 });
  }
  const sM = S.stops.find((x) => x.name && x.name.includes("Montroc"));
  const sB = S.stops.find((x) => x.name === "Le Buet");
  if (sM && sB && !S.segments.some((g) => g.type === "tunnel")) {
    S.segments.push({ type: "tunnel", name: "Tunnel du Col des Montets (1 883 m)", s0: sM.s + 700, s1: sB.s - 500 });
  }
}

const stationGroups = [];
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function labelSprite(text, major) {
  const cv = document.createElement("canvas");
  cv.width = 512; cv.height = 128;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "rgba(10,22,36,0.82)";
  roundRect(ctx, 6, 24, 500, 80, 18);
  ctx.fill();
  ctx.strokeStyle = major === 2 ? "#8fd0ff" : "rgba(150,190,225,0.8)";
  ctx.lineWidth = 4;
  roundRect(ctx, 6, 24, 500, 80, 18);
  ctx.stroke();
  ctx.fillStyle = "#eaf2fa";
  ctx.font = `bold ${major === 2 ? 40 : 34}px "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 66, 470);
  const tex = new THREE.CanvasTexture(cv);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(26, 6.5, 1);
  return sp;
}
function buildStationVisual(st) {
  const g = new THREE.Group();
  const p = posAt(st.s), p2 = posAt(Math.min(S.total, st.s + 5));
  const tan = p2.clone().sub(p).normalize();
  const yaw = Math.atan2(tan.x, tan.z);
  const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
  const side = st.user ? st.side || 1 : 1;
  const px = p.x + nrm.x * 2.3 * side, pz = p.z + nrm.z * 2.3 * side;
  const plat = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.55, 46),
    new THREE.MeshLambertMaterial({ color: 0xb9b3a6 })
  );
  plat.position.set(px, p.y + 0.28, pz);
  plat.rotation.y = yaw;
  g.add(plat);
  const yellow = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 44), new THREE.MeshLambertMaterial({ color: 0xd9b23a }));
  yellow.position.set(px - nrm.x * 0.9 * side, p.y + 0.57, pz - nrm.z * 0.9 * side);
  yellow.rotation.y = yaw;
  g.add(yellow);
  const nCarsMajor = st.major === 2 ? 2 : st.major === 1 ? 1 : 0;
  if (nCarsMajor) {
    const w = st.major === 2 ? 11 : 7, dep = 8, h = st.major === 2 ? 4.6 : 3.8;
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xefe7d3 });
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x8d8677 });
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x5f4430 });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x6d3f2f });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x223140 });
    const b = new THREE.Group();
    b.position.set(px + nrm.x * 3.6 * side, p.y, pz + nrm.z * 3.6 * side);
    b.rotation.y = yaw;
    const faceX = side * (w / 2 + 0.04);
    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.9, dep + 0.5), stoneMat);
    base.position.y = 0.45;
    b.add(base);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, dep), wallMat);
    body.position.y = 0.9 + h / 2;
    b.add(body);
    const ridge = h * 0.62;
    const slopeLen = Math.hypot(dep / 2 + 0.8, ridge);
    for (const s2 of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.22, slopeLen), roofMat);
      slope.position.set(0, 0.9 + h + ridge / 2, 0);
      slope.rotation.x = s2 * Math.atan2(ridge, dep / 2 + 0.8);
      slope.position.z = s2 * (dep / 4 + 0.2);
      b.add(slope);
    }
    for (const off of [-dep / 3.2, 0, dep / 3.2]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 1.3), glassMat);
      win.position.set(faceX, 0.9 + h * 0.58, off);
      b.add(win);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.1, 1.05), woodMat);
    door.position.set(faceX, 0.9 + 1.05, dep / 3.2 * 0.0);
    b.add(door);
    const canopyL = Math.min(40, 14 * nCarsMajor);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, canopyL), roofMat);
    canopy.position.set(side * 0.9, 3.0, 0);
    b.add(canopy);
    for (const zz of [-canopyL / 2 + 1.2, canopyL / 2 - 1.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.5, 6), woodMat);
      post.position.set(side * 1.6, 1.7, zz);
      b.add(post);
    }
    g.add(b);
  }
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.08), new THREE.MeshLambertMaterial({ color: 0x1c3f94 }));
  sign.position.set(px + nrm.x * 1.15 * side, p.y + 2.0, pz);
  sign.rotation.y = yaw;
  g.add(sign);
  const label = labelSprite(st.name, st.major);
  label.position.set(p.x, p.y + 13, p.z);
  g.add(label);
  scene.add(g);
  stationGroups.push(g);
  st.visual = g;
}

function buildStops() {
  for (const st of S.stops) st.s = projectOnTrack(st.lat, st.lon);
  S.stops.sort((a, b) => a.s - b.s);
  for (const st of S.stops) buildStationVisual(st);
  S.loops = [];
  for (const st of S.stops) {
    if (!st.loop) continue;
    const s0 = Math.max(60, st.s - 130), s1 = Math.min(S.total - 60, st.s + 130);
    S.loops.push({ st, s0, s1, state: 0 });
    buildLoopVisual(s0, s1, st);
  }
}
function loopOffset(s, loop) {
  if (s < loop.s0 || s > loop.s1) return 0;
  const L = loop.s1 - loop.s0, x = s - loop.s0;
  const rampIn = Math.min(1, x / (L * 0.25)), rampOut = Math.min(1, (L - x) / (L * 0.25));
  return 3.4 * rampIn * rampOut * (loop.state ? 1 : 0);
}
function buildLoopVisual(s0, s1, st) {
  const step = 2.5;
  const positions = [], idxs = [];
  let vi = 0;
  const probe = { s0, s1, state: 1 };
  for (let s = s0; s <= s1; s += step) {
    const off = loopOffset(s, probe);
    const p = posAt(s), p2 = posAt(Math.min(S.total, s + 4));
    const tan = p2.clone().sub(p).normalize();
    const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const base = p.clone().addScaledVector(nrm, off);
    positions.push(base.x, base.y + 0.22, base.z);
    if (s > s0) idxs.push(vi - 1, vi);
    vi++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(idxs);
  scene.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x8a7d6d })));
  const p = posAt((s0 + s1) / 2);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, 0.5), new THREE.MeshLambertMaterial({ color: 0xd8b022 }));
  lever.position.set(p.x, p.y + 0.8, p.z + 4);
  scene.add(lever);
  st.lever = lever;
}

function buildTrain(rameKey, nCars) {
  const R = RAMES[rameKey];
  const g = new THREE.Group();
  const carL = 15.5, carW = 2.55, carH = 3.0, gap = 0.35;
  const bodyMat = new THREE.MeshLambertMaterial({ color: R.body });
  const bandMat = new THREE.MeshLambertMaterial({ color: R.band });
  const roofMat = new THREE.MeshLambertMaterial({ color: R.roof });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x18242e });
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x141414 });
  const noseMat = new THREE.MeshLambertMaterial({ color: R.nose ?? R.body });
  const frontMat = new THREE.MeshLambertMaterial({ color: R.front ?? R.band });
  const winCols = rameKey === "z850" ? 4 : 5;
  for (let i = 0; i < nCars; i++) {
    const car = new THREE.Group();
    const first = i === 0, last = i === nCars - 1;
    const body = new THREE.Mesh(new THREE.BoxGeometry(carW, carH, carL), bodyMat);
    body.position.y = 1.9;
    car.add(body);
    const roofR = carW * 0.5 * 0.94;
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(roofR, roofR, carL * 0.97, 14, 1, false, 0, Math.PI), roofMat);
    roof.rotation.x = Math.PI / 2;
    roof.rotation.y = Math.PI;
    roof.position.y = carH + 1.9 - 0.12;
    car.add(roof);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.05, 0.32, carL * 0.98), bandMat);
    stripe.position.y = 1.25;
    car.add(stripe);
    const winY = 2.62, winW = 0.06;
    for (const sgn2 of [-1, 1]) {
      for (let w = 0; w < winCols; w++) {
        const wz = -carL * 0.38 + (w * (carL * 0.76)) / (winCols - 1);
        const win = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.95, 1.55), glassMat);
        win.position.set(sgn2 * (carW / 2 + 0.015), winY, wz);
        car.add(win);
      }
    }
    for (const dz of [-carL * 0.3, carL * 0.3]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(carW + 0.06, 1.55, 1.15), bandMat);
      door.position.set(0, 1.85, dz);
      car.add(door);
      for (const sgn2 of [-1, 1]) {
        const dwin = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.6, 0.85), glassMat);
        dwin.position.set(sgn2 * (carW / 2 + 0.035), 2.35, dz);
        car.add(dwin);
      }
    }
    for (const dz of [-carL / 4, carL / 4]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 2.6), wheelMat);
      bogie.position.set(0, 0.45, dz);
      car.add(bogie);
      for (const ax of [-0.85, 0.85]) {
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.9, 10), wheelMat);
        axle.rotation.x = Math.PI / 2;
        axle.position.set(0, 0.4, dz + ax);
        car.add(axle);
      }
    }
    if (first || last) {
      const sgn = first ? 1 : -1;
      const nose = new THREE.Mesh(new THREE.BoxGeometry(carW * 0.96, carH * 0.78, 1.8), noseMat);
      nose.position.set(0, 2.0, sgn * (carL / 2 + 0.85));
      nose.rotation.x = sgn * 0.22;
      car.add(nose);
      const face = new THREE.Mesh(new THREE.BoxGeometry(carW * 0.9, carH * 0.62, 0.12), frontMat);
      face.position.set(0, 2.05, sgn * (carL / 2 + 1.72));
      face.rotation.x = sgn * 0.22;
      car.add(face);
      const vis = new THREE.Mesh(new THREE.BoxGeometry(carW * 0.8, 0.85, 0.3), glassMat);
      vis.position.set(0, 2.75, sgn * (carL / 2 + 0.95));
      vis.rotation.x = sgn * 0.22;
      car.add(vis);
      for (const lx of [-0.8, 0.8]) {
        const light = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff6cc }));
        light.position.set(lx, 1.25, sgn * (carL / 2 + 1.78));
        car.add(light);
      }
    }
    if (i === 0) {
      const panto = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), wheelMat);
      panto.position.set(0, carH + 2.4, 0);
      car.add(panto);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 2.2), wheelMat);
      arm.position.set(0, carH + 3.0, 0);
      car.add(arm);
    }
    car.position.z = -i * (carL + gap);
    g.add(car);
  }
  g.userData = { carL, gap, nCars };
  scene.add(g);
  return g;
}

const G = {
  on: false, s: 0, v: 0, thr: 0, brk: 0, dir: 1,
  train: null, rame: "z850", nCars: 3, cam: "chase", camYaw: 0,
  camPitch: 0.32, camDist: 34,
  doorsT: -1, nextStop: null, score: 0, served: new Set(),
  editMode: false, finished: false, lastPoi: -1,
};
const keys = {};
addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (!G.on) return;
  if (e.code === "KeyC") G.cam = G.cam === "chase" ? "cab" : "chase";
  if (e.code === "Space") { e.preventDefault(); if (G.doorsT > 0) G.doorsT = 0.4; }
  if (e.code === "KeyG") toggleSwitch();
  if (e.code === "KeyE") toggleEdit();
  if (e.code === "Delete") deleteNearbyStation();
  if (e.code === "Escape") backToMenu();
});
addEventListener("keyup", (e) => { keys[e.code] = false; });
let dragging = false, lastX = 0, lastY = 0;
addEventListener("mousedown", (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
addEventListener("mouseup", () => { dragging = false; });
addEventListener("mousemove", (e) => {
  if (!dragging || !G.on || G.editMode) return;
  G.camYaw -= (e.clientX - lastX) * 0.006;
  G.camPitch = Math.max(0.05, Math.min(1.2, G.camPitch + (e.clientY - lastY) * 0.004));
  lastX = e.clientX; lastY = e.clientY;
});
addEventListener("wheel", (e) => {
  if (!G.on) return;
  G.camDist = Math.max(12, Math.min(160, G.camDist + e.deltaY * 0.05));
}, { passive: true });

function toggleSwitch() {
  for (const lp of S.loops) {
    if (Math.abs(G.s - (lp.s0 + lp.s1) / 2) < 500) {
      lp.state = lp.state ? 0 : 1;
      flash(lp.state ? `Aiguillage ${lp.st.name} : voie d'evitement` : `Aiguillage ${lp.st.name} : voie principale`);
      return;
    }
  }
  flash("Aucun aiguillage a proximite");
}
function toggleEdit() {
  G.editMode = !G.editMode;
  flash(G.editMode ? "Mode creation : cliquez sur la voie pour poser une gare" : "Mode creation desactive");
  document.body.style.cursor = G.editMode ? "crosshair" : "default";
}
addEventListener("click", (e) => {
  if (!G.on || !G.editMode) return;
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
  const hit = ray.intersectObject(pickMesh)[0];
  if (!hit) return;
  let best = { s: 0, d: 1e18 };
  const wp = new THREE.Vector3();
  for (let i = 0; i < S.samples.length; i++) {
    wp.set(S.samples[i].x, S.samples[i].y, S.samples[i].z);
    const d = hit.point.distanceToSquared(wp);
    if (d < best.d) best = { s: S.cum[i], d };
  }
  const name = prompt("Nom de la nouvelle gare :");
  if (!name) return;
  createUserStation(name, best.s);
});
function createUserStation(name, s) {
  const idx = idxAt(s);
  const st = { name, s, major: 1, loop: false, user: true, side: 1, lat: S.track[idx].lat, lon: S.track[idx].lon };
  S.stops.push(st);
  S.stops.sort((a, b) => a.s - b.s);
  buildStationVisual(st);
  saveUserStations();
  flash(`Gare "${name}" creee`);
}
function saveUserStations() {
  const users = S.stops.filter((x) => x.user).map((x) => ({ name: x.name, s: x.s }));
  localStorage.setItem("mbx-stations", JSON.stringify(users));
}
function restoreUserStations() {
  try {
    const users = JSON.parse(localStorage.getItem("mbx-stations") || "[]");
    for (const u of users) {
      const idx = idxAt(u.s);
      const st = { name: u.name, s: u.s, major: 1, loop: false, user: true, side: 1, lat: S.track[idx].lat, lon: S.track[idx].lon };
      S.stops.push(st);
      S.stops.sort((a, b) => a.s - b.s);
      buildStationVisual(st);
    }
  } catch (e) { /* rien */ }
}
function deleteNearbyStation() {
  const i = S.stops.findIndex((x) => x.user && Math.abs(x.s - G.s) < 120);
  if (i === -1) { flash("Aucune gare personnalisee a proximite"); return; }
  const st = S.stops[i];
  if (st.visual) scene.remove(st.visual);
  S.stops.splice(i, 1);
  saveUserStations();
  flash(`Gare "${st.name}" supprimee`);
}

function flash(txt) {
  const el = $("msg");
  el.textContent = txt;
  el.style.opacity = 1;
  clearTimeout(el._t);
  el._t = setTimeout(() => (el.style.opacity = 0), 3400);
}
function notify(txt) {
  const el = $("notify");
  el.textContent = txt;
  el.style.opacity = 1;
  clearTimeout(el._t);
  el._t = setTimeout(() => (el.style.opacity = 0), 5200);
}

let lastT = 0;
function animate(t) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;
  if (!G.on || !S.total) { renderer.render(scene, camera); return; }
  stepSim(dt);
  updateCamera();
  renderer.render(scene, camera);
}

function stepSim(dt) {
  const up = keys["ArrowUp"] || keys["KeyW"] || keys["KeyZ"];
  const down = keys["ArrowDown"] || keys["KeyS"];
  G.thr = up ? Math.min(1, G.thr + dt * 1.6) : Math.max(0, G.thr - dt * 2.2);
  G.brk = down ? Math.min(1, G.brk + dt * 2.4) : Math.max(0, G.brk - dt * 3.0);
  const R = RAMES[G.rame];
  const grade = gradeAt(G.s);
  const vmax = R.vmax / 3.6;
  let a = G.thr * R.acc * 0.55 - G.brk * 1.6 - 9.81 * grade * 0.92 - 0.0009 * G.v * G.v;
  if (G.doorsT >= 0) a = 0;
  G.v = Math.max(0, Math.min(vmax, G.v + a * dt));
  const prevS = G.s;
  G.s += G.v * G.dir * dt;
  if (G.s < 0 || G.s > S.total) {
    G.s = Math.max(0, Math.min(S.total, G.s));
    G.v = 0;
    if (!G.finished) { G.finished = true; terminus(); }
  }

  let lat = 0;
  for (const lp of S.loops) lat += loopOffset(G.s, lp);
  const base = posAt(G.s);
  const p2 = posAt(Math.max(0, Math.min(S.total, G.s + G.dir * 5)));
  const tan = p2.clone().sub(base);
  if (tan.lengthSq() < 1e-6) tan.set(0, 0, 1);
  tan.normalize();
  const nrm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
  G.train.position.copy(base).addScaledVector(nrm, lat);
  G.train.position.y += 0.2;
  G.train.rotation.y = Math.atan2(tan.x, tan.z) + (G.dir === 1 ? 0 : Math.PI);

  updateStops(dt, prevS);
  updatePoi(prevS);
  updateHud(grade);
  updateMinimap();
}

function updateStops(dt, prevS) {
  let next = null;
  for (const st of S.stops) {
    if (G.dir === 1 ? st.s > G.s + 5 : st.s < G.s - 5) { next = st; break; }
  }
  G.nextStop = next;
  if (G.v < 0.08 && G.doorsT < 0) {
    const st = S.stops.find((x) => Math.abs(x.s - G.s) < 16 && !G.served.has(x.name));
    if (st) {
      G.served.add(st.name);
      G.doorsT = 8;
      G.score += 100;
      notify(`Gare de ${st.name} : portes ouvertes, embarquement ! (+100)`);
      $("score").textContent = `Service : ${G.score} pts`;
    }
  }
  if (G.doorsT >= 0) {
    G.doorsT -= dt;
    if (G.doorsT < 0) {
      flash("Portes fermees, attention au depart !");
      G.thr = 0; G.brk = 0;
    }
  }
  for (const st of S.stops) {
    const passed = G.dir === 1 ? prevS < st.s - 16 && G.s >= st.s - 16 && G.v > 3 : prevS > st.s + 16 && G.s <= st.s + 16 && G.v > 3;
    if (passed && !G.served.has(st.name) && !st._missed) {
      st._missed = true;
      G.score = Math.max(0, G.score - 60);
      notify(`Attention : ${st.name} n'a pas ete desservie (-60)`);
      $("score").textContent = `Service : ${G.score} pts`;
    }
  }
}

function updatePoi(prevS) {
  for (let i = 0; i < S.segments.length; i++) {
    if (i === G.lastPoi) continue;
    const seg = S.segments[i];
    const s0 = Math.min(seg.s0, seg.s1), s1 = Math.max(seg.s0, seg.s1);
    if (G.s >= s0 && G.s <= s1 && !(prevS >= s0 && prevS <= s1)) {
      G.lastPoi = i;
      const label = seg.name || (seg.type === "bridge" ? "Viaduc" : "Tunnel");
      notify(seg.type === "bridge" ? `${label} : ouvrage d'art de la ligne` : `${label}`);
    }
  }
}

function updateHud(grade) {
  $("spd").textContent = Math.round(G.v * 3.6);
  $("thrBar").firstElementChild.style.width = G.thr * 100 + "%";
  $("brkBar").firstElementChild.style.width = G.brk * 100 + "%";
  const per = Math.round(grade * 1000);
  $("grade").textContent = `Rampe ${per} permille - ${G.dir === 1 ? "vers Martigny" : "vers Le Fayet"}`;
  if (G.nextStop) {
    const d = Math.abs(G.nextStop.s - G.s);
    $("next").children[1].textContent = G.nextStop.name;
    $("next").children[2].textContent = `${Math.round(d / 10) * 10} m - ${G.nextStop.user ? "gare creee par vous" : G.nextStop.major === 2 ? "gare principale" : G.nextStop.major === 1 ? "gare" : "arret facultatif"}`;
  } else {
    $("next").children[1].textContent = "Terminus";
    $("next").children[2].textContent = "Fin de la ligne";
  }
  const lp = S.loops.find((l) => Math.abs(G.s - (l.s0 + l.s1) / 2) < 500);
  if (lp) {
    $("msg").textContent = `Aiguillage ${lp.st.name} : ${lp.state ? "voie d'evitement" : "voie principale"} - [G] pour basculer`;
    $("msg").style.opacity = 1;
  }
}

const mmCtx = $("minimap").querySelector("canvas").getContext("2d");
function updateMinimap() {
  const c = mmCtx, W = c.canvas.width, H = c.canvas.height;
  c.clearRect(0, 0, W, H);
  c.fillStyle = "#0d1e30";
  c.fillRect(0, 0, W, H);
  let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
  for (const p of S.track) {
    minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon); maxLon = Math.max(maxLon, p.lon);
  }
  const px = (lat, lon) => [
    20 + ((lon - minLon) / (maxLon - minLon)) * (W - 40),
    H - 20 - ((lat - minLat) / (maxLat - minLat)) * (H - 40),
  ];
  c.strokeStyle = "#e50051";
  c.lineWidth = 3;
  c.beginPath();
  S.track.forEach((p, i) => {
    const xy = px(p.lat, p.lon);
    if (i === 0) c.moveTo(xy[0], xy[1]); else c.lineTo(xy[0], xy[1]);
  });
  c.stroke();
  for (const st of S.stops) {
    const xy = px(st.lat, st.lon);
    c.fillStyle = st.user ? "#ffd166" : st.major === 2 ? "#8fd0ff" : "#cfe3f5";
    c.beginPath();
    c.arc(xy[0], xy[1], st.user ? 5 : 3.5, 0, 7);
    c.fill();
    if (st.major === 2 || st.user) {
      c.fillStyle = "#eaf2fa";
      c.font = "11px sans-serif";
      c.fillText(st.name, xy[0] + 6, xy[1] + 3);
    }
  }
  const idx = idxAt(G.s);
  const tp = S.track[Math.min(idx, S.track.length - 1)];
  const txy = px(tp.lat, tp.lon);
  c.fillStyle = "#4fc06a";
  c.beginPath();
  c.arc(txy[0], txy[1], 6, 0, 7);
  c.fill();
  c.fillStyle = "rgba(230,240,250,0.75)";
  c.font = "12px sans-serif";
  c.fillText("(c) OpenStreetMap", W - 140, H - 6);
}

function updateCamera() {
  const base = posAt(G.s);
  const ahead = posAt(Math.max(0, Math.min(S.total, G.s + G.dir * 12)));
  const tan = ahead.clone().sub(base).normalize();
  if (G.cam === "cab") {
    const eye = base.clone().addScaledVector(tan, G.dir * 6).add(new THREE.Vector3(0, 3.4, 0));
    camera.position.copy(eye);
    camera.lookAt(eye.clone().addScaledVector(tan, G.dir * 30).add(new THREE.Vector3(0, 1.2, 0)));
  } else {
    const cp = base.clone().addScaledVector(tan, -G.dir * G.camDist);
    cp.y = base.y + Math.sin(G.camPitch) * G.camDist;
    const idx = idxAt(G.s);
    const gh = S.samples[idx].y;
    cp.y = Math.max(cp.y, gh + 4);
    camera.position.lerp(cp, 0.12);
    camera.lookAt(base.clone().add(new THREE.Vector3(0, 2.5, 0)));
  }
}

function terminus() {
  G.v = 0;
  notify("Terminus : service termine !");
  flash(`Score final : ${G.score} pts`);
}

const sel = { station: 0, dir: "up", rame: "z850", cars: 3 };
function fillMenu() {
  const stDiv = $("stations");
  stDiv.innerHTML = "";
  S.stops.forEach((st, i) => {
    const chip = document.createElement("div");
    chip.className = "chip" + (i === sel.station ? " sel" : "");
    chip.textContent = st.name + (st.user ? " *" : "");
    chip.onclick = () => { sel.station = i; fillMenu(); };
    stDiv.appendChild(chip);
  });
  const rDiv = $("rame");
  rDiv.innerHTML = "";
  Object.keys(RAMES).forEach((k) => {
    const R = RAMES[k];
    const chip = document.createElement("div");
    chip.className = "chip" + (k === sel.rame ? " sel" : "");
    chip.innerHTML = `<b>${R.nom}</b><br><small>${R.annee} - ${R.desc}</small>`;
    chip.onclick = () => { sel.rame = k; fillMenu(); };
    rDiv.appendChild(chip);
  });
  const cDiv = $("cars");
  cDiv.innerHTML = "";
  [1, 2, 3, 4].forEach((n) => {
    const chip = document.createElement("div");
    chip.className = "chip" + (n === sel.cars ? " sel" : "");
    chip.textContent = n === 1 ? "1 caisse" : `${n} caisses`;
    chip.onclick = () => { sel.cars = n; fillMenu(); };
    cDiv.appendChild(chip);
  });
}
const dirChips = document.querySelectorAll("#dir .chip");
dirChips.forEach((chip) => {
  chip.onclick = () => {
    dirChips.forEach((c) => c.classList.remove("sel"));
    chip.classList.add("sel");
    sel.dir = chip.dataset.v;
  };
});
$("reset").onclick = () => {
  localStorage.removeItem("mbx-stations");
  for (const st of [...S.stops]) {
    if (st.user && st.visual) scene.remove(st.visual);
  }
  S.stops = S.stops.filter((x) => !x.user);
  fillMenu();
  flash("Gares personnalisees supprimees");
};
$("go").onclick = startGame;

function startGame() {
  $("menu").classList.add("hidden");
  $("hud").style.display = "block";
  const st = S.stops[sel.station];
  G.s = st.s;
  G.dir = sel.dir === "up" ? 1 : -1;
  G.rame = sel.rame;
  G.nCars = sel.cars;
  G.v = 0; G.thr = 0; G.brk = 0;
  G.score = 0; G.served.clear(); G.finished = false; G.lastPoi = -1;
  S.stops.forEach((x) => (x._missed = false));
  if (G.train) scene.remove(G.train);
  G.train = buildTrain(G.rame, G.nCars);
  G.on = true;
  flash(`Depart de ${st.name} - ${sel.dir === "up" ? "direction Martigny" : "direction Saint-Gervais-Le Fayet"}`);
  notify("Bonne route sur le Mont-Blanc Express !");
}
function backToMenu() {
  G.on = false;
  $("hud").style.display = "none";
  $("menu").classList.remove("hidden");
  fillMenu();
}

(async function boot() {
  $("loading").classList.remove("hidden");
  progress(5, "Trace OpenStreetMap (relations SNCF + TMR)...");
  const ok = await loadTrack();
  progress(25, ok ? `Trace recu : ${S.track.length} points` : "Hors-ligne : trace simplifie integre");
  await loadStops();
  progress(28, `Gares chargees : ${S.stops.length}`);
  initScene();
  buildSamples();
  await loadTiles();
  await ensureElevation();
  progress(71, "Imagerie satellite (Esri World Imagery)...");
  bakeElevation();
  await loadSatellite();
  buildTerrain();
  progress(79, "Forets (OSM natural=wood / landuse=forest)...");
  await loadForests();
  progress(85, "Voie, ballast et traverses...");
  buildTrack();
  buildStructures();
  buildStops();
  restoreUserStations();
  progress(91, "Forets 3D...");
  buildTrees();
  progress(100, "Pret !");
  fillMenu();
  setTimeout(() => $("loading").classList.add("hidden"), 500);
  requestAnimationFrame(animate);
})();
