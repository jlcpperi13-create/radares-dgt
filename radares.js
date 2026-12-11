// Convierte el fichero oficial de radares de la DGT (DATEX II, XML) en un JSON pequeño para la app.
// Uso: node radares.js radares.xml radares.json
const fs = require('fs');
const [, , entrada, salida] = process.argv;

let xml = '';
try { xml = fs.readFileSync(entrada, 'utf8'); } catch (e) { xml = ''; }

const todos = (txt, tag) => [...txt.matchAll(new RegExp('<(?:\\w+:)?' + tag + '\\b[^>]*>([^<]*)<', 'g'))].map(m => m[1].trim());
const red = (n, d) => Math.round(n * 10 ** d) / 10 ** d;

const radares = [];
const trozos = xml.split(/id="GUID_/).slice(1); // cada trozo es un radar
for (const t of trozos) {
  const id = t.slice(0, t.indexOf('"'));
  const lat = todos(t, 'latitude').map(Number).filter(Number.isFinite);
  const lon = todos(t, 'longitude').map(Number).filter(Number.isFinite);
  if (!lat.length || lat.length !== lon.length) continue;
  const tramo = /Linear/.test(t.slice(0, 600)) || lat.length >= 2 && /segment/.test(t);
  const via = todos(t, 'roadNumber')[0] || todos(t, 'roadName')[0] || '';
  const dist = todos(t, 'referencePointDistance').map(Number).filter(Number.isFinite);
  const r = { i: id, t: tramo ? 'T' : 'F', a: red(lat[0], 5), o: red(lon[0], 5), c: via };
  if (dist.length) r.k = red(dist[0] / 1000, 1);
  if (tramo && lat.length >= 2) {
    r.a2 = red(lat[lat.length - 1], 5); r.o2 = red(lon[lon.length - 1], 5);
    if (dist.length >= 2) r.k2 = red(dist[dist.length - 1] / 1000, 1);
  }
  radares.push(r);
}

const vistos = new Set();
const final = radares.filter(r => !vistos.has(r.i) && vistos.add(r.i));
const fijos = final.filter(r => r.t === 'F').length, tramos = final.length - fijos;
console.log('Radares convertidos: ' + final.length + ' (' + fijos + ' fijos, ' + tramos + ' de tramo)');

// Si la DGT ha fallado, NO se publica nada: las apps se quedan con la última lista buena
if (final.length < 100) {
  console.log('AVISO: muy pocos radares. Se mantiene la lista anterior.');
  process.exit(1);
}
const hoy = new Date().toISOString().slice(0, 10);
fs.writeFileSync(salida, JSON.stringify({ fecha: hoy, total: final.length, radares: final }));
