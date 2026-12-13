// Roadmap: las cuatro fases del año (las escribe Vero) y el histórico de semanas.
import { semanasDe, rango, trimestre, MESES_CORTOS } from './fechas.js';
import { fasesDe, TIPOS_SEMANA } from './datos.js';
import { S, $, semanaHoy, datosDe, cambiar, tieneBorrador } from './estado.js';
import { el, selectorAño, primerAño, campoTexto } from './comunes.js';

let año = null;
let construido = null; // el año cuyas tarjetas de fase están pintadas
let campos = [];

function construirFases() {
  construido = año;
  campos = [];
  $('#rm-fases').replaceChildren(...[0, 1, 2, 3].map((t) => {
    const titulo = el('input', {
      class: 'en-linea fase-titulo', maxlength: 40, enterkeyhint: 'done',
      placeholder: 'Ponle nombre a esta fase', 'aria-label': `Nombre de la fase ${t + 1}`,
    });
    const texto = el('textarea', {
      class: 'en-linea fase-texto', rows: 1, maxlength: 400,
      placeholder: 'Qué quieres cuidar en estos meses', 'aria-label': `Qué quiero cuidar en la fase ${t + 1}`,
    });
    const guardarCampo = (campo) => (valor) => cambiar(null, (e) => {
      const fases = fasesDe(e, año);
      fases[t][campo] = valor;
      e.fases[año] = fases;
    });
    campos.push(campoTexto(titulo, { leer: () => fasesDe(S.estado, año)[t].titulo, guardar: guardarCampo('titulo') }));
    campos.push(campoTexto(texto, { unaLinea: false, leer: () => fasesDe(S.estado, año)[t].texto, guardar: guardarCampo('texto') }));
    return el('div', { class: 'tarjeta fase-tarjeta', 'data-t': t },
      el('span', { class: 'etiqueta' }, `Fase ${t + 1} · ${MESES_CORTOS[t * 3]} – ${MESES_CORTOS[t * 3 + 2]}`),
      titulo, texto);
  }));
}

function pintarSemanas() {
  const actual = semanaHoy();
  const tipo = Object.fromEntries(TIPOS_SEMANA.map((t) => [t.id, t.nombre]));
  // Las semanas con algo apuntado y la actual, de la más reciente a la más antigua
  const semanas = semanasDe(año)
    .filter((s) => s.clave <= actual.clave && (s.clave === actual.clave || Object.keys(datosDe(s.clave)).length))
    .reverse();
  if (!semanas.length) {
    $('#rm-semanas').replaceChildren(el('li', { class: 'vacio' }, 'Aquí irán tus semanas a medida que las vivas.'));
    return;
  }
  $('#rm-semanas').replaceChildren(...semanas.map((s) => {
    const d = datosDe(s.clave);
    // Igual que en la cuadrícula de Evolución: supervivencia se ve como tal aunque no esté completada
    const supervivencia = d.tipo === 'supervivencia';
    const estado = supervivencia ? 'Supervivencia' : d.revisada ? 'Revisada'
      : tieneBorrador(d) ? 'Empezada' : s.clave === actual.clave ? 'Esta semana' : 'Sin revisión';
    const punto = supervivencia ? 'supervivencia' : d.revisada ? 'revisada' : s.clave === actual.clave ? 'actual' : 'sin';
    const detalles = [d.tipo && tipo[d.tipo], Number.isInteger(d.mente) && `Mente ${d.mente}/10`, Number.isInteger(d.entreno) && `${d.entreno} ${d.entreno === 1 ? 'entreno' : 'entrenos'}`]
      .filter(Boolean).join(' · ');
    return el('li', {},
      el('a', { href: `#/revision/${s.clave}`, class: 'semana-fila' },
        el('span', { class: `punto-estado ${punto}`, 'aria-hidden': 'true' }),
        el('span', { class: 'semana-texto' },
          el('span', { class: 'nombre' }, `Semana ${s.n} · ${rango(s)}`),
          d.foco?.texto ? el('span', { class: 'sub foco-sub' }, `Foco: ${d.foco.texto}`) : null,
          detalles ? el('span', { class: 'sub' }, detalles) : null),
        el('span', { class: 'estado-texto' }, estado)));
  }));
}

export function pintar() {
  const actual = semanaHoy();
  año ??= actual.año;
  // Se puede ir un año hacia delante para ir pensando las fases
  selectorAño($('#rm-año'), año, primerAño(actual.año), actual.año + 1, (nuevo) => { año = nuevo; pintar(); });
  if (construido !== año) construirFases();
  campos.forEach((c) => c.sincronizar());
  document.querySelectorAll('.fase-tarjeta').forEach((t) => {
    t.classList.toggle('actual', año === actual.año && Number(t.dataset.t) === trimestre(actual));
  });
  pintarSemanas();
}
