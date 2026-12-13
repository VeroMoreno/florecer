// Mis logros: los de las revisiones y los sueltos. Se editan tocando el texto.
import { nombreMes, fechaISO, fechaLarga } from './fechas.js';
import { S, $, hoy, semanaHoy, cambiar, nuevoId, logroARevision } from './estado.js';
import { el, ico, nombreSemana, selectorAño, primerAño, campoTexto, añoDeLogro, mesDeLogro } from './comunes.js';

let año = null;
let firma = null;
let campos = [];

const nuevo = $('#lg-nuevo');
campoTexto(nuevo, {
  leer: () => '',
  guardar: (texto) => {
    if (!texto) return;
    cambiar(null, (e) => { e.logros.push({ id: nuevoId(), texto, fecha: fechaISO(hoy()) }); });
    nuevo.value = '';
    año = semanaHoy().año;
    pintar();
  },
});

function borrar(logro) {
  cambiar('Logro borrado', (e) => {
    e.logros = e.logros.filter((l) => l.id !== logro.id);
    logroARevision(e, logro, '');
  });
}

function ordenados() {
  return S.estado.logros
    .filter((l) => añoDeLogro(l) === año)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id));
}

function construir(lista) {
  campos = [];
  if (!lista.length) {
    $('#lg-lista').replaceChildren(el('p', { class: 'vacio-grande' },
      año === semanaHoy().año ? 'Tu primer logro puede ser pequeño. Escríbelo arriba o en tu revisión semanal.' : 'No hay logros guardados este año.'));
    return;
  }
  const grupos = new Map();
  for (const l of lista) {
    const mes = mesDeLogro(l);
    if (!grupos.has(mes)) grupos.set(mes, []);
    grupos.get(mes).push(l);
  }
  $('#lg-lista').replaceChildren(...[...grupos].map(([mes, logros]) => el('section', { class: 'grupo-logros' },
    el('h2', { class: 'mes' }, nombreMes(mes, false)),
    logros.map((l) => {
      const texto = el('textarea', { class: 'en-linea logro-texto', rows: 1, maxlength: 400, 'aria-label': 'Logro' });
      campos.push(campoTexto(texto, {
        unaLinea: false,
        leer: () => S.estado.logros.find((x) => x.id === l.id)?.texto,
        guardar: (nuevoTexto) => {
          if (!nuevoTexto) return borrar(l);
          cambiar(null, (e) => {
            const logro = e.logros.find((x) => x.id === l.id);
            logro.texto = nuevoTexto;
            logroARevision(e, logro, nuevoTexto);
          });
        },
      }));
      const cuando = l.semana ? `${nombreSemana(l.semana, año)} · ${fechaLarga(l.fecha, año)}` : fechaLarga(l.fecha, año);
      return el('article', { class: 'tarjeta logro-item' },
        texto,
        el('div', { class: 'logro-pie' },
          el('span', { class: 'pie-tarjeta' }, cuando),
          el('button', { type: 'button', class: 'redondo pequeno', 'aria-label': 'Borrar este logro', onclick: () => borrar(l) }, ico('papelera'))));
    }))));
}

export function pintar() {
  const actual = semanaHoy().año;
  año ??= actual;
  selectorAño($('#lg-año'), año, primerAño(actual), actual, (n) => { año = n; pintar(); });
  const lista = ordenados();
  const n = lista.length;
  $('#lg-frase').textContent = n ? `Mira todo lo que has conseguido: ${n} ${n === 1 ? 'logro' : 'logros'} en ${año}.` : 'Cada pequeño paso cuenta.';
  $('.nuevo-logro').hidden = año !== actual;
  const nuevaFirma = `${año}|${lista.map((l) => l.id).join(',')}`;
  if (nuevaFirma !== firma) {
    firma = nuevaFirma;
    construir(lista);
  }
  campos.forEach((c) => c.sincronizar());
}
