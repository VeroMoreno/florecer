// Copias de seguridad: un .json que Vero guarda donde quiera y recupera en otro iPhone.
// Las fotos y los cuidados de salud solo van si ella lo marca.
import { fechaISO, fechaLarga } from './fechas.js';
import { normalizar, guardar, todasLasFotos, guardarFoto, borrarFoto } from './datos.js';
import { S, hoy } from './estado.js';

const blobADataURL = (blob) => new Promise((ok, ko) => {
  const r = new FileReader();
  r.onload = () => ok(r.result);
  r.onerror = () => ko(r.error);
  r.readAsDataURL(blob);
});

const dataURLABlob = async (url) => (await fetch(url)).blob();

function sinSalud(estado) {
  const copia = structuredClone(estado);
  copia.tratamientos = [];
  for (const d of Object.values(copia.semanas)) {
    delete d.salud;
    delete d.notasSalud;
  }
  return copia;
}

export async function crearCopia({ fotos, salud }) {
  const datos = salud ? S.estado : sinSalud(S.estado);
  const contenido = {
    app: 'florecer',
    version: S.estado.version,
    fecha: fechaISO(hoy()),
    incluye: { fotos: Boolean(fotos), salud: Boolean(salud) },
    datos,
  };
  if (fotos) {
    contenido.fotos = {};
    for (const [mes, blob] of await todasLasFotos()) contenido.fotos[mes] = await blobADataURL(blob);
  }
  const nombre = `florecer-copia-${contenido.fecha}.json`;
  const fichero = new File([JSON.stringify(contenido)], nombre, { type: 'application/json' });
  // En el iPhone, compartir deja elegir «Guardar en Archivos»; si no se puede, se descarga.
  if (navigator.canShare?.({ files: [fichero] })) {
    try {
      await navigator.share({ files: [fichero], title: nombre });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  descargar(fichero, nombre);
}

export function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Lee y comprueba una copia. Devuelve { contenido, descripcion } o lanza un error con mensaje para Vero. */
export async function leerCopia(fichero) {
  let contenido;
  try {
    contenido = JSON.parse(await fichero.text());
  } catch {
    throw new Error('Ese fichero no es una copia de Florecer.');
  }
  const esObjeto = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
  if (!esObjeto(contenido) || contenido.app !== 'florecer' || !esObjeto(contenido.datos) || !esObjeto(contenido.datos.semanas)) {
    throw new Error('Ese fichero no es una copia de Florecer.');
  }
  if (typeof contenido.fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(contenido.fecha)) delete contenido.fecha;
  if (contenido.fotos !== undefined && !esObjeto(contenido.fotos)) delete contenido.fotos;
  const partes = [contenido.incluye?.fotos && 'con fotos', contenido.incluye?.salud && 'con tus cuidados de salud'].filter(Boolean);
  const cuando = contenido.fecha ? `del ${fechaLarga(contenido.fecha, 0)}` : 'sin fecha';
  return {
    contenido,
    descripcion: `Esta copia es ${cuando}${partes.length ? `, ${partes.join(' y ')}` : ''}. Sustituirá lo que tienes ahora en este iPhone.` +
      (contenido.incluye?.salud ? '' : ' Tus cuidados de salud actuales se conservan.') +
      (contenido.incluye?.fotos ? '' : ' Tus fotos actuales se conservan.'),
  };
}

/** Sustituye los datos por los de la copia. Devuelve los datos de antes, para poder deshacer. */
export async function recuperarCopia(contenido) {
  const actual = S.estado;
  await guardar(actual, 'antes-de-recuperar');
  const nuevo = normalizar(contenido.datos);

  // Si la copia no trae salud, se conserva la de ahora
  if (!contenido.incluye?.salud) {
    nuevo.tratamientos = actual.tratamientos;
    for (const [clave, d] of Object.entries(actual.semanas)) {
      if (!d.salud && !d.notasSalud) continue;
      const destino = (nuevo.semanas[clave] ??= {});
      if (d.salud) destino.salud = d.salud;
      if (d.notasSalud) destino.notasSalud = d.notasSalud;
    }
  }

  // Fotos: si la copia las trae, sustituyen a las de ahora; si no, se quedan las actuales
  const fotosAhora = await todasLasFotos();
  if (contenido.incluye?.fotos && contenido.fotos) {
    // Primero se leen todas: si alguna falla, no se ha tocado nada todavía
    const nuevas = [];
    for (const [mes, url] of Object.entries(contenido.fotos)) nuevas.push([mes, await dataURLABlob(url)]);
    for (const [mes] of fotosAhora) await borrarFoto(mes);
    for (const [mes, blob] of nuevas) await guardarFoto(mes, blob);
  }
  const conFoto = new Set((await todasLasFotos()).map(([mes]) => mes));
  for (const [mes, d] of Object.entries(nuevo.meses)) {
    if (!conFoto.has(mes)) delete d.foto;
  }
  for (const mes of conFoto) (nuevo.meses[mes] ??= {}).foto = true;

  S.estado = nuevo;
  await guardar(nuevo);
  return actual;
}
