// Inicio: cómo va la semana de un vistazo, y registrar sin cambiar de pantalla.
import { semanaAnterior, rango, trimestre } from './fechas.js';
import { fasesDe } from './datos.js';
import { FRASES } from './contenido.js';
import { S, $, semanaHoy, datosDe, escribir, cambiar, tieneBorrador } from './estado.js';
import { el, nombreSemana, pintarHabitos, pintarMente, pintarSalud, tratamientosActivos, campoTexto } from './comunes.js';

let semana = semanaHoy();

// ── Foco: se escribe en la propia tarjeta ──
const foco = campoTexto($('#foco-texto'), {
  leer: () => datosDe(semana.clave).foco?.texto,
  guardar: (texto) => cambiar(null, () => {
    const sem = escribir(semana.clave);
    if (texto) sem.foco = { texto }; // escrito a mano: ya no lo cambia la revisión anterior
    else delete sem.foco;
  }),
});

function pintarFoco() {
  const d = datosDe(semana.clave);
  const f = d.foco;
  foco.sincronizar();
  $('#foco-texto').placeholder = f?.sinFoco ? 'Esta semana, sin foco. También vale.' : 'Toca para escribir en qué poner tu atención';

  const acciones = [];
  const anterior = datosDe(semanaAnterior(semana).clave).foco;
  if (!f?.texto && anterior?.texto) {
    acciones.push(el('button', {
      type: 'button', class: 'enlace mini',
      onclick: () => cambiar(null, () => { escribir(semana.clave).foco = { texto: anterior.texto }; }),
    }, `Mantener el de la semana pasada: «${anterior.texto}»`));
  }
  if (!f) {
    acciones.push(el('button', {
      type: 'button', class: 'enlace mini',
      onclick: () => cambiar('Esta semana, sin foco', () => { escribir(semana.clave).foco = { sinFoco: true }; }),
    }, 'Sin foco esta semana'));
  }
  $('#foco-acciones').replaceChildren(...acciones);
  $('#foco-acciones').hidden = !acciones.length;
}

// ── Nombre de la fase del trimestre, en la misma tarjeta ──
const fase = campoTexto($('#fase-titulo'), {
  leer: () => fasesDe(S.estado, semana.año)[trimestre(semana)].titulo,
  guardar: (texto) => cambiar(null, (e) => {
    const fases = fasesDe(e, semana.año);
    fases[trimestre(semana)].titulo = texto;
    e.fases[semana.año] = fases;
  }),
});

// ── Saludo: se toca para cambiar el nombre ──
function pintarNombre() {
  if ($('#saludo input')) return; // se está escribiendo
  const nombre = S.estado.ajustes.nombre;
  $('#hola').textContent = nombre ? `¡Vamos, ${nombre}!` : '¡Vamos!';
}

$('#hola').addEventListener('click', () => {
  const h1 = $('#saludo');
  if (h1.querySelector('input')) return;
  const hola = $('#hola');
  const input = el('input', { maxlength: 24, enterkeyhint: 'done', placeholder: 'Tu nombre', 'aria-label': 'Tu nombre' });
  input.value = S.estado.ajustes.nombre;
  const editor = el('span', {}, '¡Vamos, ', input, '!');
  hola.hidden = true;
  h1.append(editor);
  input.focus();
  input.select();
  let hecho = false;
  const terminar = (guardarlo) => {
    if (hecho) return;
    hecho = true;
    editor.remove();
    hola.hidden = false;
    if (guardarlo) cambiar(null, (e) => { e.ajustes.nombre = input.value.trim(); });
    else pintarNombre();
    hola.focus();
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); terminar(true); }
    if (e.key === 'Escape') { e.preventDefault(); terminar(false); }
  });
  input.addEventListener('blur', () => terminar(true));
});

// ── «¿Quieres cerrar la semana pasada?»: solo la inmediatamente anterior, y se puede quitar ──
function pintarRecordatorio() {
  const pasada = semanaAnterior(semana);
  const d = datosDe(pasada.clave);
  const usabaFlorecer = Object.keys(S.estado.semanas).some((k) => k < semana.clave);
  const ver = usabaFlorecer && !d.revisada && S.estado.ajustes.avisoQuitado !== pasada.clave;
  $('#cerrar-pasada').hidden = !ver;
  $('#cerrar-pasada-ir').href = `#/revision/${pasada.clave}`;
}

$('#cerrar-pasada-quitar').addEventListener('click', () => {
  const pasada = semanaAnterior(semana).clave;
  cambiar(null, (e) => { e.ajustes.avisoQuitado = pasada; });
});

export function pintar() {
  semana = semanaHoy();
  const d = datosDe(semana.clave);

  $('#semana').textContent = `Semana ${semana.n} · ${rango(semana)}`;
  pintarNombre();
  $('#frase').textContent = FRASES[(semana.n - 1) % FRASES.length];
  pintarRecordatorio();
  pintarFoco();
  $('#fase-num').textContent = `Fase ${trimestre(semana) + 1}`;
  fase.sincronizar();

  pintarHabitos($('#inicio-habitos'), semana.clave, { año: semana.año });

  // Salud: plegada, para que no ocupe Inicio
  const salud = $('#inicio-salud');
  const activos = tratamientosActivos();
  salud.hidden = !activos.length;
  if (activos.length) {
    const hechos = activos.filter((t) => d.salud?.[t.id]).length;
    $('#inicio-salud-resumen').textContent = hechos ? `${hechos} de ${activos.length} apuntados` : `${activos.length} ${activos.length === 1 ? 'cuidado' : 'cuidados'}`;
    pintarSalud($('#inicio-salud-lista'), semana.clave);
  }

  pintarMente($('#inicio-mente'), semana.clave, { recordarUltima: true });

  // Último logro
  const logro = [...S.estado.logros].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id))[0];
  const lt = $('#logro-texto');
  lt.classList.toggle('vacio', !logro);
  lt.textContent = logro?.texto ?? 'Aquí aparecerán tus logros. El primero llega con tu revisión semanal.';
  $('#logro-semana').textContent = logro ? (logro.semana ? nombreSemana(logro.semana, semana.año) : 'Logro suelto') : '';
  $('#logro-semana').hidden = !logro;

  // Botón de la revisión
  $('#revision').href = `#/revision/${semana.clave}`;
  if (d.revisada) {
    $('#revision-titulo').textContent = 'Ver mi revisión';
    $('#revision-sub').textContent = 'Ya la completaste · puedes cambiarla cuando quieras';
  } else if (tieneBorrador(d)) {
    $('#revision-titulo').textContent = 'Seguir con mi revisión';
    $('#revision-sub').textContent = 'La tienes empezada · se guarda sola';
  } else {
    $('#revision-titulo').textContent = 'Completar mi revisión semanal';
    $('#revision-sub').textContent = 'Un momento para ti · 3 minutos aprox.';
  }
}
