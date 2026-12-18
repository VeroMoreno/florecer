// Todo vive en el propio iPhone, en IndexedDB: sin cuentas, sin servidor, sin red.
// El estado es un único objeto JSON (cabe de sobra); las fotos van aparte, en «fotos».
//
// Regla de oro: un dato que no está es «sin registrar», nunca un cero.
// En cada semana, un hábito vale null (o falta) hasta que Vero lo valora.

const BD = 'florecer';
const VERSION_BD = 1;
const VERSION_DATOS = 1;

export const HABITOS = [
  { id: 'agua', nombre: 'Hidratación', pregunta: '¿He bebido suficiente agua habitualmente?' },
  { id: 'alimentacion', nombre: 'Alimentación', pregunta: '¿Me he nutrido bien y de manera suficiente?' },
  { id: 'cuidado', nombre: 'Cuidado personal', pregunta: '¿Me he dedicado tiempo y atención a mí misma?' },
  { id: 'descanso', nombre: 'Descanso', pregunta: '¿Cómo de descansada me he sentido?' },
];

/** La escala de los cuatro hábitos: 1 a 4. Sin valorar es null. */
export const ESCALA = ['Poco', 'Regular', 'Bien', 'Muy bien'];

export const TIPOS_SEMANA = [
  { id: 'buena', nombre: 'Buena' },
  { id: 'normal', nombre: 'Normal' },
  { id: 'dificil', nombre: 'Difícil' },
  { id: 'supervivencia', nombre: 'Supervivencia' },
];

/** Cómo ha ido un cuidado de salud esa semana. No puntúa en ningún sitio. */
export const SEGUIMIENTO = ['Lo he seguido', 'A medias', 'No'];

export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export function estadoVacio() {
  return {
    version: VERSION_DATOS,
    ajustes: {
      nombre: '',
      objetivoEntreno: 2,
      // entreno y los cuatro hábitos; desactivar no borra el histórico
      habitosActivos: Object.fromEntries(['entreno', ...HABITOS.map((h) => h.id)].map((id) => [id, true])),
      recordatorio: { dia: 5, hora: '20:30' },
      // la semana cuyo «¿quieres cerrar la semana pasada?» ya quitó Vero
      avisoQuitado: null,
    },
    // «2027-S04»: { entreno, agua, alimentacion, cuidado, descanso, mente, foco,
    //               tipo, orgullo, mejorar, revisada, salud: { id: 1|2|3 }, notasSalud: { id: texto } }
    // foco: { texto, origen? } | { sinFoco: true }
    semanas: {},
    // «2027-01»: { confianza, foto: true }; la foto en el almacén «fotos» con la misma clave
    meses: {},
    // { id, texto, fecha: 'AAAA-MM-DD', semana? } — semana es la clave si viene de una revisión
    logros: [],
    // por año: [{ titulo, texto }] × 4 trimestres; los escribe Vero
    fases: {},
    // las áreas mentales que quiere tener presentes: [{ titulo, texto }] × 5
    areas: [],
    // cuidados de salud que configura ella: { id, nombre, pauta, activo }
    tratamientos: [],
  };
}

export const NUM_AREAS = 5;

/** Las cuatro fases de un año, vacías hasta que Vero las escriba. */
export function fasesDe(estado, año) {
  const guardadas = Array.isArray(estado.fases[año]) ? estado.fases[año] : [];
  return Array.from({ length: 4 }, (_, t) => ({ titulo: '', texto: '', ...guardadas[t] }));
}

/** Las cinco áreas mentales, vacías hasta que Vero las escriba. */
export function areasDe(estado) {
  return Array.from({ length: NUM_AREAS }, (_, i) => ({ titulo: '', texto: '', ...estado.areas[i] }));
}

function abrir() {
  return new Promise((ok, ko) => {
    const pet = indexedDB.open(BD, VERSION_BD);
    pet.onupgradeneeded = () => {
      pet.result.createObjectStore('estado');
      pet.result.createObjectStore('fotos');
    };
    pet.onsuccess = () => ok(pet.result);
    pet.onerror = () => ko(pet.error);
  });
}

let bd = null;

async function almacen(nombre, modo) {
  bd ??= await abrir();
  return bd.transaction(nombre, modo).objectStore(nombre);
}

function esperar(pet) {
  return new Promise((ok, ko) => {
    pet.onsuccess = () => ok(pet.result);
    pet.onerror = () => ko(pet.error);
  });
}

const objeto = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const esObjeto = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
const texto = (x) => typeof x === 'string';

/** Deja en una semana solo campos con el tipo esperado. */
function limpiarSemana(d) {
  const r = {};
  const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  if (entero(d.entreno, 0, 99)) r.entreno = d.entreno;
  for (const h of HABITOS) if (entero(d[h.id], 1, 4)) r[h.id] = d[h.id];
  // Escala del 1 al 10 desde dic 2026 (antes 0-10): un 0 antiguo pasa a 1, el extremo más bajo
  if (entero(d.mente, 0, 10)) r.mente = Math.max(1, d.mente);
  if (TIPOS_SEMANA.some((t) => t.id === d.tipo)) r.tipo = d.tipo;
  for (const k of ['orgullo', 'mejorar']) if (texto(d[k]) && d[k].trim()) r[k] = d[k];
  if (d.revisada === true) r.revisada = true;
  if (esObjeto(d.foco) && (texto(d.foco.texto) || d.foco.sinFoco === true)) {
    r.foco = {};
    if (texto(d.foco.texto)) r.foco.texto = d.foco.texto;
    if (d.foco.sinFoco === true) r.foco.sinFoco = true;
    if (texto(d.foco.origen)) r.foco.origen = d.foco.origen;
    if (d.foco.pospuesto === true) r.foco.pospuesto = true;
  }
  if (esObjeto(d.salud)) r.salud = Object.fromEntries(Object.entries(d.salud).filter(([, v]) => entero(v, 1, 3)));
  if (esObjeto(d.notasSalud)) r.notasSalud = Object.fromEntries(Object.entries(d.notasSalud).filter(([, v]) => texto(v)));
  return r;
}

function limpiarMes(m) {
  const r = {};
  if (Number.isInteger(m.confianza) && m.confianza >= 0 && m.confianza <= 10) r.confianza = Math.max(1, m.confianza);
  if (m.foto === true) r.foto = true;
  return r;
}

/** Solo las entradas con clave válida y valor objeto (una copia rota no debe romper la app). */
function entradas(x, patron) {
  return Object.fromEntries(Object.entries(objeto(x)).filter(([k, v]) => patron.test(k) && esObjeto(v)));
}

/** Completa lo que falte (datos de una versión anterior o de una copia) sin pisar nada. */
export function normalizar(datos) {
  const base = estadoVacio();
  if (!esObjeto(datos)) return base;
  return {
    ...base,
    version: VERSION_DATOS,
    ajustes: {
      ...base.ajustes,
      ...objeto(datos.ajustes),
      habitosActivos: { ...base.ajustes.habitosActivos, ...objeto(datos.ajustes?.habitosActivos) },
      recordatorio: { ...base.ajustes.recordatorio, ...objeto(datos.ajustes?.recordatorio) },
    },
    semanas: Object.fromEntries(Object.entries(entradas(datos.semanas, /^\d{4}-S\d{2}$/)).map(([k, d]) => [k, limpiarSemana(d)])),
    meses: Object.fromEntries(Object.entries(entradas(datos.meses, /^\d{4}-\d{2}$/)).map(([k, m]) => [k, limpiarMes(m)])),
    logros: (Array.isArray(datos.logros) ? datos.logros : []).filter((l) => esObjeto(l) && texto(l.texto) && texto(l.id)
      && texto(l.fecha) && /^\d{4}-\d{2}-\d{2}/.test(l.fecha) && (l.semana === undefined || /^\d{4}-S\d{2}$/.test(l.semana))),
    fases: Object.fromEntries(Object.entries(objeto(datos.fases)).filter(([k, v]) => /^\d{4}$/.test(k) && Array.isArray(v))),
    areas: (Array.isArray(datos.areas) ? datos.areas : []).map((a) => (esObjeto(a) ? a : {})),
    tratamientos: (Array.isArray(datos.tratamientos) ? datos.tratamientos : []).filter((t) => esObjeto(t) && texto(t.id) && texto(t.nombre)),
  };
}

export async function cargar() {
  const datos = await esperar((await almacen('estado', 'readonly')).get('datos'));
  return normalizar(datos);
}

export async function guardar(estado, clave = 'datos') {
  await esperar((await almacen('estado', 'readwrite')).put(estado, clave));
}

// ── Fotos: un Blob por mes, solo en este dispositivo ──
export async function leerFoto(mes) {
  return esperar((await almacen('fotos', 'readonly')).get(mes));
}

export async function guardarFoto(mes, blob) {
  await esperar((await almacen('fotos', 'readwrite')).put(blob, mes));
}

export async function borrarFoto(mes) {
  await esperar((await almacen('fotos', 'readwrite')).delete(mes));
}

export async function todasLasFotos() {
  const tienda = await almacen('fotos', 'readonly');
  const [claves, blobs] = await Promise.all([esperar(tienda.getAllKeys()), esperar(tienda.getAll())]);
  return claves.map((k, i) => [k, blobs[i]]);
}

/** Pide al iPhone que no borre los datos aunque falte espacio. */
export function pedirPersistencia() {
  navigator.storage?.persist?.().catch(() => {});
}
