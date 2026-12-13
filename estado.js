// El estado de Florecer y las reglas que lo mantienen coherente.
// ?demo enseña un ejemplo sin tocar tus datos; ?hoy=2027-01-27 hace como si fuera ese día (para probar).
import { semanaDe, semanaDeClave, semanaSiguiente, fechaISO } from './fechas.js';
import { cargar, guardar, estadoVacio, pedirPersistencia } from './datos.js';

const params = new URLSearchParams(location.search);

export const S = {
  estado: estadoVacio(),
  DEMO: params.has('demo'),
  // Si no se pudieron leer los datos, no se guarda nada: un estado vacío los pisaría.
  sinLeer: false,
};

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

export function hoy() {
  const forzado = params.get('hoy');
  if (forzado && /^\d{4}-\d{2}-\d{2}$/.test(forzado)) {
    const [a, m, d] = forzado.split('-').map(Number);
    return new Date(a, m - 1, d);
  }
  return new Date();
}

export const semanaHoy = () => semanaDe(hoy());

/** Los datos de una semana; si no existen, un objeto vacío que aún no se guarda. */
export function datosDe(clave) {
  return S.estado.semanas[clave] ?? {};
}

export function escribir(clave) {
  return (S.estado.semanas[clave] ??= {});
}

/** Una semana tiene revisión empezada si hay algo de la revisión, aunque no esté completada. */
export function tieneBorrador(d) {
  return !d.revisada && Boolean(d.tipo || d.orgullo || d.mejorar);
}

// ── Guardar, con deshacer ──
let deshacer = null;
let temporizador = null;
const repintores = [];

/** Lo que hay que repintar después de cada cambio (la pantalla visible). */
export function alCambiar(fn) {
  repintores.push(fn);
}

export async function persistir() {
  if (S.DEMO || S.sinLeer) return;
  try {
    await guardar(S.estado);
  } catch {
    avisar('No se ha podido guardar en este dispositivo');
  }
}

// Si se guarda un campo de texto porque Vero ha tocado un botón (el campo pierde el foco),
// repintar en ese instante sustituiría el botón y el toque se perdería. Mientras el dedo
// está abajo, el repintado espera a que termine el toque.
let dedoAbajo = false;
let repintarDespues = false;
document.addEventListener('pointerdown', () => { dedoAbajo = true; }, true);
const soltar = () => {
  dedoAbajo = false;
  if (!repintarDespues) return;
  repintarDespues = false;
  setTimeout(repintar, 0); // después del click que va detrás
};
document.addEventListener('pointerup', soltar, true);
document.addEventListener('pointercancel', soltar, true);

export function repintar() {
  if (dedoAbajo) {
    repintarDespues = true;
    return;
  }
  repintores.forEach((fn) => fn());
}

export function cambiar(mensaje, fn) {
  const antes = JSON.stringify(S.estado);
  fn(S.estado);
  persistir();
  repintar();
  if (mensaje) {
    deshacer = () => { S.estado = JSON.parse(antes); persistir(); repintar(); };
    avisar(mensaje, true);
  } else if (deshacer) {
    // Deshacer devolvería también lo que acabas de cambiar: se retira.
    deshacer = null;
    $('#aviso').hidden = true;
  }
}

/** Para cambios que viven fuera del estado (como una foto): Vero puede deshacerlos igual. */
export function ofrecerDeshacer(mensaje, fn) {
  deshacer = fn;
  avisar(mensaje, true);
}

export function avisar(texto, conDeshacer = false) {
  if (S.sinLeer) return; // el aviso de que no se guarda nada se queda fijo
  $('#aviso-texto').textContent = texto;
  $('#deshacer').hidden = !conDeshacer;
  $('#aviso').hidden = false;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { $('#aviso').hidden = true; deshacer = null; }, 5000);
}

$('#deshacer').addEventListener('click', () => {
  deshacer?.();
  deshacer = null;
  $('#aviso').hidden = true;
});

export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ── Reglas de la revisión ──

/**
 * Lo que se escribe en la revisión de una semana mueve otras cosas:
 * - «¿De qué me siento orgullosa?» es un logro de esa semana (uno solo: editar no duplica).
 * - «¿Qué quiero mejorar?» es el foco de la semana siguiente, salvo que Vero ya lo haya
 *   cambiado a mano allí (entonces manda lo suyo). Si pospuso el foco y luego escribe
 *   en «qué quiero mejorar», gana lo que escribe: es lo último que ha decidido.
 */
export function sincronizarRevision(estado, clave) {
  const d = estado.semanas[clave] ?? {};
  const s = semanaDeClave(clave);

  const orgullo = (d.orgullo ?? '').trim();
  const i = estado.logros.findIndex((l) => l.semana === clave);
  if (orgullo && i >= 0) estado.logros[i].texto = orgullo;
  else if (orgullo) estado.logros.push({ id: `sem-${clave}`, texto: orgullo, fecha: fechaISO(s.domingo), semana: clave });
  else if (i >= 0) estado.logros.splice(i, 1);

  const siguiente = semanaSiguiente(s).clave;
  const foco = estado.semanas[siguiente]?.foco;
  const mejorar = (d.mejorar ?? '').trim();
  const esDeAqui = !foco || foco.origen === clave;
  if (!esDeAqui) return;
  // Lo escrito en «qué quiero mejorar» manda; sin texto, se quita (salvo si era el foco pospuesto)
  if (mejorar) (estado.semanas[siguiente] ??= {}).foco = { texto: mejorar, origen: clave };
  else if (foco && !foco.pospuesto) delete estado.semanas[siguiente].foco;
}

/** Al editar o borrar un logro que viene de una revisión, la revisión se actualiza también. */
export function logroARevision(estado, logro, texto) {
  if (!logro.semana) return;
  const d = estado.semanas[logro.semana];
  if (d) d.orgullo = texto;
}

// ── Arranque ──
export async function iniciar(ejemplo) {
  try {
    S.estado = S.DEMO ? ejemplo() : await cargar();
  } catch {
    avisar('No se han podido leer tus datos. Cierra Florecer y vuelve a abrirla: lo que apuntes ahora no se guardará.');
    clearTimeout(temporizador);
    S.sinLeer = true;
  }
  if (!S.DEMO) pedirPersistencia();
}
