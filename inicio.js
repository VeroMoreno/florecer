// Inicio: solo lo que hace falta ver (foco, objetivos, la semana pasada) y el botón de la revisión. Se registra en la revisión.
import { semanaAnterior, semanaSiguiente, rango, trimestre } from './fechas.js';
import { fasesDe, areasDe, TIPOS_SEMANA } from './datos.js';
import { FRASES } from './contenido.js';
import { S, $, $$, hoy, semanaHoy, datosDe, escribir, cambiar } from './estado.js';
import { el, campoTexto } from './comunes.js';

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

// ── Saludo: se toca para cambiar el nombre ──
function saludoDeHora() {
  const h = new Date().getHours();
  return h >= 6 && h < 14 ? 'Buenos días' : h >= 14 && h < 21 ? 'Buenas tardes' : 'Buenas noches';
}

function pintarNombre() {
  if ($('#saludo input')) return; // se está escribiendo
  const nombre = S.estado.ajustes.nombre;
  $('#hola').replaceChildren(nombre ? `${saludoDeHora()}, ` : `${saludoDeHora()}`, nombre ? el('em', {}, nombre) : '');
}

$('#hola').addEventListener('click', () => {
  const h1 = $('#saludo');
  if (h1.querySelector('input')) return;
  const hola = $('#hola');
  const input = el('input', { maxlength: 24, enterkeyhint: 'done', placeholder: 'Tu nombre', 'aria-label': 'Tu nombre' });
  input.value = S.estado.ajustes.nombre;
  const editor = el('span', {}, `${saludoDeHora()}, `, input);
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
  pintarObjetivos();


  pintarSemanaPasada();

  pintarBotonRevision(d);
}

/**
 * Mis objetivos: la fase del trimestre y las cinco áreas mentales, escritas en la propia tarjeta.
 * Los campos se crean una vez (por trimestre) y luego solo se sincronizan, para no quitar el cursor.
 */
const TRIMESTRES = ['ene – mar', 'abr – jun', 'jul – sep', 'oct – dic'];
let faseFirma = null;
let camposObjetivos = [];

function guardarFase(campo) {
  return (texto) => cambiar(null, (e) => {
    const t = trimestre(semana);
    const fases = fasesDe(e, semana.año);
    fases[t][campo] = texto;
    e.fases[semana.año] = fases;
  });
}

const faseTitulo = campoTexto($('#obj-fase-titulo'), {
  leer: () => fasesDe(S.estado, semana.año)[trimestre(semana)].titulo, guardar: guardarFase('titulo'),
});
const faseTexto = campoTexto($('#obj-fase-texto'), {
  unaLinea: false, leer: () => fasesDe(S.estado, semana.año)[trimestre(semana)].texto, guardar: guardarFase('texto'),
});

function construirAreas() {
  camposObjetivos = [];
  $('#obj-areas-lista').replaceChildren(...areasDe(S.estado).map((_, i) => {
    const titulo = el('input', {
      class: 'en-linea area-titulo', maxlength: 40, enterkeyhint: 'done',
      placeholder: i === 0 ? 'Por ejemplo: soltar lo que no aporta' : `Área ${i + 1}`, 'aria-label': `Área ${i + 1}`,
    });
    const texto = el('input', {
      class: 'en-linea area-texto', maxlength: 120, enterkeyhint: 'done',
      placeholder: 'Qué quiero trabajar en ella', 'aria-label': `Qué quiero trabajar en el área ${i + 1}`,
    });
    for (const [input, campo] of [[titulo, 'titulo'], [texto, 'texto']]) {
      camposObjetivos.push(campoTexto(input, {
        leer: () => areasDe(S.estado)[i][campo],
        guardar: (valor) => cambiar(null, (e) => {
          const todas = areasDe(e);
          todas[i][campo] = valor;
          e.areas = todas;
        }),
      }));
    }
    return el('li', {}, titulo, texto);
  }));
}

function pintarObjetivos() {
  const t = trimestre(semana);
  const firma = `${semana.año}-${t}`;
  $('#obj-fase-etq').textContent = `Fase ${t + 1} · ${TRIMESTRES[t]}`;
  if (faseFirma === null) construirAreas();
  faseFirma = firma;
  faseTitulo.sincronizar();
  faseTexto.sincronizar();
  camposObjetivos.forEach((c) => c.sincronizar());
  // Las áreas vacías se ven más suaves, para que destaque lo escrito
  $$('#obj-areas-lista li').forEach((li, i) => li.classList.toggle('vacia', !areasDe(S.estado)[i].titulo && !areasDe(S.estado)[i].texto));
}

/** La semana pasada, muy básica: entrenos, mente, cómo fue y de qué me sentí orgullosa. Se toca para ver su revisión. */
function pintarSemanaPasada() {
  const pasada = semanaAnterior(semana);
  const d = datosDe(pasada.clave);
  const caja = $('#pasada');
  // Un foco que llega de la revisión anterior no cuenta: solo lo que se apuntó o se revisó
  const hay = ['entreno', 'mente', 'tipo', 'orgullo', 'revisada'].some((k) => d[k] !== undefined);
  caja.hidden = !hay;
  if (!hay) return;
  caja.href = `#/revision/${pasada.clave}`;
  $('#pasada-nombre').textContent = `Semana ${pasada.n} · ${d.revisada ? 'cerrada' : 'sin cerrar, sin prisa'}`;
  // Si la tarjeta ya lleva a cerrarla, el aviso aparte sobra
  if (!d.revisada) $('#cerrar-pasada').hidden = true;
  const dato = (valor, texto, color) => el('span', { class: 'pasada-dato' },
    el('b', { class: color }, valor), el('small', {}, texto));
  const tipo = TIPOS_SEMANA.find((t) => t.id === d.tipo)?.nombre;
  $('#pasada-datos').replaceChildren(
    dato(Number.isInteger(d.entreno) ? String(d.entreno) : '–', d.entreno === 1 ? 'entreno' : 'entrenos', 'coral'),
    dato(Number.isInteger(d.mente) ? `${d.mente}/10` : '–', 'mente', 'violeta'),
    dato(tipo ?? '–', 'semana', 'menta'));
  $('#pasada-orgullo').textContent = d.orgullo ? `«${d.orgullo}»` : '';
  $('#pasada-orgullo').hidden = !d.orgullo;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/**
 * El botón de la revisión: destaca solo desde el día del aviso (viernes por omisión) hasta el domingo.
 * Debajo, siempre, cuándo se abre o hasta cuándo está, y cuándo empieza la semana siguiente.
 */
function pintarBotonRevision(d) {
  const boton = $('#revision');
  boton.href = `#/revision/${semana.clave}`;
  const diaAviso = (S.estado.ajustes.recordatorio.dia + 6) % 7; // 0 = lunes … 6 = domingo
  const diaHoy = (hoy().getDay() + 6) % 7;
  const abre = new Date(semana.lunes.getFullYear(), semana.lunes.getMonth(), semana.lunes.getDate() + diaAviso);
  const sig = semanaSiguiente(semana);
  const lunesSig = `El lunes ${sig.lunes.getDate()} empieza la semana ${sig.n}.`;
  const empezada = Boolean(d.tipo || d.orgullo || d.mejorar);
  let titulo, sub, nota, activa = false;
  if (d.revisada) {
    titulo = 'Semana cerrada'; sub = 'Ver o cambiar mi revisión'; nota = lunesSig;
  } else if (diaHoy >= diaAviso) {
    activa = true;
    titulo = empezada ? 'Seguir cerrando mi semana' : 'Cerrar mi semana';
    sub = empezada ? 'La tienes empezada · se guarda sola' : 'Revisión · 3 minutos';
    nota = `Es buen momento: hasta el domingo ${semana.domingo.getDate()}, o después si no te da tiempo. ${lunesSig}`;
  } else {
    titulo = empezada ? 'Seguir con mi revisión' : 'Revisión de la semana';
    sub = `Se abre el ${DIAS[abre.getDay()]} ${abre.getDate()}`;
    nota = 'Puedes adelantarla cuando quieras.';
  }
  boton.classList.toggle('activa', activa);
  $('#revision-titulo').textContent = titulo;
  $('#revision-sub').textContent = sub;
  $('#revision-nota').textContent = nota;
}
