// Convierte los ficheros oficiales de la DGT (DATEX II, XML) en la lista de radares para la app Aviso Concello.
// Uso: node radares.js radares.json radares.xml zonas.xml
//   radares.xml = radares fijos y de tramo; zonas.xml = tramos de vigilancia intensificada (radar móvil)
const fs = require('fs');
const [, , salida, fichRadares, fichZonas] = process.argv;
const leer = f => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return ''; } };

const todos = (txt, tag) => [...txt.matchAll(new RegExp('<(?:\\w+:)?' + tag + '\\b[^>]*>([^<]*)<', 'g'))].map(m => m[1].trim());
const red = (n, d) => Math.round(n * 10 ** d) / 10 ** d;

const radares = [];
function convertir(xml, esZona) {
  const trozos = xml.split(/id="GUID_/).slice(1); // cada trozo es un radar o una zona
  for (const t of trozos) {
    const id = t.slice(0, t.indexOf('"'));
    const lat = todos(t, 'latitude').map(Number).filter(Number.isFinite);
    const lon = todos(t, 'longitude').map(Number).filter(Number.isFinite);
    if (!lat.length || lat.length !== lon.length) continue;
    const tramo = /Linear/.test(t.slice(0, 600)) || lat.length >= 2 && /segment/.test(t);
    const via = todos(t, 'roadNumber')[0] || todos(t, 'roadName')[0] || '';
    const dist = todos(t, 'referencePointDistance').map(Number).filter(Number.isFinite);
    const r = { i: (esZona ? 'Z_' : '') + id, t: esZona ? 'Z' : (tramo ? 'T' : 'F'), a: red(lat[0], 5), o: red(lon[0], 5), c: via };
    if (dist.length) r.k = red(dist[0] / 1000, 1);
    if ((tramo || esZona) && lat.length >= 2) {
      r.a2 = red(lat[lat.length - 1], 5); r.o2 = red(lon[lon.length - 1], 5);
      if (dist.length >= 2) r.k2 = red(dist[dist.length - 1] / 1000, 1);
    }
    radares.push(r);
  }
}
convertir(leer(fichRadares), false);
convertir(leer(fichZonas), true);

// quita duplicados por id
const vistos = new Set();
const final = radares.filter(r => !vistos.has(r.i) && vistos.add(r.i));

const n = t => final.filter(r => r.t === t).length;
console.log('Radares convertidos: ' + n('F') + ' fijos, ' + n('T') + ' de tramo, ' + n('Z') + ' zonas de vigilancia');

// Si algo ha fallado, NO se publica nada: las apps siguen con la última lista buena
if (n('F') + n('T') < 100) { console.log('ERROR: muy pocos radares. ¿Ha fallado la descarga de la DGT? Se mantiene la lista anterior.'); process.exit(1); }
if (n('Z') === 0) { console.log('ERROR: no hay zonas de vigilancia. ¿Ha fallado la descarga de zonas? Se mantiene la lista anterior.'); process.exit(1); }

const hoy = new Date().toISOString().slice(0, 10);
fs.writeFileSync(salida, JSON.stringify({ fecha: hoy, radares: final }));
console.log('Lista guardada con fecha ' + hoy);
