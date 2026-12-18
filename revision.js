// Revisión semanal paso a paso: una pregunta por pantalla, sin campos obligatorios.
// Se guarda sola mientras se responde; «Completar» solo la marca como revisada y enseña el cierre.
import { semanaDeClave, semanaSiguiente, rango, esUltimaDelMes, mesDe, nombreMes } from './fechas.js';
import { TIPOS_SEMANA } from './datos.js';
import { S, $, $$, datosDe, escribir, cambiar, avisar, semanaHoy, sincronizarRevision } from './estado.js';
import { el, ico, chips, deslizador, pintarHabitos, pintarMente, pintarSalud, tratamientosActivos, campoTexto } from './comunes.js';

const NOMBRES = {
  tipo: 'Tu semana', habitos: 'Hábitos', mente: 'Mente', salud: 'Cuidados', cuerpo: 'Mi cuerpo',
  orgullo: 'Lo más importante', mejorar: 'Siguiente paso',
};

let clave = null;
let pasoId = 'tipo'; // el paso que se ve; «fin» es el cierre
const verTodo = new Set(); // semanas de supervivencia en las que Vero quiso valorar igualmente

const orgullo = campoTexto($('#rv-orgullo'), {
  unaLinea: false,
  leer: () => datosDe(clave).orgullo,
  guardar: (texto) => cambiar(null, (e) => {
    const sem = escribir(clave);
    if (texto) sem.orgullo = texto;
    else delete sem.orgullo;
    sincronizarRevision(e, clave);
  }),
});

const mejorar = campoTexto($('#rv-mejorar'), {
  unaLinea: false,
  leer: () => datosDe(clave).mejorar,
  guardar: (texto) => cambiar(null, (e) => {
    const sem = escribir(clave);
    if (texto) sem.mejorar = texto;
    else delete sem.mejorar;
    sincronizarRevision(e, clave);
  }),
});

/** Los pasos de esta semana: en supervivencia, solo lo esencial (salvo que ella quiera más). */
function pasos() {
  const d = datosDe(clave);
  const s = semanaDeClave(clave);
  if (d.tipo === 'supervivencia' && !verTodo.has(clave)) return ['tipo', 'orgullo', 'mejorar'];
  return ['tipo', 'habitos', 'mente',
    ...(tratamientosActivos().length ? ['salud'] : []),
    ...(esUltimaDelMes(s) ? ['cuerpo'] : []),
    'orgullo', 'mejorar'];
}

let ultimoCambio = 0;
function ir(nuevo) {
  document.activeElement?.blur?.(); // lo que se esté escribiendo se guarda antes de cambiar de paso
  pasoId = nuevo;
  ultimoCambio = Date.now();
  window.scrollTo(0, 0);
  pintar();
}

function avanzar() {
  const lista = pasos();
  const i = lista.indexOf(pasoId);
  if (i < lista.length - 1) { ir(lista[i + 1]); return; }
  // Último paso: completar
  document.activeElement?.blur?.();
  if (!datosDe(clave).revisada) cambiar(null, () => { escribir(clave).revisada = true; });
  ir('fin');
}

$('#rv-siguiente').addEventListener('click', () => {
  // Un doble toque rápido no se salta el cierre
  if (Date.now() - ultimoCambio < 450) return;
  if (pasoId === 'fin') { $('.rv-cab [data-volver]').click(); return; }
  avanzar();
});
$('#rv-saltar').addEventListener('click', avanzar);
$('#rv-atras').addEventListener('click', () => {
  const lista = pasos();
  const i = lista.indexOf(pasoId);
  if (i > 0) ir(lista[i - 1]);
});
$('#rv-cambiar').addEventListener('click', () => ir('tipo'));
$('#rv-mostrar-todo').addEventListener('click', () => {
  verTodo.add(clave);
  pintar();
});

function pintarFoco(s, d) {
  const f = d.foco;
  const texto = $('#rv-foco');
  texto.classList.toggle('vacio', !f?.texto);
  texto.textContent = f?.texto ?? (f?.sinFoco ? 'Esta semana, sin foco. También vale.' : 'No tenías foco esta semana.');

  const siguiente = semanaSiguiente(s).clave;
  const focoSiguiente = datosDe(siguiente).foco;
  const acciones = [];
  const pospuesto = focoSiguiente?.pospuesto && focoSiguiente.origen === clave;
  if (pospuesto) {
    acciones.push(el('p', { class: 'sub' }, 'Lo pasaste a la semana siguiente.'));
  } else if (d.mejorar) {
    // Ya hay un siguiente paso escrito: ese será el foco, posponer lo pisaría
    acciones.push(el('p', { class: 'sub' }, `La próxima semana tu foco será «${d.mejorar}».`));
  } else if (f?.texto) {
    acciones.push(el('button', {
      type: 'button', class: 'secundario',
      onclick: () => {
        if (focoSiguiente?.texto && focoSiguiente.origen !== clave) {
          avisar('La semana siguiente ya tiene foco: cámbialo allí si quieres.');
          return;
        }
        cambiar('Foco pasado a la semana siguiente', (e) => {
          (e.semanas[siguiente] ??= {}).foco = { texto: f.texto, origen: clave, pospuesto: true };
        });
      },
    }, 'Mantenerlo la próxima semana'));
  }
  $('#rv-foco-acciones').replaceChildren(...acciones);
}

function pintarCuerpo(s) {
  const mes = mesDe(s);
  $('#rv-cuerpo-pregunta').textContent = `¿Cómo me siento con mi cuerpo en ${nombreMes(mes, false)}?`;
  const v = S.estado.meses[mes]?.confianza ?? null;
  $('#rv-cuerpo').replaceChildren(
    deslizador(v, (n) => cambiar(null, (e) => {
      const m = (e.meses[mes] ??= {});
      if (n === null) delete m.confianza;
      else m.confianza = n;
    }), {
      id: `cuerpo-rv-${mes}`, vertical: true, icono: 'cuidado', color: 'menta', extremos: ['Muy incómoda', 'Muy a gusto'],
      etiqueta: '¿Cómo me siento con mi cuerpo este mes? Del 1, muy incómoda, al 10, muy a gusto',
    }),
    el('a', { class: 'enlace mini', href: '#/evolucion' }, 'La foto del mes, si quieres, en Evolución'));
}

function pintarFin(s, d) {
  const siguiente = semanaSiguiente(s);
  const focoSig = d.mejorar || datosDe(siguiente.clave).foco?.texto;
  const vigente = siguiente.clave >= semanaHoy().clave;
  $('#rv-fin-frase').textContent = focoSig && vigente
    ? `Constancia, no perfección. Tu foco de la semana ${siguiente.n} ya está listo.`
    : 'Constancia, no perfección. Gracias por dedicarte este rato.';
  const tarjetas = [];
  if (d.orgullo) {
    tarjetas.push(el('div', { class: 'tarjeta fin-tarjeta' },
      el('span', { class: 'etiqueta menta' }, ico('brillo'), 'Me siento orgullosa de'), el('p', {}, d.orgullo)));
  }
  if (focoSig) {
    tarjetas.push(el('div', { class: 'tarjeta fin-tarjeta foco-rv' },
      el('span', { class: 'etiqueta pistacho' }, ico('diana'), `Foco de la semana ${siguiente.n}`), el('p', {}, focoSig)));
  }
  $('#rv-fin-tarjetas').replaceChildren(...tarjetas);
}

export function abrir(nuevaClave) {
  const cambia = nuevaClave !== clave;
  clave = nuevaClave;
  // Una semana ya revisada se abre por su cierre; si no, por el principio
  if (cambia) pasoId = datosDe(clave).revisada ? 'fin' : 'tipo';
  window.scrollTo(0, 0);
  pintar();
}

export function pintar() {
  if (!clave) return;
  const s = semanaDeClave(clave);
  const d = datosDe(clave);
  const actual = semanaHoy();
  const lista = pasos();
  if (pasoId !== 'fin' && !lista.includes(pasoId)) pasoId = lista[lista.length - 1];
  const i = lista.indexOf(pasoId);
  const fin = pasoId === 'fin';

  $('#rv-semana').textContent = `Semana ${s.n}${s.año !== actual.año ? ` de ${s.año}` : ''} · ${rango(s)}`;
  $('#rv-atras').style.visibility = !fin && i > 0 ? 'visible' : 'hidden';
  $('#rv-progreso').replaceChildren(...lista.map((_, k) => el('i', { class: fin || k <= i ? 'hecho' : '' })));
  $('#rv-progreso').hidden = fin;
  $('#rv-paso').textContent = fin ? '' : `Paso ${i + 1} de ${lista.length} · ${NOMBRES[pasoId]}`;
  $('#rv-paso').hidden = fin;
  $$('.rv-panel').forEach((p) => { p.hidden = p.dataset.paso !== pasoId; });

  // Tipo de semana: opciones en filas
  $('#rv-tipo').replaceChildren(chips(TIPOS_SEMANA.map((t) => ({ valor: t.id, texto: t.nombre })), d.tipo ?? null,
    (v) => cambiar(null, () => {
      const sem = escribir(clave);
      if (v) sem.tipo = v;
      else delete sem.tipo;
    }), { clase: 'tipos', etiqueta: '¿Cómo ha sido esta semana?' }));
  const supervivencia = d.tipo === 'supervivencia';
  $('#rv-supervivencia').hidden = !supervivencia;
  $('#rv-mostrar-todo').hidden = !supervivencia || verTodo.has(clave);

  orgullo.sincronizar();
  mejorar.sincronizar();
  if (pasoId === 'habitos') pintarHabitos($('#rv-habitos'), clave, { año: s.año });
  if (pasoId === 'mente') pintarMente($('#rv-mente'), clave);
  if (pasoId === 'salud') pintarSalud($('#rv-salud-lista'), clave);
  if (pasoId === 'cuerpo') pintarCuerpo(s);

  // Siguiente paso: en supervivencia, solo el foco (mantenerlo o dejarlo); si no, «qué quiero mejorar»
  const reducido = supervivencia && !verTodo.has(clave);
  $('#rv-mejorar-bloque').hidden = reducido;
  $('#rv-mejorar-pregunta').textContent = reducido ? '¿Qué hago con mi foco?' : '';
  if (!reducido) $('#rv-mejorar-pregunta').append(el('label', { for: 'rv-mejorar' }, '¿Qué única cosa quiero mejorar la próxima semana?'));
  $('#rv-mejorar-ayuda').textContent = `Será tu foco de la semana ${semanaSiguiente(s).n}. Puedes dejarlo en blanco.`;
  $('.foco-rv:not(.fin-tarjeta)').hidden = !reducido && !d.foco?.texto;
  pintarFoco(s, d);
  if (fin) pintarFin(s, d);

  // Botones: Saltar (si no es el último) y Siguiente / Completar / Volver al inicio
  const ultimo = i === lista.length - 1;
  $('#rv-saltar').hidden = fin || ultimo;
  const siguiente = $('#rv-siguiente');
  siguiente.textContent = fin ? 'Volver' : ultimo ? (d.revisada ? 'Guardar' : 'Completar') : 'Siguiente';
  siguiente.classList.toggle('neutro', fin);
}
