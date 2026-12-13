// Florecer: arranque y navegación entre pantallas (#/, #/revision/2027-S04, #/roadmap…).
import { semanaDeClave, semanaAnterior, fechaISO, mesDe } from './fechas.js';
import { estadoVacio } from './datos.js';
import { $, $$, semanaHoy, alCambiar, iniciar } from './estado.js';
import { pintarIconos } from './iconos.js';
import * as inicio from './inicio.js';
import * as revision from './revision.js';
import * as roadmap from './roadmap.js';
import * as evolucion from './evolucion.js';
import * as logros from './logros.js';
import * as ajustes from './ajustes.js';

const PANTALLAS = { inicio, revision, roadmap, evolucion, logros, ajustes };
// La pestaña que se ilumina en cada pantalla
const PESTANA = { inicio: 'inicio', revision: 'inicio', ajustes: 'inicio', roadmap: 'roadmap', evolucion: 'evolucion', logros: 'logros' };
let visible = 'inicio';

function ruta() {
  const [, nombre = '', param] = location.hash.split('/');
  if (nombre === 'revision') {
    // Solo semanas que ya han empezado
    if (/^\d{4}-S\d{2}$/.test(param ?? '') && semanaDeClave(param).clave === param && param <= semanaHoy().clave) {
      return { nombre, param };
    }
    return { nombre: 'inicio' };
  }
  return { nombre: PANTALLAS[nombre] ? nombre : 'inicio' };
}

function mostrar() {
  const { nombre, param } = ruta();
  const cambia = nombre !== visible;
  visible = nombre;
  $$('[data-pantalla]').forEach((p) => { p.hidden = p.dataset.pantalla !== nombre; });
  $$('.pestanas a').forEach((a) => {
    if (a.dataset.ir === PESTANA[nombre]) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  $$('dialog[open]').forEach((d) => d.close());
  if (nombre === 'revision') revision.abrir(param);
  else PANTALLAS[nombre].pintar();
  if (cambia && nombre !== 'revision') window.scrollTo(0, 0);
}

// «Volver»: atrás si se llegó desde la app; si no, a Inicio
let navegaciones = 0;
window.addEventListener('hashchange', () => { navegaciones += 1; mostrar(); });
$$('[data-volver]').forEach((b) => b.addEventListener('click', () => {
  if (navegaciones > 0) history.back();
  else location.hash = '#/';
}));

alCambiar(() => PANTALLAS[visible].pintar());

// Tocar fuera de una ventana la cierra
$$('dialog').forEach((dlg) => {
  dlg.addEventListener('click', (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!dentro) dlg.close();
  });
});

// Al volver a la app (otro día, otra semana) se repinta
document.addEventListener('visibilitychange', () => { if (!document.hidden) PANTALLAS[visible].pintar(); });

/** Datos de ejemplo para ?demo: nada personal, y no se guardan. */
function ejemplo() {
  const e = estadoVacio();
  const s = semanaHoy();
  e.ajustes.nombre = 'Vero';
  e.fases[s.año] = [{ titulo: 'Mi primera fase', texto: 'Recuperar rutinas sin prisa.' }];
  e.areas = [{ titulo: 'Un área', texto: 'Lo que quiero trabajar en ella.' }];
  e.tratamientos = [{ id: 't1', nombre: 'Un cuidado de ejemplo', pauta: 'Cada mañana', activo: true }];
  let w = s;
  const tipos = ['normal', 'buena', 'dificil', 'normal', 'supervivencia', 'buena', 'normal', 'normal'];
  for (let i = 1; i <= 8; i++) {
    w = semanaAnterior(w);
    const r = (n) => 1 + ((i * 7 + n) % 4);
    e.semanas[w.clave] = {
      entreno: i % 3, agua: r(1), alimentacion: r(2), cuidado: r(3), descanso: r(0), mente: 4 + (i % 6),
      tipo: tipos[i - 1], revisada: i !== 3,
      orgullo: i % 2 ? 'Salí a caminar aunque estaba cansada.' : 'Pedí ayuda cuando la necesitaba.',
      foco: { texto: 'Beber agua al levantarme.' },
    };
    e.logros.push({ id: `sem-${w.clave}`, texto: e.semanas[w.clave].orgullo, fecha: fechaISO(w.domingo), semana: w.clave });
    e.meses[mesDe(w)] = { confianza: 5 + (i % 4) };
  }
  e.semanas[s.clave] = { entreno: 1, agua: 3, alimentacion: 2, cuidado: 3, foco: { texto: 'Dedicarme un rato a mí cada día.' } };
  return e;
}

pintarIconos();
await iniciar(ejemplo);
mostrar();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // Cuando entra una versión nueva de la app, se recarga una vez para usarla ya
  const habiaVersion = Boolean(navigator.serviceWorker.controller);
  let recargada = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaVersion || recargada) return;
    recargada = true;
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
}
