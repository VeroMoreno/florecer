// Florecer: Inicio. Todo se registra por semanas y todo es opcional.
// ?demo enseña un ejemplo sin tocar tus datos; ?hoy=2027-01-27 hace como si fuera ese día (para probar).
import { semanaDe, semanaDeClave, rango, trimestre } from './fechas.js';
import { cargar, guardar, estadoVacio, fasesDe, areasDe, pedirPersistencia, HABITOS, ESCALA } from './datos.js';
import { FRASES } from './contenido.js';
import { icono, pintarIconos } from './iconos.js';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const DEMO = params.has('demo');

function hoy() {
  const forzado = params.get('hoy');
  if (forzado && /^\d{4}-\d{2}-\d{2}$/.test(forzado)) {
    const [a, m, d] = forzado.split('-').map(Number);
    return new Date(a, m - 1, d);
  }
  return new Date();
}

let estado = estadoVacio();
// Si no se pudieron leer los datos, no se guarda nada: un estado vacío los pisaría.
let sinLeer = false;
let semana = semanaDe(hoy());

/** Los datos de una semana; si no existen, un objeto vacío que aún no se guarda. */
function datosDe(clave) {
  return estado.semanas[clave] ?? {};
}

function datosParaEscribir(clave) {
  return (estado.semanas[clave] ??= {});
}

// ── Guardar, con deshacer ──
let deshacer = null;
let temporizador = null;

async function persistir() {
  if (DEMO || sinLeer) return;
  try {
    await guardar(estado);
  } catch {
    avisar('No se ha podido guardar en este dispositivo');
  }
}

function cambiar(mensaje, fn) {
  const antes = JSON.stringify(estado);
  fn();
  persistir();
  pintar();
  if (mensaje) {
    deshacer = () => { estado = JSON.parse(antes); persistir(); pintar(); };
    avisar(mensaje, true);
  } else if (deshacer) {
    // Deshacer devolvería también lo que acabas de cambiar: se retira.
    deshacer = null;
    $('#aviso').hidden = true;
  }
}

function avisar(texto, conDeshacer = false) {
  if (sinLeer) return; // el aviso de que no se guarda nada se queda fijo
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

// ── Pintar Inicio ──
function pintar() {
  semana = semanaDe(hoy());
  const d = datosDe(semana.clave);

  $('#semana').textContent = `Semana ${semana.n} · ${rango(semana)}`;
  pintarNombre();
  $('#frase').textContent = FRASES[(semana.n - 1) % FRASES.length];

  // Foco y fase
  const foco = d.foco;
  const focoTexto = $('#foco-texto');
  if (document.activeElement !== focoTexto) {
    focoTexto.value = foco?.texto ?? '';
    focoTexto.placeholder = foco?.sinFoco ? 'Esta semana, sin foco. También vale.' : 'Toca para escribir en qué poner tu atención';
    ajustarAlto(focoTexto);
  }
  $('#sin-foco').hidden = Boolean(foco?.texto || foco?.sinFoco);
  const t = trimestre(semana);
  $('#fase-num').textContent = `Fase ${t + 1}`;
  const faseTitulo = $('#fase-titulo');
  if (document.activeElement !== faseTitulo) faseTitulo.value = fasesDe(estado, semana.año)[t].titulo;

  // Entrenamiento: null es «sin registrar», 0 es «he apuntado cero»
  const objetivo = estado.ajustes.objetivoEntreno;
  const n = Number.isInteger(d.entreno) ? d.entreno : null;
  const num = $('#entreno-num');
  num.textContent = `${n ?? '–'}/${objetivo}`;
  num.classList.toggle('vacio', n === null);
  $('#entreno-barra').style.width = `${Math.min(1, (n ?? 0) / objetivo) * 100}%`;
  const año = entrenosDelAño(semana.año);
  $('#entreno-sub').textContent = `Objetivo: ${objetivo} ${objetivo === 1 ? 'sesión' : 'sesiones'}`;
  $('#entreno-año').textContent = año ? `${año} ${año === 1 ? 'sesión' : 'sesiones'} en ${semana.año}` : '';
  $('#entreno-menos').disabled = n === null;
  $('#entreno-menos').setAttribute('aria-label', n === 0 ? 'Dejar sin registrar' : 'Una sesión menos');

  // Hábitos activos
  const ul = $('#habitos');
  ul.replaceChildren(...HABITOS.filter((h) => estado.ajustes.habitosActivos[h.id]).map((h) => {
    const v = d[h.id];
    const li = document.createElement('li');
    li.innerHTML = `<div class="habito-cab">${icono(h.id, 'coral')}<span class="nombre"></span><span class="valor"></span></div>` +
      '<div class="tramos" role="group"></div>';
    li.querySelector('.nombre').textContent = h.nombre;
    const valor = li.querySelector('.valor');
    valor.textContent = v ? ESCALA[v - 1] : 'Sin valorar';
    valor.classList.toggle('alto', v >= 3);
    const tramos = li.querySelector('.tramos');
    tramos.setAttribute('aria-label', h.pregunta);
    tramos.append(...ESCALA.map((texto, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = i < (v ?? 0) ? 'lleno' : '';
      b.setAttribute('aria-label', `${h.nombre}: ${texto}`);
      b.setAttribute('aria-pressed', String(v === i + 1));
      b.innerHTML = '<span></span>';
      // Tocar el tramo marcado lo deja sin valorar
      b.addEventListener('click', () => cambiar(null, () => {
        const sem = datosParaEscribir(semana.clave);
        if (sem[h.id] === i + 1) delete sem[h.id];
        else sem[h.id] = i + 1;
      }));
      return b;
    }));
    return li;
  }));

  // Bienestar mental: se valora la semana actual; si aún no, se recuerda la última
  const m = Number.isInteger(d.mente) ? d.mente : null;
  const ultima = ultimaMente();
  const mnum = $('#mente-num');
  mnum.textContent = m !== null ? `${m}/10` : '';
  $('#mente-sub').textContent = m === null && ultima
    ? `Última valoración: ${ultima.valor}/10 · ${nombreSemana(ultima.clave)}`
    : '¿Cómo me he sentido esta semana?';
  $('#mente-escala').replaceChildren(...Array.from({ length: 11 }, (_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = String(i);
    b.setAttribute('aria-pressed', String(m === i));
    b.addEventListener('click', () => cambiar(null, () => {
      const sem = datosParaEscribir(semana.clave);
      if (sem.mente === i) delete sem.mente;
      else sem.mente = i;
    }));
    return b;
  }));

  // Último logro
  const logro = [...estado.logros].sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  const lt = $('#logro-texto');
  lt.classList.toggle('vacio', !logro);
  lt.textContent = logro?.texto ?? 'Aquí aparecerán tus logros. El primero llega con tu revisión semanal.';
  $('#logro-semana').textContent = logro?.semana ? nombreSemana(logro.semana) : '';
  $('#logro-semana').hidden = !logro?.semana;
}

/** «Semana 3», o «Semana 53 de 2026» si es de otro año. */
function nombreSemana(clave) {
  const s = semanaDeClave(clave);
  return s.año === semana.año ? `Semana ${s.n}` : `Semana ${s.n} de ${s.año}`;
}

function entrenosDelAño(año) {
  return Object.entries(estado.semanas)
    .filter(([clave, d]) => clave.startsWith(`${año}-`) && Number.isInteger(d.entreno))
    .reduce((suma, [, d]) => suma + d.entreno, 0);
}

function ultimaMente() {
  const clave = Object.keys(estado.semanas)
    .filter((k) => k <= semana.clave && Number.isInteger(estado.semanas[k].mente))
    .sort()
    .pop();
  return clave ? { clave, valor: estado.semanas[clave].mente } : null;
}

// ── El nombre del saludo (se toca para cambiarlo) ──
function pintarNombre() {
  const nombre = estado.ajustes.nombre;
  if ($('#saludo input')) return; // se está escribiendo
  $('#hola').textContent = nombre ? `¡Vamos, ${nombre}!` : '¡Vamos!';
}

function editarNombre() {
  const h1 = $('#saludo');
  if (h1.querySelector('input')) return;
  const hola = $('#hola');
  const input = document.createElement('input');
  input.value = estado.ajustes.nombre;
  input.placeholder = 'Tu nombre';
  input.maxLength = 24;
  input.enterKeyHint = 'done';
  input.setAttribute('aria-label', 'Tu nombre');
  const editor = document.createElement('span');
  editor.append('¡Vamos, ', input, '!');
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
    if (guardarlo) cambiar(null, () => { estado.ajustes.nombre = input.value.trim(); });
    else pintarNombre();
    hola.focus();
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); terminar(true); }
    if (e.key === 'Escape') { e.preventDefault(); terminar(false); }
  });
  input.addEventListener('blur', () => terminar(true));
}

$('#hola').addEventListener('click', editarNombre);

// ── Entrenamiento ──
$('#entreno-mas').addEventListener('click', () => cambiar(null, () => {
  const d = datosParaEscribir(semana.clave);
  d.entreno = (Number.isInteger(d.entreno) ? d.entreno : 0) + 1;
}));
$('#entreno-menos').addEventListener('click', () => {
  const d = datosParaEscribir(semana.clave);
  if (d.entreno > 0) cambiar(null, () => { d.entreno -= 1; });
  else if (d.entreno === 0) cambiar('Entrenamiento: sin registrar', () => { delete d.entreno; });
});

// ── Las cinco áreas mentales (recordatorio, no se valoran) ──
// Se escriben y se leen en la misma ventana: cada campo se guarda al salir de él.
function pintarAreas() {
  const areas = areasDe(estado);
  $('#va-areas').replaceChildren(...areas.map((a, i) => {
    const li = document.createElement('li');
    li.innerHTML = '<input class="en-linea titulo" maxlength="40" enterkeyhint="next" />' +
      '<input class="en-linea texto" maxlength="120" enterkeyhint="done" />';
    const [titulo, texto] = li.querySelectorAll('input');
    titulo.value = a.titulo;
    titulo.placeholder = i === 0 ? 'Por ejemplo: soltar lo que no aporta' : 'Área';
    titulo.setAttribute('aria-label', `Área ${i + 1}`);
    texto.value = a.texto;
    texto.placeholder = i === 0 ? 'Qué quiero trabajar en ella' : 'Qué quiero trabajar';
    texto.setAttribute('aria-label', `Qué quiero trabajar en el área ${i + 1}`);
    for (const [input, campo] of [[titulo, 'titulo'], [texto, 'texto']]) {
      input.addEventListener('change', () => cambiar(null, () => {
        const todas = areasDe(estado);
        todas[i][campo] = input.value.trim();
        estado.areas = todas;
      }));
    }
    return li;
  }));
  $('#ventana-areas .pista').hidden = areas.some((a) => a.titulo);
}

$('#hm-info').addEventListener('click', () => { pintarAreas(); $('#ventana-areas').showModal(); });

// ── La fase del trimestre: se le pone nombre en la propia tarjeta del foco ──
const faseTitulo = $('#fase-titulo');
faseTitulo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); faseTitulo.blur(); } });
faseTitulo.addEventListener('change', () => cambiar(null, () => {
  const t = trimestre(semana);
  const fases = fasesDe(estado, semana.año);
  fases[t].titulo = faseTitulo.value.trim();
  estado.fases[semana.año] = fases;
}));

// ── Foco: se escribe en la propia tarjeta y se guarda al salir ──
function ajustarAlto(t) {
  t.style.height = 'auto';
  t.style.height = `${t.scrollHeight}px`;
}

const focoTexto = $('#foco-texto');
focoTexto.addEventListener('input', () => ajustarAlto(focoTexto));
focoTexto.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); focoTexto.blur(); }
});
focoTexto.addEventListener('blur', () => {
  const texto = focoTexto.value.replace(/\s+/g, ' ').trim();
  if (texto === (datosDe(semana.clave).foco?.texto ?? '')) return pintar();
  cambiar(null, () => {
    const sem = datosParaEscribir(semana.clave);
    if (texto) sem.foco = { texto };
    else delete sem.foco;
  });
});
$('#sin-foco').addEventListener('click', () => {
  cambiar('Esta semana, sin foco', () => { datosParaEscribir(semana.clave).foco = { sinFoco: true }; });
});

// Tocar fuera de la ventana la cierra
document.querySelectorAll('dialog').forEach((dlg) => {
  dlg.addEventListener('click', (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!dentro) dlg.close();
  });
});

// ── Lo que llega en las próximas fases ──
$('#revision').addEventListener('click', () => avisar('La revisión semanal llega en la próxima versión.'));
$('#ir-ajustes').addEventListener('click', () => avisar('Los ajustes llegan muy pronto.'));

// ── Pestañas ──
document.querySelectorAll('.pestanas button').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.pestanas button').forEach((o) => o.removeAttribute('aria-current'));
    b.setAttribute('aria-current', 'page');
    document.querySelectorAll('[data-pantalla]').forEach((p) => { p.hidden = p.dataset.pantalla !== b.dataset.ir; });
    window.scrollTo(0, 0);
  });
});

// Al volver a la app (otro día, otra semana) se repinta
document.addEventListener('visibilitychange', () => { if (!document.hidden) pintar(); });

function ejemplo() {
  const e = estadoVacio();
  const s = semanaDe(hoy());
  const anterior = semanaDeClave(`${s.año}-S${String(Math.max(1, s.n - 1)).padStart(2, '0')}`);
  e.ajustes.nombre = 'Vero';
  e.fases[s.año] = [{ titulo: 'Mi primera fase' }];
  e.areas = [{ titulo: 'Un área', texto: 'Lo que quiero trabajar en ella.' }];
  e.semanas[anterior.clave] = { entreno: 2, mente: 7 };
  e.semanas[s.clave] = { entreno: 1, agua: 3, alimentacion: 2, cuidado: 3, foco: { texto: 'Beber agua al levantarme.' } };
  e.logros.push({ id: 'l1', texto: 'Salí a caminar aunque estaba cansada.', fecha: anterior.domingo.toISOString(), semana: anterior.clave });
  return e;
}

pintarIconos();
try {
  estado = DEMO ? ejemplo() : await cargar();
} catch {
  avisar('No se han podido leer tus datos. Cierra Florecer y vuelve a abrirla: lo que apuntes ahora no se guardará.');
  clearTimeout(temporizador);
  sinLeer = true;
}
pintar();
if (!DEMO) pedirPersistencia();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
