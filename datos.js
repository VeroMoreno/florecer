// Todo vive en el propio iPhone, en IndexedDB: sin cuentas, sin servidor, sin red.
// El estado es un único objeto JSON (cabe de sobra); las fotos irán aparte, en «fotos».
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

export function estadoVacio() {
  return {
    version: VERSION_DATOS,
    ajustes: {
      nombre: '',
      objetivoEntreno: 2,
      habitosActivos: Object.fromEntries(HABITOS.map((h) => [h.id, true])),
    },
    // «2027-S04»: { entreno, agua, alimentacion, cuidado, descanso, mente, foco }
    semanas: {},
    // { id, texto, fecha, semana } — semana es la clave si viene de una revisión
    logros: [],
    // por año: [{ titulo, texto }] × 4 trimestres; los escribe Vero
    fases: {},
    // las áreas mentales que quiere tener presentes: [{ titulo, texto }] × 5
    areas: [],
  };
}

export const NUM_AREAS = 5;

/** Las cuatro fases de un año, vacías hasta que Vero las escriba. */
export function fasesDe(estado, año) {
  return Array.from({ length: 4 }, (_, t) => ({ titulo: '', texto: '', ...estado.fases[año]?.[t] }));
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

async function almacen(modo) {
  bd ??= await abrir();
  return bd.transaction('estado', modo).objectStore('estado');
}

function esperar(pet) {
  return new Promise((ok, ko) => {
    pet.onsuccess = () => ok(pet.result);
    pet.onerror = () => ko(pet.error);
  });
}

/** Completa lo que falte (datos de una versión anterior o de una copia) sin pisar nada. */
export function normalizar(datos) {
  const base = estadoVacio();
  if (!datos || typeof datos !== 'object') return base;
  return {
    ...base,
    ...datos,
    version: VERSION_DATOS,
    ajustes: {
      ...base.ajustes,
      ...datos.ajustes,
      habitosActivos: { ...base.ajustes.habitosActivos, ...datos.ajustes?.habitosActivos },
    },
    semanas: datos.semanas && typeof datos.semanas === 'object' ? datos.semanas : {},
    logros: Array.isArray(datos.logros) ? datos.logros : [],
    fases: datos.fases && typeof datos.fases === 'object' ? datos.fases : {},
    areas: Array.isArray(datos.areas) ? datos.areas : [],
  };
}

export async function cargar() {
  const datos = await esperar((await almacen('readonly')).get('datos'));
  return normalizar(datos);
}

export async function guardar(estado) {
  await esperar((await almacen('readwrite')).put(estado, 'datos'));
}

/** Pide al iPhone que no borre los datos aunque falte espacio. */
export function pedirPersistencia() {
  navigator.storage?.persist?.().catch(() => {});
}
