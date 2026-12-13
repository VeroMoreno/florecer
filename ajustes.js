// Ajustes: nombre, aviso semanal, lo que registro, cuidados de salud y mis datos.
import { HABITOS, DIAS } from './datos.js';
import { fechaISO } from './fechas.js';
import { S, $, hoy, cambiar, avisar, ofrecerDeshacer, nuevoId, repintar } from './estado.js';
import { guardar } from './datos.js';
import { el, ico, abrirAreas, campoTexto } from './comunes.js';
import { crearCopia, leerCopia, recuperarCopia, descargar } from './copia.js';
import { olvidarFotos } from './evolucion.js';

// ── Nombre ──
const nombre = campoTexto($('#aj-nombre'), {
  leer: () => S.estado.ajustes.nombre,
  guardar: (texto) => cambiar(null, (e) => { e.ajustes.nombre = texto; }),
});

// ── Aviso semanal (en el calendario del iPhone) ──
// lunes primero, como en España
$('#aj-dia').replaceChildren(...[1, 2, 3, 4, 5, 6, 0].map((d) => el('option', { value: d }, DIAS[d][0].toUpperCase() + DIAS[d].slice(1))));
$('#aj-dia').addEventListener('change', () => cambiar(null, (e) => { e.ajustes.recordatorio.dia = Number($('#aj-dia').value); }));
$('#aj-hora').addEventListener('change', () => {
  if (/^\d{2}:\d{2}$/.test($('#aj-hora').value)) cambiar(null, (e) => { e.ajustes.recordatorio.hora = $('#aj-hora').value; });
});

const textoICS = (t) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

function calendario() {
  const { dia, hora } = S.estado.ajustes.recordatorio;
  const [h, m] = hora.split(':').map(Number);
  const inicio = hoy();
  inicio.setDate(inicio.getDate() + ((dia - inicio.getDay() + 7) % 7));
  const fecha = fechaISO(inicio).replace(/-/g, '');
  const ahora = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const url = location.origin + location.pathname;
  const quien = S.estado.ajustes.nombre;
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Florecer//ES', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:florecer-revision-semanal@${location.host || 'florecer'}`,
    `DTSTAMP:${ahora}`,
    `DTSTART:${fecha}T${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}00`,
    'DURATION:PT15M',
    'RRULE:FREQ=WEEKLY',
    `SUMMARY:${textoICS(quien ? `¡Es tu momento, ${quien}!` : '¡Es tu momento!')}`,
    `DESCRIPTION:${textoICS(`Dedica unos minutos a reconocer tus avances y decidir tu siguiente pequeño paso.\n${url}`)}`,
    `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${textoICS('Tu revisión semanal en Florecer')}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  descargar(new Blob([ics], { type: 'text/calendar' }), 'florecer-revision-semanal.ics');
}
$('#aj-calendario').addEventListener('click', calendario);

// ── Lo que registro ──
function pintarObjetivo() {
  const n = S.estado.ajustes.objetivoEntreno;
  $('#aj-objetivo').replaceChildren(
    el('button', { type: 'button', class: 'paso', disabled: n <= 1, 'aria-label': 'Una sesión menos de objetivo', onclick: () => cambiar(null, (e) => { e.ajustes.objetivoEntreno -= 1; }) }, '−'),
    el('span', { class: 'entreno-num' }, String(n)),
    el('button', { type: 'button', class: 'paso', disabled: n >= 14, 'aria-label': 'Una sesión más de objetivo', onclick: () => cambiar(null, (e) => { e.ajustes.objetivoEntreno += 1; }) }, '+'));
}

function pintarHabitos() {
  const activos = S.estado.ajustes.habitosActivos;
  $('#aj-habitos').replaceChildren(...[{ id: 'entreno', nombre: 'Entrenamiento' }, ...HABITOS].map((h) => {
    const caja = el('input', { type: 'checkbox', class: 'interruptor', checked: activos[h.id] });
    caja.addEventListener('change', () => cambiar(null, (e) => { e.ajustes.habitosActivos[h.id] = caja.checked; }));
    return el('li', {}, el('label', {}, el('span', { class: 'nombre crece' }, h.nombre), caja));
  }));
}

// ── Cuidados de salud: se construyen una vez y solo se repintan si cambia la lista ──
let firmaTrat = null;
let camposTrat = [];

function pintarTratamientos() {
  const lista = S.estado.tratamientos;
  const firma = lista.map((t) => `${t.id}:${t.activo}:${t.nombre}`).join(',');
  if (firma !== firmaTrat) {
    firmaTrat = firma;
    camposTrat = [];
    $('#aj-tratamientos').replaceChildren(...lista.map((t) => {
      const nombreT = el('input', { class: 'en-linea titulo', maxlength: 40, enterkeyhint: 'done', 'aria-label': 'Nombre del cuidado' });
      const pauta = el('input', { class: 'en-linea texto', maxlength: 80, enterkeyhint: 'done', placeholder: 'Pauta (opcional)', 'aria-label': `Pauta de ${t.nombre}` });
      const editar = (campo) => (valor) => cambiar(null, (e) => {
        const x = e.tratamientos.find((y) => y.id === t.id);
        if (campo === 'nombre' && !valor) return; // sin nombre no se queda vacío
        x[campo] = valor;
      });
      camposTrat.push(campoTexto(nombreT, { leer: () => S.estado.tratamientos.find((y) => y.id === t.id)?.nombre, guardar: editar('nombre') }));
      camposTrat.push(campoTexto(pauta, { leer: () => S.estado.tratamientos.find((y) => y.id === t.id)?.pauta, guardar: editar('pauta') }));
      const activo = el('input', { type: 'checkbox', class: 'interruptor', checked: t.activo, 'aria-label': `${t.nombre}: activo` });
      activo.addEventListener('change', () => cambiar(null, (e) => { e.tratamientos.find((y) => y.id === t.id).activo = activo.checked; }));
      return el('li', { class: t.activo ? '' : 'inactivo' },
        el('div', { class: 'tratamiento-textos' }, nombreT, pauta),
        activo,
        el('button', {
          type: 'button', class: 'redondo pequeno', 'aria-label': `Quitar ${t.nombre}`,
          onclick: () => cambiar(`${t.nombre} quitado`, (e) => { e.tratamientos = e.tratamientos.filter((y) => y.id !== t.id); }),
        }, ico('papelera')));
    }));
  }
  camposTrat.forEach((c) => c.sincronizar());
  if (!lista.length) $('#aj-tratamientos').replaceChildren(el('li', { class: 'vacio' }, 'Aún no has añadido ninguno.'));
}

$('#aj-trat-anadir').addEventListener('click', () => {
  const nombreT = $('#aj-trat-nombre').value.trim();
  if (!nombreT) {
    $('#aj-trat-nombre').focus();
    return;
  }
  const pauta = $('#aj-trat-pauta').value.trim();
  cambiar(null, (e) => { e.tratamientos.push({ id: nuevoId(), nombre: nombreT, pauta, activo: true }); });
  $('#aj-trat-nombre').value = '';
  $('#aj-trat-pauta').value = '';
});

$('#aj-areas').addEventListener('click', abrirAreas);

// ── Mis datos ──
$('#aj-copia').addEventListener('click', async () => {
  try {
    await crearCopia({ fotos: $('#aj-incluir-fotos').checked, salud: $('#aj-incluir-salud').checked });
  } catch {
    avisar('No se ha podido crear la copia.');
  }
});

let pendiente = null;
$('#aj-recuperar').addEventListener('change', async (ev) => {
  const fichero = ev.target.files[0];
  ev.target.value = '';
  if (!fichero) return;
  try {
    const { contenido, descripcion } = await leerCopia(fichero);
    pendiente = contenido;
    $('#aj-confirmar-texto').textContent = descripcion;
    $('#aj-confirmar').hidden = false;
  } catch {
    avisar('Ese fichero no es una copia de Florecer.');
  }
});
$('#aj-confirmar-no').addEventListener('click', () => { pendiente = null; $('#aj-confirmar').hidden = true; });
$('#aj-confirmar-si').addEventListener('click', async () => {
  if (!pendiente || S.DEMO) {
    avisar('En el ejemplo no se recuperan copias.');
    return;
  }
  try {
    const antes = await recuperarCopia(pendiente);
    olvidarFotos();
    ofrecerDeshacer('Copia recuperada', async () => {
      S.estado = antes;
      await guardar(antes);
      firmaTrat = null;
      repintar();
    });
  } catch {
    avisar('No se ha podido recuperar la copia. Tus datos siguen como estaban.');
  }
  pendiente = null;
  $('#aj-confirmar').hidden = true;
  firmaTrat = null;
  repintar();
});

export function pintar() {
  nombre.sincronizar();
  $('#aj-dia').value = String(S.estado.ajustes.recordatorio.dia);
  if (document.activeElement !== $('#aj-hora')) $('#aj-hora').value = S.estado.ajustes.recordatorio.hora;
  pintarObjetivo();
  pintarHabitos();
  pintarTratamientos();
}
