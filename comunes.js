// Piezas que se usan en varias pantallas: hábitos, mente, chips y la ventana de áreas.
// Se repintan enteras en cada cambio: solo llevan botones, nunca campos de texto,
// así que repintarlas no le quita el cursor a nadie.
import { semanaDe, semanaDeClave, mesDe } from './fechas.js';
import { HABITOS, ESCALA, SEGUIMIENTO, areasDe } from './datos.js';
import { S, $, datosDe, escribir, cambiar } from './estado.js';
import { icono } from './iconos.js';

/** Crea un elemento: el('button', { class: 'x', onclick }, 'texto', otroNodo). */
export function el(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...hijos.flat().filter((h) => h !== null && h !== undefined && h !== false));
  return e;
}

export const ico = (nombre, clase) => el('span', { class: 'ico-caja', html: icono(nombre, clase), 'aria-hidden': 'true' });

/**
 * La semana a la que pertenece un logro: la de su revisión o, si es suelto, la de su fecha.
 * Así un logro del 1 de enero de 2027 cuenta en 2026, como su semana (la 53), igual que en el resto de la app.
 */
export function semanaDeLogro(l) {
  if (l.semana) return semanaDeClave(l.semana);
  const [a, m, d] = l.fecha.slice(0, 10).split('-').map(Number);
  return semanaDe(new Date(a, m - 1, d));
}

export const añoDeLogro = (l) => semanaDeLogro(l).año;
export const mesDeLogro = (l) => mesDe(semanaDeLogro(l));

/** «Semana 3», o «Semana 53 de 2026» si es de otro año que el de referencia. */
export function nombreSemana(clave, añoRef) {
  const s = semanaDeClave(clave);
  return s.año === añoRef ? `Semana ${s.n}` : `Semana ${s.n} de ${s.año}`;
}

export function entrenosDelAño(año) {
  return Object.entries(S.estado.semanas)
    .filter(([clave, d]) => clave.startsWith(`${año}-`) && Number.isInteger(d.entreno))
    .reduce((suma, [, d]) => suma + d.entreno, 0);
}

/** Chips de una sola elección. Tocar el elegido lo quita (vuelve a «sin elegir»). */
export function chips(opciones, valor, alElegir, { clase = '', etiqueta } = {}) {
  return el('div', { class: `chips ${clase}`, role: 'group', 'aria-label': etiqueta },
    opciones.map((o) => el('button', {
      type: 'button',
      'aria-pressed': String(valor === o.valor),
      onclick: () => alElegir(valor === o.valor ? null : o.valor),
    }, o.texto)));
}

// ── Hábitos físicos de una semana: entrenamiento y las cuatro barras de 4 tramos ──
export function pintarHabitos(caja, clave, { año } = {}) {
  const d = datosDe(clave);
  const activos = S.estado.ajustes.habitosActivos;
  const filas = [];

  if (activos.entreno) {
    const objetivo = S.estado.ajustes.objetivoEntreno;
    const n = Number.isInteger(d.entreno) ? d.entreno : null;
    const total = año ? entrenosDelAño(año) : 0;
    filas.push(el('div', { class: 'entreno' },
      ico('pesa', 'coral'),
      el('div', { class: 'entreno-texto' },
        el('span', { class: 'nombre' }, 'Entrenamiento'),
        el('span', { class: 'sub' }, `Objetivo: ${objetivo} ${objetivo === 1 ? 'sesión' : 'sesiones'}`)),
      el('span', { class: 'contador' },
        el('button', {
          type: 'button', class: 'paso', disabled: n === null,
          'aria-label': n === 0 ? 'Dejar sin registrar' : 'Una sesión menos',
          onclick: () => {
            const sem = escribir(clave);
            if (sem.entreno > 0) cambiar(null, () => { sem.entreno -= 1; });
            else if (sem.entreno === 0) cambiar('Entrenamiento: sin registrar', () => { delete sem.entreno; });
          },
        }, '−'),
        el('span', { class: `entreno-num${n === null ? ' vacio' : ''}`, 'aria-live': 'polite' }, `${n ?? '–'}/${objetivo}`),
        el('button', {
          type: 'button', class: 'paso', 'aria-label': 'Una sesión más',
          onclick: () => cambiar(null, () => {
            const sem = escribir(clave);
            sem.entreno = (Number.isInteger(sem.entreno) ? sem.entreno : 0) + 1;
          }),
        }, '+'))));
    const barra = el('div', { class: 'barra', 'aria-hidden': 'true' }, el('span'));
    barra.firstChild.style.width = `${Math.min(1, (n ?? 0) / objetivo) * 100}%`;
    filas.push(barra);
    if (total) filas.push(el('p', { class: 'entreno-año' }, `${total} ${total === 1 ? 'sesión' : 'sesiones'} en ${año}`));
  }

  const lista = el('ul', { class: 'filas' }, HABITOS.filter((h) => activos[h.id]).map((h) => {
    const v = d[h.id];
    return el('li', {},
      el('div', { class: 'habito-cab' },
        ico(h.id, 'coral'),
        el('span', { class: 'nombre' }, h.nombre),
        el('span', { class: `valor${v >= 3 ? ' alto' : ''}` }, v ? ESCALA[v - 1] : 'Sin valorar')),
      el('div', { class: 'tramos', role: 'group', 'aria-label': h.pregunta },
        ESCALA.map((texto, i) => el('button', {
          type: 'button',
          class: i < (v ?? 0) ? 'lleno' : '',
          'aria-label': `${h.nombre}: ${texto}`,
          'aria-pressed': String(v === i + 1),
          // Tocar el tramo marcado lo deja sin valorar
          onclick: () => cambiar(null, () => {
            const sem = escribir(clave);
            if (sem[h.id] === i + 1) delete sem[h.id];
            else sem[h.id] = i + 1;
          }),
        }, el('span')))));
  }));
  if (!lista.children.length && !filas.length) {
    filas.push(el('p', { class: 'sub' }, 'No tienes hábitos activos. Puedes activarlos en Ajustes.'));
  }
  if (!filas.length) lista.classList.add('sin-borde');
  caja.replaceChildren(...filas, lista);
}

/** Escala del 0 al 10 en fila. Tocar el número marcado lo quita. */
export function escala10(valor, alElegir, etiqueta) {
  return el('div', { class: 'escala10', role: 'group', 'aria-label': etiqueta },
    Array.from({ length: 11 }, (_, i) => el('button', {
      type: 'button',
      'aria-pressed': String(valor === i),
      onclick: () => alElegir(valor === i ? null : i),
    }, String(i))));
}

/** Bienestar mental de una semana. */
export function pintarMente(caja, clave, { recordarUltima = false } = {}) {
  const d = datosDe(clave);
  const m = Number.isInteger(d.mente) ? d.mente : null;
  let sub = '¿Cómo me he sentido esta semana?';
  if (m === null && recordarUltima) {
    const ultima = Object.keys(S.estado.semanas)
      .filter((k) => k < clave && Number.isInteger(S.estado.semanas[k].mente)).sort().pop();
    if (ultima) sub = `Última valoración: ${S.estado.semanas[ultima].mente}/10 · ${nombreSemana(ultima, semanaDeClave(clave).año)}`;
  }
  caja.replaceChildren(
    el('div', { class: 'mente-cab' },
      ico('mente', 'violeta'),
      el('span', { class: 'mente-texto' },
        el('span', { class: 'nombre' }, 'Bienestar mental',
          el('button', { type: 'button', class: 'info', 'aria-label': 'Lo que estoy trabajando', onclick: abrirAreas }, ico('info'))),
        el('span', { class: 'sub' }, sub)),
      el('span', { class: 'mente-num' }, m !== null ? `${m}/10` : '')),
    escala10(m, (v) => cambiar(null, () => {
      const sem = escribir(clave);
      if (v === null) delete sem.mente;
      else sem.mente = v;
    }), '¿Cómo me he sentido mentalmente esta semana? De 0, mente saturada, a 10, mente tranquila'),
    el('div', { class: 'extremos' }, el('span', {}, 'Mente saturada'), el('span', {}, 'Mente tranquila')));
}

// ── Ventana de las áreas mentales: se escriben y se leen en el mismo sitio ──
export function abrirAreas() {
  const areas = areasDe(S.estado);
  $('#va-areas').replaceChildren(...areas.map((a, i) => {
    const titulo = el('input', {
      class: 'en-linea titulo', maxlength: 40, enterkeyhint: 'next',
      placeholder: i === 0 ? 'Por ejemplo: soltar lo que no aporta' : 'Área', 'aria-label': `Área ${i + 1}`,
    });
    const texto = el('input', {
      class: 'en-linea texto', maxlength: 120, enterkeyhint: 'done',
      placeholder: i === 0 ? 'Qué quiero trabajar en ella' : 'Qué quiero trabajar',
      'aria-label': `Qué quiero trabajar en el área ${i + 1}`,
    });
    titulo.value = a.titulo;
    texto.value = a.texto;
    // Intro pasa al campo siguiente (o cierra el teclado), sin cerrar la ventana
    for (const input of [titulo, texto]) {
      input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const campos = [...$('#va-areas').querySelectorAll('input')];
        const siguiente = campos[campos.indexOf(input) + 1];
        if (siguiente) siguiente.focus();
        else input.blur();
      });
    }
    for (const [input, campo] of [[titulo, 'titulo'], [texto, 'texto']]) {
      input.addEventListener('change', () => cambiar(null, (e) => {
        const todas = areasDe(e);
        todas[i][campo] = input.value.trim();
        e.areas = todas;
      }));
    }
    return el('li', {}, titulo, texto);
  }));
  $('#ventana-areas .pista').hidden = areas.some((a) => a.titulo);
  $('#ventana-areas').showModal();
}

/** Ajusta la altura de un textarea a su contenido. */
export function ajustarAlto(t) {
  t.style.height = 'auto';
  if (t.scrollHeight) t.style.height = `${t.scrollHeight}px`; // oculto mide 0: se deja en auto
}

/**
 * Un campo de texto que se guarda solo al salir de él (o con Intro si es de una línea).
 * Mientras se escribe, los repintados no lo tocan.
 */
export function campoTexto(campo, { leer, guardar, unaLinea = true }) {
  campo.addEventListener('input', () => ajustarAlto(campo));
  if (unaLinea) {
    campo.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); campo.blur(); }
    });
  }
  campo.addEventListener('blur', () => {
    const texto = unaLinea ? campo.value.replace(/\s+/g, ' ').trim() : campo.value.trim();
    if (texto !== (leer() ?? '')) guardar(texto);
  });
  return {
    sincronizar() {
      if (document.activeElement === campo) return;
      campo.value = leer() ?? '';
      ajustarAlto(campo);
    },
  };
}

// ── Cuidados de salud de una semana: fuera de cualquier puntuación ──
export function tratamientosActivos() {
  return S.estado.tratamientos.filter((t) => t.activo);
}

// Las notas son campos de texto: la lista se construye una vez por semana y luego solo se
// actualizan los chips, para no quitarle el cursor a una nota mientras se escribe.
export function pintarSalud(caja, clave) {
  const activos = tratamientosActivos();
  const firma = `${clave}|${activos.map((t) => `${t.id}:${t.nombre}:${t.pauta ?? ''}`).join(',')}`;
  if (caja.dataset.firma !== firma) {
    caja.dataset.firma = firma;
    caja.replaceChildren(...activos.map((t) => {
      const nota = el('input', {
        class: 'en-linea nota', maxlength: 120, enterkeyhint: 'done',
        placeholder: 'Nota (opcional)', 'aria-label': `Nota sobre ${t.nombre}`,
      });
      nota.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); nota.blur(); } });
      nota.addEventListener('change', () => cambiar(null, () => {
        const sem = escribir(clave);
        sem.notasSalud ??= {};
        const texto = nota.value.trim();
        if (texto) sem.notasSalud[t.id] = texto;
        else delete sem.notasSalud[t.id];
      }));
      return el('div', { class: 'cuidado', 'data-id': t.id },
        el('div', { class: 'cuidado-cab' },
          el('span', { class: 'nombre' }, t.nombre),
          t.pauta ? el('span', { class: 'sub' }, t.pauta) : null),
        el('div', { class: 'cuidado-chips' }),
        nota);
    }));
  }
  const d = datosDe(clave);
  for (const t of activos) {
    const fila = caja.querySelector(`[data-id="${CSS.escape(t.id)}"]`);
    const valor = d.salud?.[t.id] ?? null;
    fila.querySelector('.cuidado-chips').replaceChildren(
      chips(SEGUIMIENTO.map((texto, i) => ({ valor: i + 1, texto })), valor, (v) => cambiar(null, () => {
        const sem = escribir(clave);
        sem.salud ??= {};
        if (v === null) delete sem.salud[t.id];
        else sem.salud[t.id] = v;
      }), { clase: 'neutros', etiqueta: `${t.nombre} esta semana` }));
    const nota = fila.querySelector('.nota');
    if (document.activeElement !== nota) nota.value = d.notasSalud?.[t.id] ?? '';
  }
}

// ── Selector de año: ‹ 2027 › ──
export function selectorAño(caja, año, min, max, alCambiar) {
  caja.replaceChildren(
    el('button', { type: 'button', class: 'paso', disabled: año <= min, 'aria-label': 'Año anterior', onclick: () => alCambiar(año - 1) }, '‹'),
    el('span', { class: 'año', 'aria-live': 'polite' }, String(año)),
    el('button', { type: 'button', class: 'paso', disabled: año >= max, 'aria-label': 'Año siguiente', onclick: () => alCambiar(año + 1) }, '›'));
}

/** El primer año con algo guardado (o el actual). */
export function primerAño(actual) {
  const años = [
    ...Object.keys(S.estado.semanas).map((k) => Number(k.slice(0, 4))),
    ...Object.keys(S.estado.meses).map((k) => Number(k.slice(0, 4))),
    ...S.estado.logros.map((l) => semanaDeLogro(l).año),
    ...Object.keys(S.estado.fases).map(Number),
  ].filter(Number.isFinite);
  return Math.min(actual, ...años);
}
