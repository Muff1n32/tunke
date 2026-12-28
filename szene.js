// 3D-Bühne: ein Canvas hinter dem Text, gesteuert über den Scrollstand p (0 bis 5).
(async () => {
const T = THREE, buehne = $('#buehne'), klebt = $('#klebt'), canvas = $('#bild'), kopf = $('#kopf');
const ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
const ROT = '#c4161c', ORANGE = '#f58a07', WEISS = '#ffffff';
const klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const teil = (p, a, b) => klemm((p - a) / (b - a));
const weich = t => t * t * (3 - 2 * t);
const misch = (a, b, t) => a + (b - a) * t;

let r;
try { r = new T.WebGLRenderer({canvas, alpha: true, antialias: true, powerPreference: 'high-performance'}); } catch { r = null; }
await Promise.race([Promise.all(['600 40px "Barlow Condensed"', '700 40px "Barlow Condensed"'].map(f => document.fonts.load(f, 'SÜß'))), new Promise(f => setTimeout(f, 2500))]);

const szene = new T.Scene(), kamera = new T.PerspectiveCamera(26, 1, 5, 600);
const NEIGUNG = 38 * Math.PI / 180, TAN = Math.tan(13 * Math.PI / 180);
const HOCH = new T.Vector3(0, Math.cos(NEIGUNG), -Math.sin(NEIGUNG)), HER = new T.Vector3(0, Math.sin(NEIGUNG), Math.cos(NEIGUNG));
szene.add(kamera);

// ---------- Formen ----------
// Umriss mit vier runden Ecken; Reihenfolge: hinten rechts, hinten links, vorn links (Aufreißecke), vorn rechts
function umriss(b, t, radien, bogen = 7, kante = 7) {
  const P = [], ecken = [[1, -1, 0], [-1, -1, 1], [-1, 1, 2], [1, 1, 3]];
  const E = ecken.map(([sx, sz, k]) => {
    const rr = radien[k], cx = sx * (b / 2 - rr), cz = sz * (t / 2 - rr), a0 = [0, .5, 1, 1.5][k] * Math.PI;
    return Array.from({length: bogen + 1}, (_, i) => { const a = a0 + i / bogen * Math.PI / 2; return [cx + rr * Math.cos(a), cz - rr * Math.sin(a)]; });
  });
  E.forEach((e, k) => {
    P.push(...e); const a = e[bogen], n = E[(k + 1) % 4][0];
    for (let i = 1; i < kante; i++) P.push([misch(a[0], n[0], i / kante), misch(a[1], n[1], i / kante)]);
  });
  return P;
}
function loft(ringe, deckelt) { // ringe: [[ [x,z]... ], y]
  const n = ringe[0][0].length, pos = [], idx = [];
  ringe.forEach(([P, y]) => P.forEach(([x, z]) => pos.push(x, y, z)));
  for (let i = 0; i < ringe.length - 1; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, a = i * n + j, b = i * n + k; idx.push(a, b, a + n, b, b + n, a + n);
  }
  if (deckelt) { const m = pos.length / 3; pos.push(0, ringe[0][1], 0); for (let j = 0; j < n; j++) idx.push(m, (j + 1) % n, j); }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const RAND = umriss(5, 6, [1.45, 1.45, .22, 1.45]), M = (b, t, rr) => umriss(b, t, [rr, rr, rr, rr]);
const becherG = loft([[M(2.9, 3.9, 1), -1.25], [M(3.25, 4.25, 1.1), -1.17], [M(3.5, 4.5, 1.15), -.92], [M(4.1, 5.1, 1.2), 1.02], [M(4.2, 5.2, 1.22), 1.15], [M(4.32, 5.32, 1.25), 1.19], [RAND, 1.19], [RAND, 1.1]], true);
// Fläche aus Ringen (Deckel, Soße); u/v aus der Lage
function flaeche(P, ringe, hoehe) {
  const n = P.length, pos = [0, hoehe(0, 0, 0), 0], uv = [.5, .5], idx = [];
  for (let i = 1; i <= ringe; i++) { const s = i / ringe; P.forEach(([x, z]) => { pos.push(x * s, hoehe(x * s, z * s, s), z * s); uv.push(x * s / 5 + .5, .5 - z * s / 6); }); }
  for (let j = 0; j < n; j++) idx.push(0, 1 + j, 1 + (j + 1) % n);
  for (let i = 0; i < ringe - 1; i++) for (let j = 0; j < n; j++) { const a = 1 + i * n + j, b = 1 + i * n + (j + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Folie: am Rand flach, innen leicht eingesunken mit Falten wie beim Original
const folie = (x, z, s) => {
  const innen = klemm((1 - Math.max(Math.abs(x) / 2.05, Math.abs(z) / 2.55)) * 4);
  return 1.23 - innen * (.07 + .03 * Math.sin(x * 4.2 + z * .8) * klemm((Math.abs(z) - .8) / 1.4) + .02 * Math.sin(z * 2.6 + x * 1.3));
};
const deckelRand = RAND.map(([x, z]) => [x * .992, z * .992]);
const deckelG = flaeche(deckelRand, 9, folie);

function deckelBild(namen, farbe, innen) {
  const c = document.createElement('canvas'); c.width = 1000; c.height = 1200; const x = c.getContext('2d');
  x.fillStyle = farbe; x.fillRect(0, 0, 1000, 1200);
  x.fillStyle = innen; x.beginPath(); x.roundRect(92, 92, 816, 1016, 235); x.fill();
  x.fillStyle = 'rgba(255,255,255,.93)'; x.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
    const y = 150 + i * 330; x.font = '600 96px "Barlow Condensed","Arial Narrow",sans-serif';
    const oben = y + (3 - namen.length) * 42;
    namen.forEach((n, k) => x.fillText(n, 205, oben + 62 + k * 88));
    for (let k = 0; k <= 12; k++) { x.beginPath(); x.arc(400 + k * 20, y - 6, 5, 0, 7); x.fill(); }
    for (let k = 1; k < 19; k++) { const a = Math.PI * k / 19; x.beginPath(); x.arc(520 + 120 * Math.cos(a), y - 6 + 140 * Math.sin(a), 5, 0, 7); x.fill(); }
    x.font = '600 50px "Barlow Condensed","Arial Narrow",sans-serif'; x.fillText('Vor dem Öffnen schütteln!', 610, y + 208);
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const pappeBild = (() => {
  const c = document.createElement('canvas'); c.width = 1400; c.height = 300; const x = c.getContext('2d');
  x.fillStyle = '#d8a869'; x.fillRect(0, 0, 1400, 300); x.fillStyle = '#2b0b05';
  x.font = '700 190px "Barlow Condensed","Arial Narrow",sans-serif'; x.fillText('Tunke', 330, 212);
  for (let k = 0; k <= 9; k++) { x.beginPath(); x.arc(100 + k * 20, 82, 6, 0, 7); x.fill(); }
  for (let k = 1; k < 14; k++) { const a = Math.PI * k / 14; x.beginPath(); x.arc(190 + 90 * Math.cos(a), 82 + 110 * Math.sin(a), 6, 0, 7); x.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
})();

// ---------- Material und Licht ----------
const matBecher = new T.MeshStandardMaterial({color: '#efeae8', roughness: .42, envMapIntensity: .8, side: T.DoubleSide});
const matDeckel = [['SÜß', 'SAUER', 'DIP'], ['CURRY', 'DIP']].map((n, i) => new T.MeshStandardMaterial({map: deckelBild(n, [ '#d3191f', '#f78c06' ][i], ['#ac1016', '#d96a02'][i]), roughness: .34, envMapIntensity: .42}));
const matFolie = new T.MeshStandardMaterial({color: '#dcd8d6', roughness: .3, metalness: .75, side: T.BackSide});
const matSosse = ['#a62703', '#b06d06'].map(c => new T.MeshPhysicalMaterial({color: c, roughness: .16, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .8}));
if (r) {
  const u = new T.Scene(); u.background = new T.Color('#c9c4c2');
  const lampe = (x, y, z, w, h, s) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: new T.Color(s, s, s), side: T.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); u.add(m); };
  lampe(-6, 9, 2, 7, 5, 7); lampe(8, 6, -4, 3, 8, 5); lampe(0, 5, -9, 12, 2, 4);
  const pm = new T.PMREMGenerator(r); szene.environment = pm.fromScene(u, .03).texture; pm.dispose();
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
}
const licht = new T.DirectionalLight('#fff6ea', 1.9), LICHT = new T.Vector3(-20, 46, 14);
licht.castShadow = true; licht.shadow.mapSize.set(2048, 2048); licht.shadow.radius = 5; licht.shadow.bias = -.0006; licht.shadow.normalBias = .05;
Object.assign(licht.shadow.camera, {left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 120});
szene.add(licht, licht.target);

const wurf = m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
function boden(farbe, deck) { const g = new T.PlaneGeometry(160, 120); g.rotateX(-Math.PI / 2); g.translate(0, 0, 60); const m = new T.Mesh(g, new T.ShadowMaterial({color: farbe, opacity: deck})); m.receiveShadow = true; return m; }

// Haufen aus vielen Päckchen: ein Becher-Mesh und je Sorte ein Deckel-Mesh
function haufen(max) {
  const becher = wurf(new T.InstancedMesh(becherG, matBecher, max)), deckel = matDeckel.map(m => wurf(new T.InstancedMesh(deckelG, m, max)));
  return {teile: [becher, ...deckel], fuelle(liste) { // liste: [{typ, m}]
    const z = [0, 0]; liste.forEach((e, i) => { becher.setMatrixAt(i, e.m); deckel[e.typ].setMatrixAt(z[e.typ]++, e.m); });
    becher.count = liste.length; deckel.forEach((d, t) => d.count = z[t]); [becher, ...deckel].forEach(m => m.instanceMatrix.needsUpdate = true);
  }};
}

// ---------- Einstieg: vorab berechneter Fall ----------
const start = new T.Group(), startBoden = boden('#7a2600', .5), startHaufen = haufen(13);
start.add(startBoden, ...startHaufen.teile); szene.add(start);
const roh = new Int16Array(Uint8Array.from(atob(FALL), c => c.charCodeAt(0)).buffer), ANZ = 13, BILDER = roh.length / 7 / ANZ, HELD = 8;
const v1 = new T.Vector3(), v2 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), EINS = new T.Vector3(1, 1, 1);
function lies(bild, i, v, q) { const o = (bild * ANZ + i) * 7; v.set(roh[o], roh[o + 1], roh[o + 2]).divideScalar(300); q.set(roh[o + 3], roh[o + 4], roh[o + 5], roh[o + 6]).normalize(); }
function fallBild(f, ohneHeld) {
  const a = Math.min(BILDER - 1, Math.floor(f)), b = Math.min(BILDER - 1, a + 1), t = klemm(f - a), L = [];
  for (let i = 0; i < ANZ; i++) { if (ohneHeld && i === HELD) continue; lies(a, i, v1, q1); lies(b, i, v2, q2); L.push({typ: i % 2, m: new T.Matrix4().compose(v1.lerp(v2, t), q1.slerp(q2, t), EINS)}); }
  startHaufen.fuelle(L);
}

// ---------- Schaupäckchen mit Aufreißdeckel ----------
const ECKE = [-2.44, 2.94], RI = [.64, -.768]; // Richtung von der spitzen Ecke zur Gegenecke
function schau(typ) {
  const g = new T.Group(), dg = flaeche(deckelRand, 26, folie), ur = dg.attributes.position.array.slice();
  const becher = new T.Mesh(becherG, matBecher), sosse = new T.Mesh(flaeche(M(4, 5, 1.15), 16, (x, z, s) => .72 + (.07 * Math.sin(x * 2.1 + z * .9) + .05 * Math.sin(z * 2.7 - x * .8)) * (1 - s ** 4) + .1 * s ** 14), matSosse[typ]);
  const oben = new T.Mesh(dg, matDeckel[typ]), unten = new T.Mesh(dg, matFolie);
  [becher, sosse, oben, unten].forEach(m => { m.frustumCulled = false; g.add(m); }); becher.castShadow = oben.castShadow = true;
  let alt = -1; g.visible = false; kamera.add(g);
  return {g, zieh(t) { // t: 0 zu, 1 weit offen
    if (Math.abs(t - alt) < .0004) return; alt = t;
    const p = dg.attributes.position.array, R = .85 + .5 * t, f = t * 6.1;
    for (let i = 0; i < p.length; i += 3) {
      const x = ur[i], y = ur[i + 1], z = ur[i + 2], u = (x - ECKE[0]) * RI[0] + (z - ECKE[1]) * RI[1];
      if (u >= f) { p[i] = x; p[i + 1] = y; p[i + 2] = z; continue; }
      const w = (f - u) / R, W = Math.PI * 1.08; let nu, h;
      if (w < W) { nu = f - R * Math.sin(w); h = R * (1 - Math.cos(w)); }
      else { const s = (w - W) * R; nu = f - R * Math.sin(W) - s * Math.cos(W); h = R * (1 - Math.cos(W)) + s * Math.sin(W) ; }
      p[i] = x + (nu - u) * RI[0]; p[i + 1] = y + h + .01; p[i + 2] = z + (nu - u) * RI[1];
    }
    dg.attributes.position.needsUpdate = true; dg.computeVertexNormals();
  }};
}
const pack = [schau(0), schau(1)];

// ---------- Karton ----------
const kiste = new T.Group(), kisteBoden = boden('#2b0b05', .3), kisteHaufen = haufen(100);
kisteBoden.position.z = -60; kiste.add(kisteBoden, ...kisteHaufen.teile); szene.add(kiste);
{
  const B = 27, H = 14, V = 5.8, TI = 26, d = .45, m = new T.MeshStandardMaterial({color: '#d8a869', roughness: .9});
  const innen = m.clone(); innen.color.set('#c2925a');
  const q = (b, h, t, x, y, z, mm = m) => { const k = wurf(new T.Mesh(new T.BoxGeometry(b, h, t), mm)); k.position.set(x, y, z); kiste.add(k); };
  q(B, .3, TI, 0, .15, 0, innen); q(B + 2 * d, H, d, 0, H / 2, -TI / 2 - d / 2, innen);
  const vorn = new T.MeshStandardMaterial({map: pappeBild, roughness: .9, envMapIntensity: 1.3}); q(B + 2 * d, V, d, 0, V / 2, TI / 2 + d / 2, [m, m, m, m, vorn, innen]);
  const s = new T.Shape([[-TI / 2, 0], [TI / 2, 0], [TI / 2, V], [TI / 2 - 7, V], [-TI / 2 + 4, H], [-TI / 2, H]].map(a => new T.Vector2(...a)));
  for (const x of [-B / 2 - d, B / 2]) { const g = new T.ExtrudeGeometry(s, {depth: d, bevelEnabled: false}); g.rotateY(-Math.PI / 2); g.translate(d, 0, 0); const w = wurf(new T.Mesh(g, m)); g.scale(1, 1, 1); w.position.x = x; kiste.add(w); }
}
const zufall = i => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5; return s - Math.floor(s); };
const platz = i => { const e = Math.floor(i / 20), k = i % 20; return new T.Vector3((k % 5 - 2) * 5.32 + (zufall(i) - .5) * .2, 1.56 + e * 2.58, (Math.floor(k / 5) - 1.5) * 6.35 + (zufall(i + 200) - .5) * .2); };
let inKiste = [], kisteBis = 0, kisteAlt = false;
function packeKiste(alleNeu) {
  const n = karton.length, ab = n ? Math.floor((n - 1) / 100) * 100 : 0, sicht = karton.slice(ab), jetzt = performance.now();
  if (inKiste.ab !== ab || alleNeu) inKiste = [];
  // gleiche Anfangsreihe bleibt liegen, Neues fällt von oben
  let gleich = 0; while (gleich < inKiste.length && gleich < sicht.length && inKiste[gleich].typ === sicht[gleich]) gleich++;
  const kuerzer = sicht.length < inKiste.length, takt = Math.min(70, 1300 / Math.max(1, sicht.length - gleich));
  inKiste = sicht.map((typ, i) => i < gleich ? inKiste[i] : {typ, ort: platz(i), t0: ruhig || kuerzer ? -1e9 : jetzt + (i - gleich) * takt, dreh: (zufall(i + 50) - .5) * .1, i});
  inKiste.ab = ab; kisteBis = jetzt + 2600; kisteAlt = false; weiter();
}
const eul = new T.Euler();
function maleKiste(jetzt) {
  kisteHaufen.fuelle(inKiste.map(e => {
    const t = (jetzt - e.t0) / 1000, F = .62; let y = 0, k = 0;
    if (t < F) { const h = 1 - Math.max(0, t / F) ** 2; y = h * 34; k = h * 1.1; if (t <= 0) y = 90; }
    else if (t < F + .26) { const s = (t - F) / .26; y = 4 * s * (1 - s) * 1.1; k = .12 * (1 - s); }
    eul.set(k * (zufall(e.i + 9) - .5) * 2, e.dreh + k * .5, k * (zufall(e.i + 19) - .5) * 2);
    return {typ: e.typ, m: new T.Matrix4().compose(v1.copy(e.ort).setY(e.ort.y + y), q1.setFromEuler(eul), EINS)};
  }));
}

// ---------- Ansicht ----------
let B = 1, H = 1, quer = false, pZiel = 0, p = 0, fallStart = 0, fallFertig = false, stoss = 0, laeuft = false;
const sicht = {start: {}, kiste: {}};
function stelle(o, halbH, x, y) { // Ursprung der Szene liegt bei (x|y) im Bild, 0..1
  const halbB = halbH * B / H; o.halb = halbH;
  o.ziel = HOCH.clone().multiplyScalar((y - .5) * 2 * halbH); o.ziel.x = -(x - .5) * 2 * halbB; o.d = halbH / TAN;
}
function bodenPunkt(o, y) { // z-Wert, bei dem der Boden im Bild auf Höhe y liegt
  const ny = 1 - 2 * y, dir = HOCH.clone().multiplyScalar(ny * TAN).sub(HER), k = o.ziel.clone().addScaledVector(HER, o.d);
  return k.z - dir.z * k.y / dir.y;
}
const NAHT = .46;
let nahtKiste = .2;
function groesse() {
  B = klebt.clientWidth; H = klebt.clientHeight; quer = B >= H;
  if (r) { r.setPixelRatio(Math.min(devicePixelRatio || 1, B < 700 ? 2 : 1.75)); r.setSize(B, H, false); }
  kamera.aspect = B / H; kamera.updateProjectionMatrix();
  const sh = $('#vorn').clientHeight / H; // sichtbarer Teil, wenn die Handy-Leiste da ist
  stelle(sicht.start, quer ? Math.max(13.4, 19 * H / B) : Math.max(17, (H / B < 1.85 ? 12.6 : 10.6) * H / B), quer ? .7 : .5, quer ? .68 : (H / B < 1.85 ? .655 : .65) * sh);
  const oben = 64 + Math.min(B * .12, H * .08), unten = H * sh - $('#s-karton .feld').offsetHeight - 24;
  nahtKiste = quer ? .24 : (oben + 10) / H;
  if (quer) stelle(sicht.kiste, Math.max(20.5, 34 * H / B), .31, .63);
  else { const hoehe = Math.max(120, unten - oben); stelle(sicht.kiste, Math.max(16.4 * H / B, 30 * H / hoehe / 2), .5, (oben + hoehe * .66) / H); }
  startBoden.position.z = bodenPunkt(sicht.start, NAHT);
  kisteBoden.position.z = bodenPunkt(sicht.kiste, nahtKiste);
  miss(); p = pZiel; weiter();
}
function miss() {
  const weg = buehne.offsetHeight - H, s = scrollY - buehne.offsetTop; pZiel = klemm(s / weg) * 5;
  const nach = s > weg + H - 60; kopf.classList.toggle('frei', !nach); if (nach) kopf.classList.remove('hell'); miss.nach = nach;
}
const zeigSzene = (id, a, dy = 0) => { const e = $(id); e.style.opacity = a; e.classList.toggle('an', a > .5); e.style.visibility = a > .01 ? 'visible' : 'hidden'; e.style.transform = dy ? `translateY(${dy}px)` : ''; };

const qs = new T.Quaternion(), qx = new T.Quaternion(), qy = new T.Quaternion(), qz = new T.Quaternion(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
function schaupose(k, lok, jetzt) { // lok: 0 Ankunft, 0..1 schütteln, 1..2 aufziehen
  const D = 60, hH = D * TAN, hB = hH * B / H, o = pack[k], sh = $('#vorn').clientHeight / H;
  const gr = quer ? Math.min(hB * .72 / 5, hH * 1.12 / 6) : Math.min(hB * 2 * .58 / 5, hH * 2 * .4 / 6);
  const schuettel = ruhig ? 0 : Math.sin(klemm(lok) * Math.PI) * Math.sin(lok * 34) + stoss * Math.sin(jetzt / 28), auf = weich(klemm(lok - 1));
  o.zieh(auf * .74);
  v2.set(quer ? hB * .42 : schuettel * .3, quer ? schuettel * .5 : hH * (1 - 2 * .335 * sh), -D);
  qx.setFromAxisAngle(X, misch(1.32, .98, auf)); qy.setFromAxisAngle(Y, misch(.28, -.32, klemm(lok / 2)) * (k ? -1 : 1) + (k ? .1 : 0)); qz.setFromAxisAngle(Z, schuettel * .2 + (k ? .06 : -.06));
  qs.copy(qz).multiply(qx).multiply(qy);
  return {gr, D, hH};
}
function zeichne(jetzt) {
  // Phasen
  const flug = weich(teil(p, .15, .92)), w1 = weich(teil(p, 2.05, 2.7)), w2 = weich(teil(p, 3.75, 4.45));
  const inStart = p < 1, inKarton = p > 3.7, s = inKarton ? sicht.kiste : sicht.start;
  start.visible = inStart; kiste.visible = inKarton;
  kamera.position.copy(s.ziel).addScaledVector(HER, s.d); kamera.quaternion.setFromAxisAngle(X, -NEIGUNG); kamera.updateMatrixWorld(true);
  const weg = inKarton ? -(1 - w2) * s.halb * 3.4 : -flug * s.halb * 2;
  start.position.copy(HOCH).multiplyScalar(weg); kiste.position.copy(start.position);
  licht.target.position.copy(start.position); licht.position.copy(start.position).add(LICHT);

  // Hintergrund: eine Naht zwischen zwei Farben zieht sich durch alle Szenen
  let oben = ROT, unten = ORANGE, naht = 1;
  if (inStart) { v1.set(0, 0, startBoden.position.z).add(start.position).project(kamera); naht = (1 - v1.y) / 2; }
  else if (p < 3.7) naht = 1 - w1;
  else { oben = ORANGE; unten = WEISS; v1.set(0, 0, kisteBoden.position.z).add(kiste.position).project(kamera); naht = (1 - v1.y) / 2; }
  klebt.style.setProperty('--oben', oben); klebt.style.setProperty('--unten', unten); klebt.style.setProperty('--naht', (klemm(naht) * 100).toFixed(2) + '%');
  if (!miss.nach) kopf.classList.toggle('hell', p < 3.7 && naht * H > 30);

  // Fall am Anfang
  if (inStart) {
    let f = fallFertig ? BILDER - 1 : (jetzt - fallStart) / 1000 * 30;
    if (f >= BILDER - 1 || p > .16) { f = BILDER - 1; fallFertig = true; }
    fallBild(f, p > .15);
  }
  // Süß-Sauer: fliegt aus dem Haufen nach vorn, geht später nach oben raus
  const a = pack[0].g, b = pack[1].g; a.visible = p > .15 && p < 2.7; b.visible = p > 2.05 && p < 4.45;
  if (a.visible) {
    const {gr, hH} = schaupose(0, teil(p, .92, 1.25) + teil(p, 1.22, 1.9), jetzt), t = flug;
    lies(BILDER - 1, HELD, v1, q1); v1.applyMatrix4(kamera.matrixWorldInverse); q1.premultiply(q2.copy(kamera.quaternion).invert());
    a.position.lerpVectors(v1, v2, t); a.position.y += w1 * hH * 2.4; a.position.z += Math.sin(t * Math.PI) * 6;
    a.quaternion.slerpQuaternions(q1, qs, t); a.scale.setScalar(misch(1, gr, t));
  }
  if (b.visible) {
    const {gr, hH} = schaupose(1, teil(p, 2.7, 2.98) + teil(p, 2.95, 3.62), jetzt);
    b.position.copy(v2); b.position.y += (w1 - 1) * hH * 2.2 + w2 * hH * 2.6; b.quaternion.copy(qs); b.scale.setScalar(gr);
  }
  if (inKarton) { if (kisteAlt && p > 4.25) packeKiste(true); maleKiste(jetzt); }

  zeigSzene('#s-start', 1 - teil(p, .1, .42), -teil(p, .1, .42) * 60);
  zeigSzene('#s-0', teil(p, .7, .95) * (1 - teil(p, 2.05, 2.25)), (1 - teil(p, .7, .95)) * 40 - teil(p, 2.05, 2.25) * 60);
  zeigSzene('#s-1', teil(p, 2.5, 2.72) * (1 - teil(p, 3.75, 3.95)), (1 - teil(p, 2.5, 2.72)) * 40 - teil(p, 3.75, 3.95) * 60);
  zeigSzene('#s-karton', teil(p, 4.25, 4.5), (1 - teil(p, 4.25, 4.5)) * 40);
  if (r) { r.shadowMap.needsUpdate = inStart || inKarton; r.render(szene, kamera); }
}
// Es wird nur gezeichnet, solange sich etwas bewegt
function bild(jetzt) {
  const d = pZiel - p; p = ruhig || Math.abs(d) < .0008 ? pZiel : p + d * .22; stoss = stoss < .02 ? 0 : stoss * .93;
  zeichne(jetzt);
  laeuft = p !== pZiel || stoss > 0 || (!fallFertig && p < 1) || (p > 3.7 && jetzt < kisteBis);
  if (laeuft) requestAnimationFrame(bild);
}
function weiter() { if (!laeuft) { laeuft = true; requestAnimationFrame(bild); } }

beiKarton.push(() => { if (p > 4.25) packeKiste(); else kisteAlt = true; });
kisteAlt = true;
addEventListener('scroll', () => { const v = pZiel, n = miss.nach; miss(); if (v !== pZiel || n !== miss.nach) weiter(); }, {passive: true});
klebt.addEventListener('click', e => { if (!e.target.closest('button,a') && !ruhig && a01()) { stoss = 1; weiter(); } });
const a01 = () => (p > .9 && p < 2.05) || (p > 2.7 && p < 3.75);
new ResizeObserver(groesse).observe(klebt);
fallStart = performance.now() + 250; fallFertig = ruhig; groesse();
window.tunke = {zeige(q, t = 0) { pZiel = p = q; fallFertig = t < 0; fallStart = performance.now() - Math.max(0, t) * 1000; laeuft = true; zeichne(performance.now()); laeuft = false; }};
})();
