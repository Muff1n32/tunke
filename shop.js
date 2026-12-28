// Spaß-Shop: Karton, Versand, Auswahl. Beim Auswählen geht nur eine E-Mail an den Seiteninhaber. Alle Preise in Cent.
const PREIS = 50, FREI = 5000, MAX = 300;
// [bis Stück, Preis, Versandart]: Postpreise ab 1.1.2027, Gewicht mit rund 30 g pro Päckchen geschätzt
const VERSAND = [[20, 310, 'Warensendung'], [50, 619, 'Paket bis 2 kg'], [99, 769, 'Paket bis 5 kg'], [Infinity, 0, 'Paket gratis']];
// Öffentlicher Schlüssel von web3forms.com, dahinter steckt die E-Mail-Adresse des Seiteninhabers. Leer = es geht keine E-Mail raus.
const MAIL_KEY = '47041fe3-64f4-4b34-8ef1-d29f514284d2';
const SORTEN = ['Süß-Sauer', 'Curry'];

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const euro = c => (c / 100).toLocaleString('de-DE', {minimumFractionDigits: 2}) + ' €';
const FELDER = ['name', 'ort'];
const feld = n => $('#f-' + n);

let karton = []; // Reihenfolge der Päckchen: 0 = Süß-Sauer, 1 = Curry
const beiKarton = []; // die 3D-Szene hört hier mit
const zahl = t => t === undefined ? karton.length : karton.filter(x => x === t).length;
const versandStufe = n => VERSAND.find(s => n <= s[0]);
const rechne = () => {
  const n = zahl(), ware = n * PREIS, versand = !n || ware >= FREI ? 0 : versandStufe(n)[1];
  return {n, ware, versand, gesamt: ware + versand};
};

function setze(neu) {
  karton = neu.filter(t => t === 0 || t === 1).slice(0, MAX);
  zeige(); beiKarton.forEach(f => f());
}
function plus(typ) { setze([...karton, typ]); }
function minus(typ) { const i = karton.lastIndexOf(typ); if (i >= 0) setze(karton.filter((_, k) => k !== i)); }
function mix(n) { const start = zahl(0) > zahl(1) ? 1 : 0; setze([...karton, ...Array.from({length: n}, (_, i) => (i + start) % 2)]); }

$$('.wahl').forEach(w => {
  const t = +w.dataset.typ;
  w.innerHTML = `<button aria-label="Ein ${SORTEN[t]} weniger">–</button><output>0</output><button aria-label="Ein ${SORTEN[t]} mehr">+</button>`;
  w.children[0].onclick = () => minus(t);
  w.children[2].onclick = () => plus(t);
});
$$('[data-mix]').forEach(b => b.onclick = () => mix(+b.dataset.mix));
$('[data-leer]').onclick = () => setze([]);

// Halbkreis vom Deckel als Anzeige: 50 Punkte, einer pro Euro
const bogen = $('.bogen svg');
bogen.innerHTML = Array.from({length: 50}, (_, i) => {
  const a = Math.PI * (1 - i / 49);
  return `<circle cx="${(200 + 188 * Math.cos(a)).toFixed(1)}" cy="${(12 + 188 * Math.sin(a)).toFixed(1)}" r="4.4"/>`;
}).join('');
$('#stufen').innerHTML = VERSAND.map(([bis, preis], i) => {
  const von = i ? VERSAND[i - 1][0] + 1 : 1;
  return `<div class="stufe" style="--w:${preis ? preis / 7.69 : 3}%"><span>${bis === Infinity ? 'ab ' + von : von + ' bis ' + bis} Karten</span><span>${preis ? euro(preis) : 'gratis'}</span><i></i></div>`;
}).join('');

function zeige() {
  const r = rechne(), rest = FREI - r.ware, anteil = Math.min(1, r.ware / FREI);
  $$('[data-anzahl]').forEach(e => e.textContent = r.n);
  $$('.wahl').forEach(w => {
    const n = zahl(+w.dataset.typ);
    w.children[1].textContent = n; w.children[0].disabled = !n; w.children[2].disabled = r.n >= MAX;
  });
  $$('[data-mix]').forEach(b => b.disabled = r.n >= MAX);
  $('[data-ware]').textContent = euro(r.ware);
  $('[data-hinweis]').textContent = !r.n ? 'Noch leer. Tipp auf + oder nimm einen Mix.'
    : r.n >= MAX ? `Mehr als ${MAX} Karten gehen nicht auf einmal.`
    : rest > 0 ? `Noch ${euro(rest)} bis zum Gratisversand` : 'Der Versand ist gratis.';
  $('.strecke').style.setProperty('--voll', Math.max(1, Math.round(anteil * 50) * 2) + '%');
  $('.strecke').classList.toggle('leer', !r.n);
  [...bogen.children].forEach((c, i) => c.setAttribute('fill', i < Math.round(anteil * 50) ? '#c4161c' : '#2b0b0538'));
  $('[data-rest]').textContent = rest > 0 ? euro(rest) : 'Gratis';
  $('[data-restwort]').textContent = rest > 0 ? 'fehlen noch bis zum Gratisversand' : 'Der Versand geht auf uns.';
  const stufe = r.n ? VERSAND.indexOf(versandStufe(r.n)) : -1;
  $$('.stufe').forEach((e, i) => e.classList.toggle('jetzt', i === stufe));
  $('#summe').innerHTML = SORTEN.map((s, t) => zahl(t) ? `<dt>${zahl(t)} × Papierkarte ${s}</dt><dd>${euro(zahl(t) * PREIS)}</dd>` : '').join('')
    + (r.n ? `<dt>Versand</dt><dd>${r.versand ? euro(r.versand) : 'gratis'}</dd>` : '')
    + `<dt class="ges">Gesamt</dt><dd class="ges">${euro(r.gesamt)}</dd>`;
  etikett();
}
function etikett() {
  const v = n => feld(n).value.trim(), l = (n, t) => $(`[data-l=${n}]`).textContent = t, n = zahl();
  l('name', v('name') || 'Dip-Fan');
  l('ort', v('ort') || 'Irgendwo');
  l('stueck', n + (n === 1 ? ' Papierkarte' : ' Papierkarten')); l('art', n ? versandStufe(n)[2].replace(' gratis', '') : '');
}

// Auswahl abschicken: Übersicht im Browser und eine E-Mail an den Seiteninhaber
let zuletzt = '';
async function schicke(name, ort, r) {
  const auswahl = SORTEN.map((s, t) => `${zahl(t)} × Papierkarte ${s}`).join(', '), neu = [name, ort, auswahl].join('|');
  const sag = (titel, text) => { $('#d-titel').textContent = titel; $('#post').textContent = text; };
  if (!MAIL_KEY) return sag('Vorschau', 'Hier geht noch keine E-Mail raus.');
  if (neu === zuletzt) return; // dieselbe Auswahl nicht doppelt schicken
  zuletzt = neu; sag('Einen Moment …', 'Deine Auswahl wird gerade verschickt.');
  try {
    const a = await fetch('https://api.web3forms.com/submit', {
      method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'},
      body: JSON.stringify({access_key: MAIL_KEY, subject: `Tunke: ${name} hat ${r.n} ${r.n === 1 ? 'Papierkarte' : 'Papierkarten'} ausgewählt`, from_name: 'Tunke Papierkarten', Name: name, Ort: ort, Auswahl: auswahl, Gesamt: euro(r.gesamt), Hinweis: 'Papierkarten, keine Soße. Nur eine Auswahl, noch kein Kauf.'}), signal: AbortSignal.timeout?.(15000)
    });
    if (!a.ok || !(await a.json()).success) throw 0;
    sag('Das hat geklappt', 'Der Seiteninhaber wurde über deine Auswahl benachrichtigt.');
  } catch { zuletzt = ''; sag('Das hat nicht geklappt', 'Der Seiteninhaber wurde nicht benachrichtigt. Versuch es gleich noch einmal.'); }
}
$('#formular').addEventListener('input', etikett);
$('#formular').addEventListener('submit', e => {
  e.preventDefault();
  const r = rechne();
  $('#fehler').textContent = r.n ? '' : 'Dein Karton ist noch leer.';
  if (!r.n) return;
  const name = feld('name').value.trim() || 'Dip-Fan', ort = feld('ort').value.trim() || 'Irgendwo';
  $('#mail').textContent = `Für: ${name} aus ${ort}\n\n`
    + SORTEN.map((s, t) => zahl(t) ? `${zahl(t)} × Papierkarte ${s}: ${euro(zahl(t) * PREIS)}\n` : '').join('')
    + `Versand: ${r.versand ? euro(r.versand) : 'gratis'}\nZusammen: ${euro(r.gesamt)}`;
  $('#fertig').showModal();
  schicke(name, ort, r);
});
// Links auf die AGB klappen sie gleich auf
$$('a[href="#agb"]').forEach(a => a.addEventListener('click', () => $('#agb').open = true));
$('#zu').onclick = () => $('#fertig').close();

// Karton und Eingaben überstehen nur ein Update der Vorschau in Claude
function los(d) {
  const k = d?.karton;
  FELDER.forEach(n => { if (d?.felder?.[n]) feld(n).value = d.felder[n]; });
  setze([...(k || '')].map(Number));
}
los();
const hot = window.claude?.hot;
if (hot?.snapshot) hot.snapshot(() => ({karton: karton.join(''), felder: Object.fromEntries(FELDER.map(n => [n, feld(n).value]))}));
if (hot?.ready) hot.ready(d => { if (d && d.felder) los(d); }); else if (hot?.data?.felder) los(hot.data);
