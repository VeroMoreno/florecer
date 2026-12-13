// Revisión semanal: una sola pantalla, sin ventanas, sin campos obligatorios.
// Se guarda sola mientras se escribe; «Completar» solo la marca como revisada.
import { semanaDeClave, semanaSiguiente, rango, esUltimaDelMes, mesDe, nombreMes } from './fechas.js';
import { TIPOS_SEMANA } from './datos.js';
import { S, $, datosDe, escribir, cambiar, avisar, semanaHoy, sincronizarRevision, tieneBorrador } from './estado.js';
import { el, chips, escala10, pintarHabitos, pintarMente, pintarSalud, tratamientosActivos, campoTexto } from './comunes.js';

let clave = null;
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
  leer: () => datosDe(clave).mejorar,
  guardar: (texto) => cambiar(null, (e) => {
    const sem = escribir(clave);
    if (texto) sem.mejorar = texto;
    else delete sem.mejorar;
    sincronizarRevision(e, clave);
  }),
});

$('#rv-mostrar-todo').addEventListener('click', () => {
  verTodo.add(clave);
  pintar();
});

$('#rv-completar').addEventListener('click', () => {
  // Lo que se esté escribiendo se guarda antes de cerrar
  document.activeElement?.blur?.();
  const d = datosDe(clave);
  if (d.revisada) {
    location.hash = '#/';
    return;
  }
  cambiar(null, () => { escribir(clave).revisada = true; });
  avisar('Revisión guardada. Mira todo lo que has conseguido.');
  location.hash = '#/';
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
  } else if (f?.texto && datosDe(clave).mejorar) {
    // Ya hay un siguiente paso escrito: ese será el foco, posponer lo pisaría
    acciones.push(el('p', { class: 'sub' }, 'Tu foco de la próxima semana será lo que has escrito en «¿Qué quiero mejorar?».'));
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
    }, 'Posponerlo a la próxima semana'));
  }
  $('#rv-foco-acciones').replaceChildren(...acciones);
}

function pintarCuerpo(s) {
  const caja = $('#rv-cuerpo');
  // La confianza corporal se pregunta en la última revisión de cada mes (también se puede en Evolución)
  caja.hidden = !esUltimaDelMes(s);
  if (caja.hidden) return;
  const mes = mesDe(s);
  const v = S.estado.meses[mes]?.confianza ?? null;
  caja.replaceChildren(
    el('span', { class: 'etiqueta menta' }, `Mi cuerpo · ${nombreMes(mes)}`),
    el('h2', { class: 'pregunta-media' }, '¿Cómo me siento con mi cuerpo este mes?'),
    escala10(v, (n) => cambiar(null, (e) => {
      const m = (e.meses[mes] ??= {});
      if (n === null) delete m.confianza;
      else m.confianza = n;
    }), '¿Cómo me siento con mi cuerpo este mes? De 0, muy incómoda, a 10, muy a gusto'),
    el('div', { class: 'extremos' }, el('span', {}, 'Muy incómoda'), el('span', {}, 'Muy a gusto')),
    el('a', { class: 'enlace mini', href: '#/evolucion' }, 'La foto del mes, si quieres, en Evolución'));
}

export function abrir(nuevaClave) {
  clave = nuevaClave;
  window.scrollTo(0, 0);
  pintar();
}

export function pintar() {
  if (!clave) return;
  const s = semanaDeClave(clave);
  const d = datosDe(clave);
  const actual = semanaHoy();

  $('#rv-semana').textContent = `Semana ${s.n}${s.año !== actual.año ? ` de ${s.año}` : ''} · ${rango(s)}`;
  $('#rv-estado').textContent = d.revisada ? 'Revisión completada. Puedes cambiar lo que quieras.'
    : tieneBorrador(d) ? 'La tienes empezada. Sigue donde lo dejaste.'
    : clave === actual.clave ? 'Es momento de reconocer tus avances.'
    : 'Nunca es tarde para mirar atrás con cariño.';

  $('#rv-tipo').replaceChildren(chips(TIPOS_SEMANA.map((t) => ({ valor: t.id, texto: t.nombre })), d.tipo ?? null,
    (v) => cambiar(null, () => {
      const sem = escribir(clave);
      if (v) sem.tipo = v;
      else delete sem.tipo;
    }), { clase: 'tipos', etiqueta: '¿Cómo ha sido mi semana?' }));

  // Supervivencia: solo lo esencial a la vista; lo demás, si ella quiere
  const supervivencia = d.tipo === 'supervivencia';
  const reducir = supervivencia && !verTodo.has(clave);
  $('#rv-supervivencia').hidden = !supervivencia;
  $('#rv-opcional').hidden = reducir;
  $('#rv-opcional-boton').hidden = !reducir;
  $('.protagonista.mejorar').hidden = reducir;

  orgullo.sincronizar();
  mejorar.sincronizar();
  pintarHabitos($('#rv-habitos'), clave, { año: s.año });
  pintarMente($('#rv-mente'), clave);

  const salud = $('#rv-salud');
  salud.hidden = !tratamientosActivos().length;
  if (!salud.hidden) pintarSalud($('#rv-salud-lista'), clave);
  pintarCuerpo(s);
  pintarFoco(s, d);

  const boton = $('#rv-completar');
  boton.replaceChildren(
    el('span', { class: 'revision-titulo' }, d.revisada ? 'Listo' : 'Completar mi revisión'),
    el('span', { class: 'revision-sub' }, d.revisada ? 'Volver a Inicio' : 'Aunque haya cosas sin rellenar'));
}
