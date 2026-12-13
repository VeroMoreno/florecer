// Semanas de lunes a domingo, numeradas como en el calendario europeo (ISO 8601).
// Una semana es del año y del mes en que cae su jueves: así 2026 tiene 53 semanas
// y la semana 1 de 2027 empieza el lunes 4 de enero.

const DIA = 864e5;

/** Fecha local a medianoche, sin horas. */
export function sinHora(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function lunesDe(d) {
  const f = sinHora(d);
  f.setDate(f.getDate() - ((f.getDay() + 6) % 7));
  return f;
}

/** { año, n, clave, lunes, domingo, jueves } de la semana que contiene d. */
export function semanaDe(d) {
  const lunes = lunesDe(d);
  const jueves = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 3);
  const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6);
  const año = jueves.getFullYear();
  const primerJueves = new Date(año, 0, 1 + ((4 - new Date(año, 0, 1).getDay() + 7) % 7));
  const n = Math.round((jueves - primerJueves) / (7 * DIA)) + 1;
  return { año, n, clave: claveSemana(año, n), lunes, domingo, jueves };
}

export function claveSemana(año, n) {
  return `${año}-S${String(n).padStart(2, '0')}`;
}

/** La semana a partir de su clave «2027-S04». */
export function semanaDeClave(clave) {
  const [año, n] = clave.split('-S').map(Number);
  const { lunes } = semanaDe(new Date(año, 0, 4)); // el 4 de enero siempre está en la semana 1
  return semanaDe(new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + (n - 1) * 7));
}

/** Cuántas semanas tiene el año: 52 o 53. El 28 de diciembre siempre cae en la última. */
export function semanasDelAño(año) {
  return semanaDe(new Date(año, 11, 28)).n;
}

export function semanaAnterior(s) {
  return semanaDe(new Date(s.lunes.getFullYear(), s.lunes.getMonth(), s.lunes.getDate() - 7));
}

/** Trimestre de la semana (0 a 3), según el mes de su jueves. */
export function trimestre(s) {
  return Math.floor(s.jueves.getMonth() / 3);
}

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** «25–31 de enero» o «29 de diciembre – 4 de enero». */
export function rango(s) {
  const a = s.lunes, b = s.domingo;
  if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${b.getDate()} de ${MESES[b.getMonth()]}`;
  return `${a.getDate()} de ${MESES[a.getMonth()]} – ${b.getDate()} de ${MESES[b.getMonth()]}`;
}

export function semanaSiguiente(s) {
  return semanaDe(new Date(s.lunes.getFullYear(), s.lunes.getMonth(), s.lunes.getDate() + 7));
}

/** Todas las semanas de un año, de la 1 a la 52 o 53. */
export function semanasDe(año) {
  return Array.from({ length: semanasDelAño(año) }, (_, i) => semanaDeClave(claveSemana(año, i + 1)));
}

/** El mes de la semana («2027-01»), según su jueves. */
export function mesDe(s) {
  return `${s.jueves.getFullYear()}-${String(s.jueves.getMonth() + 1).padStart(2, '0')}`;
}

/** ¿Es la última semana de su mes? Ahí la revisión pregunta por la confianza corporal. */
export function esUltimaDelMes(s) {
  return mesDe(semanaSiguiente(s)) !== mesDe(s);
}

export function mesDeFecha(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** «enero de 2027», o «enero» si se pide corto. */
export function nombreMes(clave, conAño = true) {
  const [a, m] = clave.split('-').map(Number);
  return conAño ? `${MESES[m - 1]} de ${a}` : MESES[m - 1];
}

export function mesVecino(clave, salto) {
  const [a, m] = clave.split('-').map(Number);
  return mesDeFecha(new Date(a, m - 1 + salto, 1));
}

/** «AAAA-MM-DD» en hora local. */
export function fechaISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** «12 de enero» (o «12 de enero de 2026» si es de otro año). */
export function fechaLarga(iso, añoActual) {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return a === añoActual ? `${d} de ${MESES[m - 1]}` : `${d} de ${MESES[m - 1]} de ${a}`;
}

export const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
