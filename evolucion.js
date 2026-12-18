// Evolución: el esfuerzo acumulado, el año de un vistazo, gráficos sencillos y mi cuerpo.
// Sin puntuación global: cada cosa se ve por separado, y lo no registrado no cuenta.
import { semanasDe, mesDe, mesDeFecha, mesVecino, nombreMes, MESES_CORTOS } from './fechas.js';
import { HABITOS, ESCALA, leerFoto, guardarFoto, borrarFoto } from './datos.js';
import { S, $, hoy, semanaHoy, datosDe, cambiar, avisar, ofrecerDeshacer, persistir, repintar } from './estado.js';
import { el, ico, deslizador, entrenosDelAño, selectorAño, primerAño } from './comunes.js';

let año = null;
let metrica = 'entreno';
let mes = null;
let comparar = [null, null];

const METRICAS = [
  { id: 'entreno', nombre: 'Entrenamientos', color: 'coral' },
  ...HABITOS.map((h) => ({ id: h.id, nombre: h.nombre, color: 'coral' })),
  { id: 'mente', nombre: 'Bienestar mental', color: 'violeta' },
  { id: 'confianza', nombre: 'Confianza corporal', color: 'menta' },
];

const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const formato = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace('.', ','));

// ── Resumen del año ──
function pintarResumen() {
  const semanas = semanasDe(año).map((s) => datosDe(s.clave));
  const cuidado = semanas.filter((d) => d.cuidado >= 3).length;
  const revisiones = semanas.filter((d) => d.revisada).length;

  // Mente del último mes: las semanas del mes actual (o del último mes del año, si es otro año)
  const actual = semanaHoy();
  const ultimoMes = año === actual.año ? mesDe(actual) : `${año}-12`;
  const mentes = semanasDe(año).filter((s) => mesDe(s) === ultimoMes && s.clave <= actual.clave)
    .map((s) => datosDe(s.clave).mente).filter(Number.isInteger);
  const m = media(mentes);

  const dato = (valor, texto, color) => el('div', { class: 'tarjeta dato' },
    el('span', { class: `cifra ${color}` }, valor), el('span', { class: 'sub' }, texto));
  $('#ev-resumen').replaceChildren(
    dato(String(entrenosDelAño(año)), 'entrenamientos', 'coral'),
    dato(String(cuidado), cuidado === 1 ? 'semana cuidándome bien' : 'semanas cuidándome bien', 'coral'),
    dato(String(revisiones), revisiones === 1 ? 'revisión hecha' : 'revisiones hechas', 'menta'),
    dato(m === null ? '–' : `${formato(Math.round(m * 10) / 10)}/10`, `mente en ${nombreMes(ultimoMes, false)}`, 'violeta'));
}

// ── Mi año de un vistazo ──
function pintarCuadricula() {
  const actual = semanaHoy();
  $('#ev-cuadricula').replaceChildren(...semanasDe(año).map((s) => {
    const d = datosDe(s.clave);
    const futura = s.clave > actual.clave;
    const clases = ['cel'];
    let estado;
    if (futura) { clases.push('futura'); estado = 'por llegar'; }
    else if (d.tipo === 'supervivencia') { clases.push('supervivencia'); estado = 'supervivencia'; }
    else if (d.revisada) { clases.push('revisada'); estado = 'revisada'; }
    else { clases.push('sin'); estado = 'sin revisión'; }
    if (s.clave === actual.clave) { clases.push('actual'); estado += ', esta semana'; }
    const etiqueta = `Semana ${s.n}: ${estado}`;
    return futura
      ? el('span', { class: clases.join(' '), title: etiqueta, 'aria-label': etiqueta, role: 'img' })
      : el('a', { class: clases.join(' '), href: `#/revision/${s.clave}`, title: etiqueta, 'aria-label': etiqueta });
  }));
}

// ── Gráficos mensuales ──
function valoresMensuales(id) {
  const meses = Array.from({ length: 12 }, (_, i) => `${año}-${String(i + 1).padStart(2, '0')}`);
  if (id === 'confianza') return meses.map((m) => S.estado.meses[m]?.confianza ?? null);
  const porMes = new Map(meses.map((m) => [m, []]));
  for (const s of semanasDe(año)) {
    const v = datosDe(s.clave)[id];
    if (Number.isInteger(v)) porMes.get(mesDe(s))?.push(v);
  }
  // Entrenamientos: sesiones del mes. El resto: media de las semanas valoradas.
  return meses.map((m) => {
    const xs = porMes.get(m);
    if (!xs.length) return null;
    return id === 'entreno' ? xs.reduce((a, b) => a + b, 0) : media(xs);
  });
}

function pintarGrafico() {
  $('#ev-elegir').replaceChildren(...METRICAS.map((m) => el('button', {
    type: 'button', 'aria-pressed': String(m.id === metrica),
    onclick: () => { metrica = m.id; pintarGrafico(); },
  }, m.nombre)));

  const m = METRICAS.find((x) => x.id === metrica);
  const valores = valoresMensuales(metrica);
  const escala = metrica in { mente: 1, confianza: 1 } ? 10 : metrica === 'entreno' ? Math.max(4, ...valores.filter((v) => v !== null)) : 4;
  const W = 336, H = 190, izq = metrica === 'entreno' || escala === 10 ? 8 : 64, abajo = 22, arriba = 18;
  const ancho = (W - izq) / 12;
  const alto = (v) => ((H - abajo - arriba) * v) / escala;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  const nodo = (tag, attrs, texto) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (texto !== undefined) n.textContent = texto;
    svg.append(n);
  };
  // Líneas guía con palabras para los hábitos de escala 1-4
  if (escala === 4 && metrica !== 'entreno') {
    ESCALA.forEach((palabra, i) => {
      const y = H - abajo - alto(i + 1);
      nodo('line', { x1: izq, x2: W, y1: y, y2: y, class: 'guia' });
      nodo('text', { x: izq - 6, y: y + 4, 'text-anchor': 'end', class: 'eje' }, palabra);
    });
  }
  const descripcion = [];
  valores.forEach((v, i) => {
    const x = izq + i * ancho + ancho * 0.18;
    const w = ancho * 0.64;
    nodo('text', { x: x + w / 2, y: H - 6, 'text-anchor': 'middle', class: 'eje' }, MESES_CORTOS[i][0].toUpperCase());
    if (v === null) {
      nodo('rect', { x, y: H - abajo - 2, width: w, height: 2, rx: 1, class: 'barra-vacia' });
      return;
    }
    const h = Math.max(3, alto(v));
    nodo('rect', { x, y: H - abajo - h, width: w, height: h, rx: Math.min(6, w / 2), class: `barra-${m.color}` });
    if (metrica === 'entreno' || escala === 10) {
      nodo('text', { x: x + w / 2, y: H - abajo - h - 5, 'text-anchor': 'middle', class: 'valor-barra' }, formato(Math.round(v * 10) / 10));
    }
    descripcion.push(`${MESES_CORTOS[i]}: ${formato(Math.round(v * 10) / 10)}`);
  });
  svg.setAttribute('aria-label', `${m.nombre} en ${año}. ${descripcion.join(', ') || 'Sin datos todavía'}`);
  $('#ev-grafico').replaceChildren(svg);
  $('#ev-nota').textContent = !descripcion.length ? 'Aún no hay datos este año. Irán apareciendo poco a poco.'
    : metrica === 'entreno' ? 'Sesiones de cada mes.'
    : metrica === 'confianza' ? 'Tu valoración de cada mes, del 1 al 10.'
    : 'Media de cada mes, sin contar las semanas sin valorar.';
}

// ── Mi cuerpo: foto opcional y confianza, mes a mes ──
const urls = new Map();

async function urlFoto(m) {
  if (urls.has(m)) return urls.get(m);
  const blob = await leerFoto(m).catch(() => null);
  const url = blob ? URL.createObjectURL(blob) : null;
  urls.set(m, url);
  return url;
}

function olvidarUrl(m) {
  if (urls.get(m)) URL.revokeObjectURL(urls.get(m));
  urls.delete(m);
}

/** Reduce la foto (máx. 1400 px) para que ocupe poco en el iPhone. */
async function reducir(fichero) {
  const url = URL.createObjectURL(fichero);
  try {
    const img = await new Promise((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = ko;
      i.src = url;
    });
    const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(img.naturalWidth * k);
    lienzo.height = Math.round(img.naturalHeight * k);
    lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
    return await new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function ponerFoto(m, fichero) {
  if (S.DEMO) return avisar('En el ejemplo no se guardan fotos.');
  try {
    const blob = await reducir(fichero);
    await guardarFoto(m, blob);
    olvidarUrl(m);
    cambiar(null, (e) => { (e.meses[m] ??= {}).foto = true; });
  } catch {
    avisar('No se ha podido guardar la foto.');
  }
}

async function quitarFoto(m) {
  const copia = await leerFoto(m).catch(() => null);
  await borrarFoto(m).catch(() => {});
  olvidarUrl(m);
  if (S.estado.meses[m]) delete S.estado.meses[m].foto;
  persistir();
  repintar();
  ofrecerDeshacer('Foto eliminada', async () => {
    if (!copia) return;
    await guardarFoto(m, copia);
    (S.estado.meses[m] ??= {}).foto = true;
    persistir();
    repintar();
  });
}

let turnoCuerpo = 0;

async function pintarCuerpo() {
  const actual = mesDeFecha(hoy());
  mes ??= actual;
  const turno = ++turnoCuerpo;
  const primero = `${primerAño(semanaHoy().año)}-01`;
  const datos = S.estado.meses[mes] ?? {};
  const url = datos.foto ? await urlFoto(mes) : null;
  // Si mientras se leía la foto se cambió de mes, este pintado ya no vale
  if (turno !== turnoCuerpo) return;

  const entrada = el('input', { type: 'file', accept: 'image/*', hidden: true });
  entrada.addEventListener('change', () => { if (entrada.files[0]) ponerFoto(mes, entrada.files[0]); });

  $('#ev-cuerpo').replaceChildren(
    el('div', { class: 'selector-mes' },
      el('button', { type: 'button', class: 'paso', disabled: mes <= primero, 'aria-label': 'Mes anterior', onclick: () => { mes = mesVecino(mes, -1); pintarCuerpo(); } }, '‹'),
      el('span', { class: 'mes-nombre' }, nombreMes(mes)),
      el('button', { type: 'button', class: 'paso', disabled: mes >= actual, 'aria-label': 'Mes siguiente', onclick: () => { mes = mesVecino(mes, 1); pintarCuerpo(); } }, '›')),
    url
      ? el('img', { class: 'foto-mes', src: url, alt: `Mi foto de ${nombreMes(mes)}` })
      : el('div', { class: 'foto-vacia' }, ico('camara'), el('span', {}, 'Foto del mes, si te apetece. Solo se guarda en este iPhone.')),
    el('div', { class: 'fila-botones' },
      el('label', { class: 'secundario boton-fichero' }, url ? 'Cambiar foto' : 'Añadir foto', entrada),
      url ? el('button', { type: 'button', class: 'secundario', onclick: () => quitarFoto(mes) }, 'Eliminar foto') : null),
    el('h2', { class: 'pregunta-media' }, '¿Cómo me siento con mi cuerpo este mes?'),
    deslizador(datos.confianza ?? null, (n) => cambiar(null, (e) => {
      const d = (e.meses[mes] ??= {});
      if (n === null) delete d.confianza;
      else d.confianza = n;
    }), {
      id: `cuerpo-${mes}`, icono: 'cuidado', color: 'menta', extremos: ['Muy incómoda', 'Muy a gusto'],
      etiqueta: '¿Cómo me siento con mi cuerpo este mes? Del 1, muy incómoda, al 10, muy a gusto',
    }));

  pintarComparar();
}

function pintarComparar() {
  const conFoto = Object.keys(S.estado.meses).filter((m) => S.estado.meses[m].foto).sort();
  const caja = $('#ev-comparar');
  if (conFoto.length < 2) {
    caja.replaceChildren(el('span', { class: 'etiqueta' }, ico('comparar'), 'Comparar dos meses'),
      el('p', { class: 'sub' }, 'Cuando tengas fotos de dos meses, podrás verlas una al lado de la otra.'));
    return;
  }
  if (!conFoto.includes(comparar[0])) comparar[0] = conFoto[0];
  if (!conFoto.includes(comparar[1]) || comparar[1] === comparar[0]) comparar[1] = conFoto[conFoto.length - 1];
  const selector = (i) => {
    const s = el('select', { class: 'campo', 'aria-label': i ? 'Segundo mes' : 'Primer mes' },
      conFoto.map((m) => el('option', { value: m, selected: m === comparar[i] }, nombreMes(m))));
    s.addEventListener('change', () => { comparar[i] = s.value; });
    return s;
  };
  caja.replaceChildren(
    el('span', { class: 'etiqueta' }, ico('comparar'), 'Comparar dos meses'),
    el('div', { class: 'fila-botones' }, selector(0), selector(1)),
    el('button', { type: 'button', class: 'secundario', onclick: abrirComparacion }, 'Ver una al lado de la otra'));
}

async function abrirComparacion() {
  if (comparar[0] === comparar[1]) {
    avisar('Elige dos meses distintos para compararlos.');
    return;
  }
  const piezas = await Promise.all(comparar.map(async (m) => el('figure', {},
    el('img', { src: await urlFoto(m), alt: `Foto de ${nombreMes(m)}` }),
    el('figcaption', {}, nombreMes(m), Number.isInteger(S.estado.meses[m]?.confianza) ? ` · ${S.estado.meses[m].confianza}/10` : ''))));
  $('#vc-fotos').replaceChildren(...piezas);
  $('#ventana-comparar').showModal();
}

export function pintar() {
  const actual = semanaHoy().año;
  año ??= actual;
  selectorAño($('#ev-año'), año, primerAño(actual), actual, (n) => { año = n; pintar(); });
  pintarResumen();
  pintarCuadricula();
  pintarGrafico();
  pintarCuerpo();
}

// Si se borra todo (al recuperar una copia), las fotos en memoria ya no valen
export function olvidarFotos() {
  [...urls.keys()].forEach(olvidarUrl);
}

