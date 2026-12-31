/* Registro de Empresas DVEN
   Página estática (GitHub Pages) + Supabase. Las tablas son privadas: todo pasa por las funciones emp_*,
   que validan la cuenta de quien está conectado (ver supabase.sql). */
'use strict';
const SUPABASE_URL = 'https://tsobrsncdktekjjfdnaf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_S7CUosrgZrqYTfnLZqHYPg_dUhNKkeK';
const EXCELJS = ['https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js', 'sha384-Pqp51FUN2/qzfxZxBCtF0stpc9ONI6MYZpVqmo8m20SoaQCzf+arZvACkLkirlPz'];

/* ---------------- listas ---------------- */
const TIPOS = [['PERMANENTE', 'Permanente'], ['NO PERMANENTE', 'No permanente'], ['PROVEEDOR', 'Proveedor']];
const DIRS = ['SUPERINTENDENCIA DE OPERACIONES', 'SUPERINTENDENCIA DE MANTENIMIENTO Y PROYECTOS', 'DIRECCIÓN DE SERVICIOS Y LOGÍSTICA', 'DIRECCIÓN DE ABASTECIMIENTO',
  'DIRECCIÓN DE SEGURIDAD Y SALUD OCUPACIONAL', 'DIRECCIÓN DE GESTIÓN PERSONAS', 'DIRECCIÓN GESTIÓN COMUNITARIA', 'DIRECCIÓN DE COMUNICACIONES', 'DIRECCIÓN DE AMBIENTE Y TERRITORIO'];
const LBL = { empresa: 'Empresa', contrato: 'N° de contrato', tipo: 'Tipo de empresa', direccion: 'Dirección / Superintendencia', servicio: 'Nombre del contrato', inicio: 'Inicio de contrato', termino: 'Término de contrato',
  admin_codelco: 'Administrador de contrato Codelco', correo_admin: 'Correo administrador de contrato EECC', asesor: 'Asesor de prevención de riesgos', correo_asesor: 'Correo asesor de prevención', subcontrato_de: 'Subcontrato de' };
/* columnas de la tabla: [campo, título, ancho, tiene filtro] */
const COLS = [['empresa', 'Empresa', 12, 1], ['contrato', 'N° contrato', 7.6, 1], ['tipo', 'Tipo', 11.2, 1], ['direccion', 'Dirección / Superint.', 12, 1], ['servicio', 'Nombre contrato', 14.6, 1], ['inicio', 'Inicio', 7.4, 1],
  ['termino', 'Término', 9.4, 1], ['admin_codelco', 'Adm. contrato Codelco', 10, 1], ['correo_admin', 'Correo adm. EECC', 10, 0], ['asesor', 'Asesor prevención y correo', 12, 1]];
const SUB = 'subcontrato_de', FILTROS = [...COLS.filter(c => c[3]).map(c => c[0]), SUB], FECHA = { inicio: 1, termino: 1 }, VACIO = '\u0000';
const AVISO = 90;   /* días de anticipación para "por vencer" */

/* ---------------- utilidades ---------------- */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fmt = iso => iso ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}` : '';
const dias = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const plano = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const limpio = s => String(s ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
const cmp = (a, b) => a.localeCompare(b, 'es', { numeric: true });
const tipoTxt = t => (TIPOS.find(x => x[0] === t) || ['', t])[1];
const ancha = () => window.matchMedia('(min-width:1000px)').matches;
const svg = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  back: svg('<path d="M19 12H5M11 18l-6-6 6-6"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'), dl: svg('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>'),
  save: svg('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>'), trash: svg('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
  edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'), lupa: svg('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'),
  fil: svg('<path d="M3 5h18l-7 8v6l-4 2v-8z"/>'), ab: svg('<path d="m6 9 6 6 6-6"/>')
};
function toast(msg, err) { const t = $('#toast'); t.textContent = msg; t.classList.toggle('err', !!err); t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), err || msg.length > 80 ? 8000 : 3200); }
function modal(title, text, buttons) {
  return new Promise(res => {
    const m = $('#modal'), antes = document.activeElement;
    m.innerHTML = `<div class="modal"><div class="cd" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3><p>${text}</p><div class="ctas">${buttons.map((b, i) => `<button type="button" class="cta sm ${b.cls || ''}" data-i="${i}">${esc(b.t)}</button>`).join('')}</div></div></div>`;
    const fin = v => { m.innerHTML = ''; if (antes && antes.isConnected) antes.focus(); res(v); };
    m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => fin(buttons[+b.dataset.i].v));
    m.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); fin(buttons[buttons.length - 1].v); } };
    m.querySelector('[data-i]').focus();
  });
}

/* ---------------- datos ---------------- */
/* Sesión: la misma cuenta del MUP y del Reporte de Incidentes, que comparten 'mup_sesion' por estar en el mismo sitio.
   La base decide quién puede entrar (tabla sso_acceso) y anota el nombre de la cuenta en cada cambio. */
const TK = 'mup_sesion';
const leerSesion = () => { try { return localStorage.getItem(TK) || ''; } catch (e) { return ''; } };
const guardarSesion = t => { try { t ? localStorage.setItem(TK, t) : localStorage.removeItem(TK); } catch (e) { } };
try { ['inc_clave', 'inc_nombre'].forEach(k => localStorage.removeItem(k)); } catch (e) { }   // contraseña compartida que se usaba antes
let TOKEN = leerSesion(), QUIEN = '';
let EM = [], LOADED = false;
async function llamar(fn, args) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(TOKEN ? { 'x-mup-sesion': TOKEN } : {}) }, body: JSON.stringify(args) });
  const d = await r.json().catch(() => null);
  if (!r.ok) { const e = new Error((d && d.message) || `error ${r.status}`); e.code = d && d.code; throw e; }
  return d;
}
async function rpc(fn, args) {
  try { return await llamar(fn, args); }
  catch (e) {
    if (e.code === '28000') salir('Tu sesión venció. Vuelve a ingresar.', true);
    else if (e.code === '42501') salir('Tu cuenta ya no tiene acceso a esta sección.');
    throw e;
  }
}
async function cargar() { EM = await rpc('emp_datos', {}); LOADED = true; setLive(true); }
function setLive(ok) { const l = $('#live'); l.className = 'live ' + (ok ? 'ok' : 'err'); l.textContent = ok ? 'En vivo' : 'Sin conexión'; }
function poner(fila) { const i = EM.findIndex(e => e.id === fila.id); if (i < 0) EM.push(fila); else EM[i] = fila; }
/* subcontratos: subcontrato_de guarda el id del registro (empresa y contrato) principal */
const nomC = e => `${e.empresa} · ${e.contrato || 'sin contrato'}`;
const padre = e => e[SUB] ? EM.find(x => x.id === e[SUB]) : null;
const hijos = id => EM.filter(e => e[SUB] === id).sort((a, b) => cmp(a.empresa, b.empresa));
const subTxt = id => { const p = EM.find(x => x.id === +id); return p ? nomC(p) : '(registro eliminado)'; };
const errTxt = e => /Failed to fetch|NetworkError|Load failed/i.test(e.message) ? 'No hay conexión. Revisa tu internet y vuelve a intentarlo.' : e.message;

function vigencia(e, hoy = hoyISO()) {
  if (!e.termino) return e.inicio && e.inicio > hoy ? { t: 'Por iniciar', c: 'grp', k: 'fut' } : null;
  const d = dias(hoy, e.termino);
  if (d < 0) return { t: 'Vencido', c: 'nop', k: 'ven' };
  if (d <= AVISO) return { t: d === 0 ? 'Vence hoy' : `Vence en ${d} día${d === 1 ? '' : 's'}`, c: 'yep', k: 'pv' };
  if (e.inicio && e.inicio > hoy) return { t: 'Por iniciar', c: 'grp', k: 'fut' };
  return { t: 'Vigente', c: 'okp', k: 'vig' };
}

/* ---------------- filtros ---------------- */
const nuevoF = () => Object.fromEntries(FILTROS.map(k => [k, FECHA[k] ? { d: '', h: '', sin: false, est: '' } : new Set()]));
let F = nuevoF(), Q = '', ORD = { k: 'empresa', d: 1 }, POP = null, NUEVA = null, VERF = false;
const activo = k => FECHA[k] ? !!(F[k].d || F[k].h || F[k].sin || F[k].est) : F[k].size > 0;
function pasa(e, k) {
  if (!activo(k)) return true;
  if (k === SUB) return F[k].has(e[k] ? 'S' : 'P') || (!!e[k] && F[k].has(String(e[k])));
  if (!FECHA[k]) return F[k].has(e[k] || VACIO);
  const f = F[k], v = e[k];
  if (!v) return f.sin;
  if (!(f.d || f.h || f.est)) return false;
  if ((f.d && v < f.d) || (f.h && v > f.h)) return false;
  if (f.est) { const n = dias(hoyISO(), v); if (f.est === 'ven' ? n >= 0 : n < 0 || n > +f.est) return false; }
  return true;
}
function busca(e) {
  if (!Q.trim()) return true;
  const t = plano(Object.keys(LBL).map(k => FECHA[k] ? fmt(e[k]) : k === SUB ? (e[k] ? 'SUBCONTRATO ' + subTxt(e[k]) : '') : e[k]).join(' ')); return plano(Q).split(/\s+/).filter(Boolean).every(p => t.includes(p));
}
const filtradas = (menos) => EM.filter(e => busca(e) && FILTROS.every(k => k === menos || pasa(e, k)));
function lista() {
  const { k, d } = ORD;
  return filtradas().sort((a, b) => { const x = a[k] || '', y = b[k] || ''; if (!x !== !y) return x ? -1 : 1; return d * cmp(x, y) || cmp(a.empresa, b.empresa) || cmp(a.contrato || '', b.contrato || ''); });
}
const EST = [['ven', 'Vencidos'], ['30', 'Vencen en 30 días'], ['90', 'Vencen en 90 días']];
const valTxt = (k, v) => v === VACIO ? (k === 'admin_codelco' ? 'Pendiente' : '(Sin dato)') : k === 'tipo' ? tipoTxt(v) : k !== SUB ? v : v === 'P' ? 'Contratos principales' : v === 'S' ? 'Todos los subcontratos' : 'De ' + subTxt(v);
function resumen(k) {
  if (!activo(k)) return FECHA[k] ? 'Todas' : 'Todos';
  if (!FECHA[k]) return F[k].size === 1 ? valTxt(k, [...F[k]][0]) : `${F[k].size} elegidos`;
  const f = F[k], p = [];
  if (f.est) p.push(EST.find(x => x[0] === f.est)[1]);
  if (f.d || f.h) p.push(f.d && f.h ? `${fmt(f.d)} a ${fmt(f.h)}` : f.d ? `Desde ${fmt(f.d)}` : `Hasta ${fmt(f.h)}`);
  if (f.sin) p.push('Sin fecha');
  return p.join(' + ');
}
const botonF = (k, lbl) => `<button type="button" class="ff ${activo(k) ? 'on' : ''}" data-f="${k}" aria-haspopup="dialog" title="${esc(LBL[k])}: ${esc(resumen(k))}" aria-label="Filtrar por ${esc(LBL[k])}: ${esc(resumen(k))}"><span>${lbl && !activo(k) ? esc(lbl) : esc(resumen(k))}</span>${ICON.ab}</button>`;
function abrirPop(k, btn) {
  const p = $('#pop'); POP = k; p.hidden = false; p.setAttribute('aria-label', 'Filtro: ' + LBL[k]);
  if (FECHA[k]) {
    const f = F[k];
    p.innerHTML = `<h4>${esc(LBL[k])}</h4>${k === 'termino' ? `<div class="qk">${EST.map(([v, t]) => `<button type="button" data-est="${v}" class="${f.est === v ? 'on' : ''}" aria-pressed="${f.est === v}">${t}</button>`).join('')}</div>` : ''}
     <div class="rng"><label>Desde<input type="date" data-r="d" value="${f.d}"></label><label>Hasta<input type="date" data-r="h" value="${f.h}"></label></div>
     <label class="sf"><input type="checkbox" data-sin ${f.sin ? 'checked' : ''}> Sin fecha registrada</label>`;
  } else {
    p.innerHTML = `<h4>${esc(LBL[k])}</h4><input type="search" placeholder="Buscar en la lista…" aria-label="Buscar en la lista" data-pq><div class="opl"></div>`;
    opciones(''); if (new Set(EM.map(e => e[k])).size <= 8 || k === SUB) $('[data-pq]', p).hidden = true;
  }
  p.insertAdjacentHTML('beforeend', '<div class="pf"><button type="button" class="cta sm ghost2" data-plimpiar>Limpiar</button><button type="button" class="cta sm te" data-plisto>Listo</button></div>');
  const r = btn.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
  p.style.left = Math.max(10, Math.min(r.left, innerWidth - w - 10)) + 'px'; p.style.top = Math.max(10, Math.min(r.bottom + 6, innerHeight - h - 10)) + 'px';
  if (ancha()) { const q = $('[data-pq]:not([hidden])', p) || $('input,button', p); q.focus(); }
}
function opciones(q) {
  const k = POP, n = new Map(), mas = v => n.set(v, (n.get(v) || 0) + 1); if (k === SUB) { n.set('P', 0); n.set('S', 0); }
  filtradas(k).forEach(e => { if (k !== SUB) return mas(e[k] || VACIO); mas(e[k] ? 'S' : 'P'); if (e[k]) mas(String(e[k])); });
  F[k].forEach(v => { if (!n.has(v)) n.set(v, 0); });
  const orden = k === 'tipo' ? (a, b) => TIPOS.findIndex(t => t[0] === a) - TIPOS.findIndex(t => t[0] === b) : k === SUB ? (a, b) => { const o = v => v === 'P' ? 0 : v === 'S' ? 1 : 2; return o(a) - o(b) || cmp(subTxt(a), subTxt(b)); } : (a, b) => a === VACIO ? 1 : b === VACIO ? -1 : cmp(a, b);
  const L = [...n.keys()].sort(orden).filter(v => plano(valTxt(k, v)).includes(plano(q).trim()));
  $('#pop .opl').innerHTML = L.map(v => `<label><input type="checkbox" value="${esc(v === VACIO ? '' : v)}" ${F[k].has(v) ? 'checked' : ''}><span>${esc(valTxt(k, v))}</span><small>${n.get(v)}</small></label>`).join('') || '<div class="empty">Sin coincidencias</div>';
}
function cerrarPop() { if (!POP) return; const k = POP; POP = null; $('#pop').hidden = true; const b = $$(`[data-f="${k}"]`).find(x => x.offsetParent); if (b) b.focus({ preventScroll: true }); }
$('#pop').addEventListener('input', e => {
  const t = e.target, k = POP; if (!k) return;
  if ('pq' in t.dataset) return opciones(t.value);
  if (t.dataset.r) F[k][t.dataset.r] = t.value; else if ('sin' in t.dataset) F[k].sin = t.checked;
  else { const v = t.value || VACIO; t.checked ? F[k].add(v) : F[k].delete(v); }
  pintarLista();
});
$('#pop').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !POP) return; const k = POP;
  if (b.dataset.est) { F[k].est = F[k].est === b.dataset.est ? '' : b.dataset.est; $$('[data-est]', $('#pop')).forEach(x => { const on = x.dataset.est === F[k].est; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); pintarLista(); }
  if ('plimpiar' in b.dataset) { F[k] = nuevoF()[k]; pintarLista(); cerrarPop(); }
  if ('plisto' in b.dataset) cerrarPop();
});
document.addEventListener('pointerdown', e => { if (POP && !e.target.closest('#pop') && !e.target.closest('[data-f]')) cerrarPop(); });
window.addEventListener('resize', () => { if (POP && ancha()) cerrarPop(); });

/* ---------------- navegación ---------------- */
let V = 'lista', FORM = null, SKIP = false, PREV = location.hash;
function ruta() { const h = location.hash.replace(/^#\/?/, ''); if (/^empresa\/\d+$/.test(h)) return { v: 'ficha', id: +h.split('/')[1] }; if (h === 'nueva') return { v: 'ficha', id: null }; return { v: 'lista' }; }
const ir = h => { if (location.hash !== '#/' + h) location.hash = '#/' + h; else render(); };
window.addEventListener('hashchange', async () => {
  if (SKIP) { SKIP = false; PREV = location.hash; return; }
  if (FORM && FORM.dirty) {
    const dest = location.hash; SKIP = true; location.hash = PREV;
    const r = await modal('Tienes cambios sin guardar', 'Si sales ahora, los cambios de esta empresa se pierden.', [{ t: 'Guardar y salir', v: 'g' }, { t: 'Salir sin guardar', v: 'd', cls: 'danger' }, { t: 'Seguir editando', v: 'c', cls: 'ghost2' }]);
    if (r === 'g') { if (await guardar(false, true)) location.hash = dest; }
    if (r === 'd') { FORM.dirty = false; location.hash = dest; }
    return;
  }
  PREV = location.hash; render();
});
window.addEventListener('beforeunload', e => { if (FORM && FORM.dirty) { e.preventDefault(); e.returnValue = ''; } });
function render() {
  if (!LOADED) return; cerrarPop();
  const r = ruta(); V = r.v;
  $$('.rail [data-go]').forEach(b => { const on = b.dataset.go === (V === 'ficha' && !r.id ? 'nueva' : 'lista'); b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  kpis(); if (V === 'ficha') vFicha(r.id); else { FORM = null; vLista(); }
  window.scrollTo({ top: 0, behavior: 'instant' });
}
/* mantiene la cabecera en una sola fila */
function ajustarCabecera() {
  const t = $('.top'), cabe = () => t.scrollWidth <= t.clientWidth + 1 && [...t.children].every(e => e.getBoundingClientRect().right <= t.getBoundingClientRect().right + 1);
  let n = 0; t.classList.remove('c1', 'c2', 'c3', 'c4', 'c5', 'c6');
  while (!cabe() && n < 6) { n++; for (let i = 1; i <= n; i++) t.classList.add('c' + i); }
}
window.addEventListener('resize', ajustarCabecera); if (document.fonts) document.fonts.ready.then(ajustarCabecera);
function kpis() {
  const n = t => EM.filter(e => e.tipo === t).length, v = k => EM.filter(e => { const x = vigencia(e); return x && x.k === k; }).length;
  const chip = (k, b, l, c) => `<button type="button" data-kp="${k}" class="${c}" title="Ver: ${l.replace('<br>', ' ')}"><span class="kn"><b>${b}</b></span><span class="kt">${l}</span></button>`;
  $('#kp').innerHTML = chip('PERMANENTE', n('PERMANENTE'), 'Contratos<br>permanentes', 'te') + chip('NO PERMANENTE', n('NO PERMANENTE'), 'No<br>permanentes', '') + chip('PROVEEDOR', n('PROVEEDOR'), 'Proveedores', 'or') + chip('90', v('pv'), `Vencen en<br>${AVISO} días`, '') + chip('ven', v('ven'), 'Contratos<br>vencidos', 'rd');
  requestAnimationFrame(ajustarCabecera);
}
const head = (small, title, act = '') => { $('#rt').innerHTML = `<small>${esc(small)}</small>${esc(title)}`; $('#hact').innerHTML = act; };

/* ---------------- lista ---------------- */
const selTipo = e => `<select class="tp ${e.tipo.replace(' ', '_')}" data-tipo="${e.id}" aria-label="Tipo de ${esc(e.empresa)}">${TIPOS.map(([v, t]) => `<option value="${v}" ${v === e.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
const correo = c => c ? `<a class="ml" href="mailto:${esc(encodeURIComponent(c.toLowerCase()).replace(/%40/g, '@'))}">${esc(c.toLowerCase())}</a>` : '—';
const chipS = e => { const p = padre(e), h = hijos(e.id); return (p ? `<span class="sbc">Subcontrato de <button type="button" data-edit="${p.id}" title="Abrir ${esc(nomC(p))}">${esc(p.empresa)}</button><br>${esc(p.contrato || 'sin contrato')}</span>` : '') + (h.length ? `<span class="sbc pr">Subcontrato${h.length > 1 ? 's' : ''}: ${h.map(x => `<button type="button" data-edit="${x.id}" title="Abrir ${esc(nomC(x))}">${esc(x.empresa)}</button>`).join(', ')}</span>` : ''); };
const admC = e => e.admin_codelco ? esc(e.admin_codelco) : '<span class="st yep">Pendiente</span>';
const chipV = e => { const v = vigencia(e); return v ? `<span class="st ${v.c}">${v.t}</span>` : ''; };
function vLista() {
  const emp = new Set(EM.map(e => e.empresa)).size;
  head(`${EM.length} contratos · ${emp} empresas`, 'Lista de empresas', `<button type="button" class="cta sm ghost2 xl" data-xls>${ICON.dl}Descargar Excel</button><button type="button" class="cta sm" data-go="nueva">${ICON.plus}Agregar empresa</button>`);
  $('#view').innerHTML = `<div class="fb"><div class="srch">${ICON.lupa}<input type="search" id="q" placeholder="Buscar empresa, contrato, persona o correo…" aria-label="Buscar" value="${esc(Q)}"></div>
    <span class="fsub" id="fsub"></span><button type="button" class="cta sm ghost2 bfil" id="bf" aria-expanded="${VERF}"></button><span id="chs" style="display:contents"></span><span class="cnt" id="cnt" aria-live="polite"></span><div class="fgrid ${VERF ? 'on' : ''}" id="fg"></div></div><div id="res"></div>`;
  $('#q').oninput = e => { Q = e.target.value; pintarLista(); };
  $('#bf').onclick = () => { VERF = !VERF; $('#fg').classList.toggle('on', VERF); $('#bf').setAttribute('aria-expanded', VERF); };
  pintarLista();
}
function pintarLista() {
  if (V !== 'lista' || !$('#res')) return;
  const L = lista(), act = FILTROS.filter(activo), tw = $('.vtw'), pos = tw ? [tw.scrollLeft, tw.scrollTop] : null;
  $('#cnt').textContent = L.length === EM.length ? `${L.length} contratos` : `${L.length} de ${EM.length} contratos`;
  $('#bf').innerHTML = `${ICON.fil}Filtros${act.length ? ` (${act.length})` : ''}`;
  $('#chs').innerHTML = act.map(k => `<button type="button" class="fch" data-quitar="${k}" aria-label="Quitar filtro ${esc(LBL[k])}"><span>${esc(LBL[k].split(' / ')[0])}: ${esc(resumen(k))}</span><i>×</i></button>`).join('') + (act.length || Q ? '<button type="button" class="lnk" data-limpiar>Limpiar filtros</button>' : '');
  $('#fg').innerHTML = COLS.filter(c => c[3]).map(c => botonF(c[0], c[0] === 'asesor' ? 'Asesor prevención' : c[1])).join('') + botonF(SUB, 'Subcontratos');
  $('#fsub').innerHTML = botonF(SUB, 'Subcontratos');
  const nada = '<div class="empty">Ninguna empresa coincide con los filtros. <button type="button" class="open" data-limpiar>Limpiar filtros</button></div>';
  if (ancha()) {
    $('#res').innerHTML = `<div class="vtw"><table class="vt"><colgroup>${COLS.map(c => `<col style="width:${c[2]}%">`).join('')}<col style="width:3.8%"></colgroup><thead><tr>${COLS.map(([k, t, , f]) =>
      `<th scope="col" aria-sort="${ORD.k === k ? (ORD.d > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="so" data-ord="${k}" title="Ordenar por ${esc(LBL[k])}">${t}${ORD.k === k ? `<span class="ar">${ORD.d > 0 ? '▲' : '▼'}</span>` : ''}</button>${f ? botonF(k) : '<div style="height:34px"></div>'}</th>`).join('')}<th><span style="display:block;height:58px"></span></th></tr></thead><tbody>${L.map(e =>
      `<tr data-id="${e.id}" class="${NUEVA === e.id ? 'nv' : ''}"><td class="e1">${esc(e.empresa)}${chipS(e)}</td><td class="ct">${esc(e.contrato || '—')}</td><td>${selTipo(e)}</td><td>${esc(e.direccion || '—')}</td><td title="${esc(e.servicio)}"><div class="cl">${esc(e.servicio || '—')}</div></td><td class="nw">${fmt(e.inicio) || '—'}</td><td>${`<span class="nw">${fmt(e.termino) || 'Sin fecha'}</span><br>`}${chipV(e)}</td><td>${admC(e)}</td><td>${correo(e.correo_admin)}</td><td>${esc(e.asesor || '—')}<br>${e.correo_asesor ? correo(e.correo_asesor) : ''}</td><td><button type="button" class="ico" data-edit="${e.id}" title="Editar" aria-label="Editar ${esc(e.empresa)}, contrato ${esc(e.contrato)}">${ICON.edit}</button></td></tr>`).join('')}</tbody></table>${L.length ? '' : `<div style="padding:16px">${nada}</div>`}</div>`;
    if (pos) { const n = $('.vtw'); n.scrollLeft = pos[0]; n.scrollTop = pos[1]; }
  } else {
    $('#res').innerHTML = L.length ? `<div class="ecs">${L.map(e => `<article class="ec ${NUEVA === e.id ? 'nv' : ''}"><div class="hd"><div><b>${esc(e.empresa)}</b><small>${esc(e.contrato || 'Sin N° de contrato')}</small>${chipS(e)}</div><button type="button" class="ico" data-edit="${e.id}" aria-label="Editar ${esc(e.empresa)}, contrato ${esc(e.contrato)}">${ICON.edit}</button></div>${selTipo(e)}<p>${esc(e.servicio)}</p>
      <dl><dt>Dirección</dt><dd>${esc(e.direccion || '—')}</dd><dt>Vigencia</dt><dd>${e.inicio || e.termino ? `${fmt(e.inicio) || '—'} a ${fmt(e.termino) || '—'}` : 'Sin fechas'} ${chipV(e)}</dd><dt>Adm. Codelco</dt><dd>${admC(e)}</dd><dt>Adm. EECC</dt><dd>${correo(e.correo_admin)}</dd><dt>Asesor prev.</dt><dd>${esc(e.asesor || '—')}<br>${e.correo_asesor ? correo(e.correo_asesor) : ''}</dd></dl></article>`).join('')}</div>` : nada;
  }
  if (NUEVA) { const n = $('.nv'); if (n) n.scrollIntoView({ block: 'nearest' }); NUEVA = null; }
}
window.matchMedia('(min-width:1000px)').addEventListener('change', () => pintarLista());
async function cambiarTipo(sel) {
  const e = EM.find(x => x.id === +sel.dataset.tipo), nuevo = sel.value; if (!e || e.tipo === nuevo) return;
  sel.disabled = true;
  try {
    const r = await rpc('emp_guardar', { p_fila: { id: e.id, tipo: nuevo }, p_version: e.actualizado });
    if (r.ok) { poner(r.fila); toast(`${e.empresa} · ${e.contrato || 'sin contrato'}: ahora es ${tipoTxt(nuevo).toLowerCase()}`); }
    else { await cargar(); toast(r.conflicto ? `${r.por || 'Otra persona'} modificó esta empresa recién. Se actualizó la lista: revisa y vuelve a elegir.` : 'Esta empresa ya fue eliminada.', true); }
  } catch (x) { toast('No se guardó el tipo: ' + errTxt(x), true); }
  kpis(); pintarLista();
}

/* ---------------- ficha ---------------- */
const CAMPOS = Object.keys(LBL);
const valores = k => [...new Set([...(k === 'direccion' ? DIRS : []), ...EM.map(e => e[k])].filter(Boolean))].sort(cmp);
function vFicha(id) {
  const o = id ? EM.find(e => e.id === id) : null;
  if (id && !o) { FORM = null; head('', 'Empresa no encontrada'); $('#view').innerHTML = `<div class="cd"><div class="empty">Esta empresa ya no está en el registro.</div><button type="button" class="cta sm lt wide" data-go="lista">Volver a la lista</button></div>`; return; }
  if (!FORM || FORM.id !== id) FORM = { id, orig: o ? { ...o } : {}, f: Object.fromEntries(CAMPOS.map(k => [k, (o && o[k]) || ''])), version: o ? o.actualizado : null, sub: !!(o && o[SUB]), dirty: false };
  const f = FORM.f, i = (k, ex = '', req) => `<label class="fld" data-c="${k}"><span>${LBL[k]}${req ? ' <em>*</em>' : ''}</span><input data-k="${k}" value="${esc(f[k])}" ${ex}><small class="er" hidden></small></label>`;
  const fuera = new Set([id]); if (id) for (let n = 0; n !== fuera.size;) { n = fuera.size; EM.forEach(e => { if (fuera.has(e[SUB])) fuera.add(e.id); }); }
  const prin = EM.filter(e => !fuera.has(e.id)).sort((a, b) => cmp(a.empresa, b.empresa) || cmp(a.contrato || '', b.contrato || '')), H = id ? hijos(id) : [];
  const dl = k => `<datalist id="dl_${k}">${valores(k).map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;
  head(o ? `Contrato ${o.contrato || 'sin número'}` : 'Nuevo registro', o ? o.empresa : 'Agregar empresa', `<button type="button" class="cta sm ghost2" data-go="lista">${ICON.back}Volver a la lista</button>${o ? `<button type="button" class="cta sm danger" data-borrar>${ICON.trash}Eliminar</button>` : ''}`);
  $('#view').innerHTML = `<form id="ff" novalidate autocomplete="off">
   <section class="cd sec"><div class="sbar">Tipo de empresa</div><div class="fld" data-c="tipo"><div class="seg" role="radiogroup" aria-label="Tipo de empresa">${TIPOS.map(([v, t]) => `<button type="button" role="radio" class="${v.replace(' ', '_')}" data-seg="${v}" aria-checked="${f.tipo === v}">${t}</button>`).join('')}</div><small class="er" hidden></small></div></section>
   <section class="cd sec"><div class="sbar">¿Es subcontrato?</div><div class="seg s2" role="radiogroup" aria-label="¿Es subcontrato?"><button type="button" role="radio" class="PERMANENTE" data-sub="0" aria-checked="${!FORM.sub}">Contrato principal</button><button type="button" role="radio" class="NO_PERMANENTE" data-sub="1" aria-checked="${FORM.sub}">Subcontrato</button></div>
    <label class="fld" data-c="${SUB}" id="cps" ${FORM.sub ? '' : 'hidden'}><span>Subcontrato de (empresa y contrato ya registrados) <em>*</em></span><select data-k="${SUB}"><option value="">Elige la empresa y el contrato principal…</option>${prin.map(e => `<option value="${e.id}" ${String(e.id) === String(f[SUB]) ? 'selected' : ''}>${esc(nomC(e))}${e.servicio ? ' · ' + esc(e.servicio.length > 60 ? e.servicio.slice(0, 57) + '…' : e.servicio) : ''}</option>`).join('')}</select><small class="er" hidden></small></label>
    ${H.length ? `<p class="hij">Tiene ${H.length === 1 ? 'un subcontrato' : H.length + ' subcontratos'}: ${H.map(x => `<a href="#/empresa/${x.id}">${esc(nomC(x))}</a>`).join(', ')}</p>` : ''}</section>
   <section class="cd sec"><div class="sbar">Empresa y contrato</div><div class="gr3">
    ${i('empresa', 'class="up" list="dl_empresa" maxlength="200"', 1).replace('class="fld"', 'class="fld w2"')}${i('contrato', 'inputmode="numeric" maxlength="40"')}
    <label class="fld w3" data-c="servicio"><span>${LBL.servicio}</span><textarea data-k="servicio" class="up" rows="2" maxlength="600">${esc(f.servicio)}</textarea></label>
    ${i('direccion', 'class="up" list="dl_direccion" maxlength="200"')}${i('inicio', 'type="date"')}${i('termino', 'type="date"')}</div></section>
   <section class="cd sec"><div class="sbar">Responsables</div><div class="gr2">
    ${i('admin_codelco', 'class="up" list="dl_admin_codelco" maxlength="200"')}${i('correo_admin', 'type="email" class="up" inputmode="email" maxlength="200"')}
    ${i('asesor', 'class="up" list="dl_asesor" maxlength="200"')}${i('correo_asesor', 'type="email" class="up" inputmode="email" maxlength="200"')}</div></section>
   ${o ? `<div class="meta">${o.actualizado_por ? `Última modificación: ${esc(o.actualizado_por)}, ${new Date(o.actualizado).toLocaleString('es-CL', { dateStyle: 'long', timeStyle: 'short' })}` : 'Cargado desde la planilla de empresas permanentes'}</div>` : ''}
   ${['empresa', 'direccion', 'admin_codelco', 'asesor'].map(dl).join('')}
   <div class="savebar"><span class="msg" id="msg"></span><button type="submit" class="cta sm" id="gb">${ICON.save}${o ? 'Guardar cambios' : 'Agregar empresa'}</button></div></form>`;
  $('#ff').addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; f[k] = e.target.value; if (k === SUB) heredar(); ensuciar(k); if (e.target.tagName === 'TEXTAREA') alto(e.target); });
  $('#ff').addEventListener('click', e => { const b = e.target.closest('[data-sub]'); if (!b) return; FORM.sub = b.dataset.sub === '1'; $$('[data-sub]').forEach(x => x.setAttribute('aria-checked', x === b)); $('#cps').hidden = !FORM.sub; if (!FORM.sub) { f[SUB] = ''; $('#cps select').value = ''; } ensuciar(SUB); });
  $('#ff').addEventListener('click', e => { const b = e.target.closest('[data-seg]'); if (!b) return; f.tipo = b.dataset.seg; $$('[data-seg]').forEach(x => x.setAttribute('aria-checked', x === b)); ensuciar('tipo'); });
  $('#ff').addEventListener('submit', e => { e.preventDefault(); guardar(); });
  alto($('textarea')); estadoGuardar();
}
/* al elegir el contrato principal completa solo los datos que estén vacíos */
function heredar() {
  const p = EM.find(e => e.id === +FORM.f[SUB]); if (!p) return;
  const L = ['contrato', 'direccion', 'inicio', 'termino', 'admin_codelco'].filter(k => p[k] && !limpio(FORM.f[k]));
  L.forEach(k => { FORM.f[k] = p[k]; $(`#ff [data-k="${k}"]`).value = p[k]; });
  if (L.length) toast('Se completaron los datos vacíos con los del contrato principal. Revísalos antes de guardar.');
}
const alto = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
function ensuciar(k) { FORM.dirty = CAMPOS.some(c => limpio(FORM.f[c]) !== limpio(FORM.orig[c])) || FORM.sub !== !!FORM.orig[SUB]; marcar(k, ''); estadoGuardar(); }
function estadoGuardar() { $('#msg').innerHTML = FORM.dirty ? '<b>Cambios sin guardar</b>' : FORM.id ? 'Sin cambios pendientes' : 'Completa los datos. Solo la empresa y el tipo son obligatorios.'; $('#gb').disabled = !FORM.dirty; }
function marcar(k, t) { const c = $(`[data-c="${k}"]`), s = c && $('.er', c); if (!c) return; c.classList.toggle('miss', !!t); if (s) { s.textContent = t; s.hidden = !t; } }
function validar() {
  const f = FORM.f, E = {}, mail = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;
  if (!limpio(f.empresa)) E.empresa = 'Escribe el nombre de la empresa.';
  if (!f.tipo) E.tipo = 'Elige si es permanente, no permanente o proveedor.';
  if (FORM.sub && !f[SUB]) E[SUB] = 'Elige de qué empresa y contrato es subcontrato.';
  ['correo_admin', 'correo_asesor'].forEach(k => { if (limpio(f[k]) && !mail.test(limpio(f[k]))) E[k] = 'El correo no parece válido.'; });
  if (f.inicio && f.termino && f.termino < f.inicio) E.termino = 'El término no puede ser anterior al inicio.';
  CAMPOS.forEach(k => marcar(k, E[k] || ''));
  const p = CAMPOS.find(k => E[k]); if (p) { const c = $(`[data-c="${p}"]`); ($('input,textarea,select,button', c) || c).focus(); }
  return !p;
}
async function guardar(forzar, quedarse) {
  if (!FORM || FORM.busy) return false;
  if (!validar()) { toast('Revisa los campos marcados en rojo.', true); return false; }
  const F0 = FORM, f = F0.f;
  if (!F0.id && !forzar && EM.some(e => limpio(e.empresa) === limpio(f.empresa) && limpio(e.contrato) === limpio(f.contrato))) {
    if (await modal('Esta empresa ya está registrada', `Ya existe <b>${esc(limpio(f.empresa))}</b> con el mismo número de contrato. ¿Quieres agregarla de todas formas?`, [{ t: 'Agregar igual', v: 1 }, { t: 'Volver', v: 0, cls: 'ghost2' }]) !== 1) return false;
  }
  F0.busy = true; $('#gb').disabled = true; $('#msg').textContent = 'Guardando…';
  try {
    const r = await rpc('emp_guardar', { p_fila: { ...f, ...(F0.id ? { id: F0.id } : {}) }, p_version: forzar ? null : F0.version });
    if (r.ok) { poner(r.fila); F0.dirty = false; NUEVA = r.fila.id; toast(F0.id ? 'Cambios guardados' : 'Empresa agregada'); if (!quedarse) ir('lista'); return true; }
    if (r.eliminada) { toast('Otra persona eliminó esta empresa. No se guardaron los cambios.', true); F0.dirty = false; await cargar(); ir('lista'); return false; }
    F0.busy = false; estadoGuardar();
    const q = await modal('Alguien más editó esta empresa', `${esc(r.por || 'Otra persona')} guardó cambios mientras la editabas (${new Date(r.cuando).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}).`, [{ t: 'Guardar los míos', v: 'm' }, { t: 'Ver los suyos', v: 's', cls: 'lt' }, { t: 'Seguir editando', v: 'c', cls: 'ghost2' }]);
    if (q === 'm') return guardar(true, quedarse);
    if (q === 's') { await cargar(); FORM = null; render(); }
    return false;
  } catch (e) { toast('No se pudo guardar: ' + errTxt(e), true); return false; }
  finally { F0.busy = false; if (FORM === F0 && $('#gb')) estadoGuardar(); }
}
async function borrar() {
  const o = FORM && EM.find(e => e.id === FORM.id); if (!o) return;
  if (await modal('¿Eliminar este registro?', `Se quitará <b>${esc(o.empresa)}</b>, contrato ${esc(o.contrato || 'sin número')}, de la lista. Queda anotado en Últimas modificaciones.${hijos(o.id).length ? ` Sus subcontratos (${hijos(o.id).map(x => esc(x.empresa)).join(', ')}) quedarán como contratos principales.` : ''}`, [{ t: 'Eliminar', v: 1, cls: 'danger' }, { t: 'Cancelar', v: 0, cls: 'ghost2' }]) !== 1) return;
  try { await rpc('emp_eliminar', { p_id: o.id }); if (hijos(o.id).length) await cargar().catch(() => {}); EM = EM.filter(e => e.id !== o.id); FORM.dirty = false; toast('Registro eliminado'); ir('lista'); } catch (e) { toast('No se pudo eliminar: ' + errTxt(e), true); }
}

/* ---------------- historial ---------------- */
const corto = (k, v) => { v = v == null || v === '' ? '(vacío)' : FECHA[k] ? fmt(v) : k === 'tipo' ? tipoTxt(v) : k === SUB ? subTxt(v) : String(v); return v.length > 60 ? v.slice(0, 57) + '…' : v; };
async function historial() {
  $('#lgs').hidden = false; $('#lgd').hidden = false; $('#lgb').innerHTML = '<div class="loading">Cargando…</div>'; $('.lgx').focus();
  try {
    const H = await rpc('emp_historial_lista', { p_limite: 300 }); let dia = '', out = '';
    H.forEach(h => {
      const d = new Date(h.creado), dd = d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      if (dd !== dia) { dia = dd; out += `<div class="lgday">${esc(dd)}</div>`; }
      const a = h.detalle?.antes || {}, b = h.detalle?.despues || {}, x = h.accion === 'eliminar' ? a : b;
      const det = h.accion === 'editar' ? CAMPOS.filter(k => (a[k] ?? '') !== (b[k] ?? '')).map(k => `${LBL[k]}: <s>${esc(corto(k, a[k]))}</s> → ${esc(corto(k, b[k]))}`).join('<br>') || 'Guardado sin cambios'
        : h.accion === 'carga' ? `${h.detalle?.contratos || ''} contratos desde la planilla de empresas permanentes` : `Contrato ${esc(x.contrato || 'sin número')} · ${esc(tipoTxt(x.tipo))}`;
      const tit = h.accion === 'carga' ? 'Carga inicial' : `${{ crear: 'Agregó', editar: 'Editó', eliminar: 'Eliminó' }[h.accion]} ${x.empresa || ''}`;
      out += `<div class="lgi"><span class="lgic ${esc(h.accion)}">${{ crear: ICON.plus, eliminar: ICON.trash, carga: ICON.dl }[h.accion] || ICON.edit}</span><div><div class="lgti">${esc(tit)}<time>${d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}</time></div><div class="lgd1">${h.quien ? `<b>${esc(h.quien)}</b> · ` : ''}${det}${EM.some(e => e.id === h.empresa_id) ? ` · <a href="#/empresa/${h.empresa_id}" data-histx>abrir</a>` : ''}</div></div></div>`;
    });
    $('#lgb').innerHTML = out || '<div class="empty">Sin cambios registrados</div>';
  } catch (e) { $('#lgb').innerHTML = `<div class="empty">No se pudo cargar el historial: ${esc(errTxt(e))}</div>`; }
}
const cerrarHist = () => { $('#lgs').hidden = true; $('#lgd').hidden = true; };

/* ---------------- Excel (mismo formato de la planilla original, más el tipo de empresa) ---------------- */
function cargarExcelJS() {
  if (window.ExcelJS) return Promise.resolve();
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = EXCELJS[0]; s.integrity = EXCELJS[1]; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('no se pudo cargar el generador de Excel')); }; document.head.appendChild(s); });
}
async function excel() {
  const L = lista(); if (!L.length) return toast('No hay empresas para descargar con estos filtros.', true);
  toast('Preparando el Excel…');
  try {
    await cargarExcelJS();
    const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('EECC', { views: [{ showGridLines: false, state: 'frozen', xSplit: 2, ySplit: 4 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    const C = [['empresa', 'Empresa (Razón Social)', 33], ['contrato', 'Número de Contrato', 17], ['direccion', 'Dirección/Superintendencia', 45], ['servicio', 'Nombre Contrato (Servicio)', 87], ['inicio', 'Fecha inicio contrato', 14], ['termino', 'Fecha término contrato', 14],
      ['correo_admin', 'Correo Administrador de Contrato EECC', 39], ['asesor', 'Nombre Asesor Prevención de Riesgos', 34], ['correo_asesor', 'Correo Asesor Prevención de Riesgos', 42], ['admin_codelco', 'Nombre Administrador Contrato Codelco', 42], ['tipo', 'Tipo de empresa', 18], [SUB, 'Subcontrato de', 40]];
    const rel = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + c } }), b = { style: 'thin', color: { argb: 'FFD6DEE2' } }, borde = { top: b, left: b, bottom: b, right: b };
    ws.getColumn(1).width = 2; ws.getRow(1).height = 36; ws.getRow(2).height = 4; ws.getRow(3).height = 10; ws.getRow(4).height = 32;
    C.forEach(([, t, w], i) => {
      const n = i + 2; ws.getColumn(n).width = w; ws.getCell(1, n).fill = rel('2B485A'); ws.getCell(2, n).fill = rel(i < 4 ? '0098AA' : i < 7 ? 'F4AA00' : 'E55302');
      const h = ws.getCell(4, n); h.value = t; h.fill = rel('2B485A'); h.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } }; h.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; h.border = borde;
    });
    const t = ws.getCell('B1'); t.value = `EMPRESAS COLABORADORAS · DVEN ${new Date().getFullYear()}`; t.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } }; t.alignment = { vertical: 'middle' };
    L.forEach((e, j) => C.forEach(([k], i) => {
      const c = ws.getCell(5 + j, i + 2), v = k === SUB && e[k] ? subTxt(e[k]) : e[k];
      c.value = !v ? null : FECHA[k] ? new Date(v + 'T00:00:00Z') : k === 'contrato' && /^\d{1,15}$/.test(v) ? +v : v;
      if (FECHA[k]) c.numFmt = 'dd-mm-yyyy'; if (k === 'contrato') c.numFmt = '0';
      c.font = { name: 'Calibri', size: 10, color: { argb: 'FF36424A' } }; c.border = borde; c.alignment = { horizontal: FECHA[k] || k === 'contrato' || k === 'tipo' ? 'center' : 'left', vertical: 'middle' };
    }));
    ws.autoFilter = { from: { row: 4, column: 2 }, to: { row: 4 + L.length, column: C.length + 1 } };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    a.download = `Empresas_DVEN_${hoyISO()}.xlsx`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(L.length === EM.length ? `Excel descargado con los ${L.length} contratos` : `Excel descargado con los ${L.length} contratos filtrados (de ${EM.length})`);
  } catch (e) { toast('No se pudo generar el Excel: ' + errTxt(e), true); }
}

/* ---------------- eventos generales ---------------- */
document.addEventListener('click', e => {
  const q = s => e.target.closest(s); let b;
  if ((b = q('[data-f]'))) return POP === b.dataset.f ? cerrarPop() : abrirPop(b.dataset.f, b);
  if ((b = q('[data-go]'))) return ir(b.dataset.go);
  if ((b = q('[data-kp]'))) { const k = b.dataset.kp; F = nuevoF(); Q = ''; if (k === '90' || k === 'ven') F.termino.est = k; else F.tipo.add(k); return ir('lista'); }
  if ((b = q('[data-quitar]'))) { F[b.dataset.quitar] = nuevoF()[b.dataset.quitar]; return pintarLista(); }
  if (q('[data-limpiar]')) { F = nuevoF(); Q = ''; $('#q').value = ''; return pintarLista(); }
  if ((b = q('[data-ord]'))) { const k = b.dataset.ord; ORD = { k, d: ORD.k === k ? -ORD.d : 1 }; pintarLista(); const n = $(`[data-ord="${k}"]`); if (n) n.focus({ preventScroll: true }); return; }
  if (q('[data-xls]')) return excel();
  if (q('[data-hist]')) return historial();
  if (q('[data-histx]') || e.target.id === 'lgs') return cerrarHist();
  if (q('[data-borrar]')) return borrar();
  if ((b = q('[data-edit]'))) return ir('empresa/' + b.dataset.edit);
  if ((b = q('tr[data-id]')) && !q('a,select,button') && !String(getSelection())) return ir('empresa/' + b.dataset.id);
});
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.tipo) cambiarTipo(e.target); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (POP) cerrarPop(); else cerrarHist(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 's' && FORM) { e.preventDefault(); if (FORM.dirty) guardar(); }
});

/* ---------------- sonidos (los mismos de Incidentes DVEN) ---------------- */
const SND = { ctx: null, buf: {}, ult: null, t: 0 };
async function sonidoIniciar() {
  if (SND.ctx) { if (SND.ctx.state === 'suspended') SND.ctx.resume(); return; }
  try {
    SND.ctx = new (window.AudioContext || window.webkitAudioContext)();
    await Promise.all(['clic', 'pasar'].map(async k => { SND.buf[k] = await SND.ctx.decodeAudioData(await (await fetch(`sonidos/${k}.mp3`)).arrayBuffer()); }));
  } catch (e) { console.warn('sonido no disponible', e); }
}
function sonar(k, vol) {
  if (!SND.ctx || !SND.buf[k] || SND.ctx.state !== 'running') return;
  const s = SND.ctx.createBufferSource(), g = SND.ctx.createGain(); g.gain.value = vol; s.buffer = SND.buf[k]; s.connect(g).connect(SND.ctx.destination); s.start();
}
['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, sonidoIniciar, { capture: true, passive: true }));
document.addEventListener('mouseover', e => {
  const el = e.target.closest('.rail .rb, .kp button, .cta, .open, .ico, .fch, .lnk, .seg button, .sbc button');
  if (el === SND.ult) return; SND.ult = el; if (!el || el.disabled) return;
  const now = performance.now(); if (now - SND.t < 70) return; SND.t = now; sonar('pasar', .45);
});
document.addEventListener('click', e => { const el = e.target.closest('button, a, select, input[type=checkbox], input[type=date], tr[data-id]'); if (el && !el.disabled) sonar('clic', .55); }, true);

/* ---------------- acceso ---------------- */
const RED = 'No se pudo conectar. Revisa tu conexión a internet y vuelve a intentarlo.';
let OCUPADO = false, PEND = '';
function verLogin(msg, ok, espera) {
  $('#login').hidden = false; $('#lgk').hidden = !!espera; $('#lgw').hidden = !espera;
  $('#lgerr').textContent = msg || ''; $('#lgerr').classList.toggle('ok', !!ok);
  if (!espera) $($('#lgus').value ? '#lgpw' : '#lgus').focus();
}
/* conservar: si la sesión venció con cambios sin guardar, la ficha queda abierta detrás y sigue ahí al volver a ingresar */
function salir(msg, conservar, ok) {
  const queda = conservar && FORM && FORM.dirty;
  if (queda) PEND = QUIEN || PEND; else { PEND = ''; if (FORM) FORM.dirty = false; FORM = null; EM = []; $('#view').innerHTML = ''; $('#kp').innerHTML = ''; }
  if (TOKEN && leerSesion() === TOKEN) guardarSesion('');
  TOKEN = ''; QUIEN = ''; LOADED = false; $('#usr').hidden = true; cerrarMenu(); cerrarPop(); cerrarHist();
  verLogin(queda ? 'Tu sesión venció. Vuelve a ingresar: tus cambios sin guardar siguen aquí.' : msg, ok);
}
/* nueva: la sesión se acaba de abrir en esta página (si la cuenta no tiene acceso, se cierra) */
async function iniciar(nueva) {
  verLogin('', false, true);
  let y;
  try { y = await llamar('sso_sesion', {}); } catch (e) { console.error(e); return verLogin(RED); }
  if (!y) return salir('Tu sesión venció. Vuelve a ingresar.', !!PEND);
  if (!y.acceso) {
    if (nueva) await llamar('mup_salir', {}).catch(() => { });
    TOKEN = ''; $('#lgus').value = '';
    return verLogin(`La cuenta ${y.correo} no tiene acceso a esta sección. Puedes ingresar con otra cuenta o regresar al Portal.`);
  }
  QUIEN = y.nombre; guardarSesion(TOKEN);
  const p = QUIEN.split(/\s+/), b = $('#usr'), nom = QUIEN.toLowerCase();
  b.textContent = p[0][0] + ((p.length > 2 ? p[p.length - 2] : p[1]) || ' ')[0]; b.title = QUIEN; b.setAttribute('aria-label', 'Cuenta de ' + nom); b.hidden = false;
  $('#usm').innerHTML = `<b>${esc(nom)}</b><p>${esc(y.correo)}</p><button type="button">Cerrar sesión</button>`; $('#usm button').onclick = cerrarSesion;
  const queda = PEND === QUIEN && FORM && FORM.dirty; PEND = ''; $('#login').hidden = true;
  if (!queda && FORM) { FORM.dirty = false; FORM = null; }
  try { await cargar(); if (queda) kpis(); else render(); }
  catch (e) { if (!TOKEN) return; setLive(false); if (queda) toast('No se pudieron cargar los datos: ' + errTxt(e), true); else $('#view').innerHTML = `<div class="cd"><div class="empty">No se pudieron cargar los datos: ${esc(errTxt(e))}</div></div>`; }
}
const correoLg = () => { const v = $('#lgus').value.trim().toLowerCase(); return v && !v.includes('@') ? v + '@codelco.cl' : v; };
$('#lgf').addEventListener('submit', async ev => {
  ev.preventDefault(); if (OCUPADO) return;
  const us = correoLg(), k = $('#lgpw').value.trim(), b = $('#lgbtn'); $('#lgsm').textContent = '';
  if (!us) { verLogin('Escribe tu usuario: es tu correo.'); return; }
  if (!k) { verLogin('Escribe tu clave. Si aún no tienes una, pulsa «Solicitar clave».'); return; }
  OCUPADO = true; b.disabled = true; b.textContent = 'Ingresando…'; $('#lgerr').textContent = '';
  try {
    const r = await llamar('mup_entrar', { p_correo: us, p_clave: k });
    if (!r.ok) { verLogin(r.error); return; }
    TOKEN = r.sesion; $('#lgpw').value = ''; await iniciar(true);
  } catch (e) { console.error(e); verLogin(RED); }
  finally { OCUPADO = false; b.disabled = false; b.textContent = 'Ingresar'; }
});
$('#lgsc').addEventListener('click', async () => {
  if (OCUPADO) return; const us = correoLg(), b = $('#lgsc'), m = $('#lgsm'); m.textContent = '';
  if (!us) { verLogin('Primero escribe tu usuario: es tu correo.'); return; }
  OCUPADO = true; b.disabled = true; b.textContent = 'Enviando…'; $('#lgerr').textContent = '';
  let r; try { r = await llamar('mup_solicitar', { p_correo: us }); } catch (e) { console.error(e); r = { error: RED }; }
  OCUPADO = false; b.disabled = false; b.textContent = 'Solicitar clave'; m.classList.toggle('no', !r.ok);
  m.innerHTML = r.ok ? `${r.reciente ? 'Hace un momento enviamos' : 'Enviamos'} un correo a <b>${esc(r.correo)}</b> con el enlace para crear tu clave de ingreso a las aplicaciones del Portal SSO. Vence en 24 horas. Cuando la crees, vuelve a esta página. Si no llega en unos minutos, revisa el correo no deseado.` : esc(r.error || RED);
  m.scrollIntoView({ block: 'nearest' });
});
/* si mientras tanto ingresa en el MUP o crea su clave en otra pestaña, entra aquí sin escribirla de nuevo */
window.addEventListener('storage', e => { if (e.key === TK && e.newValue && !TOKEN && !OCUPADO) { TOKEN = e.newValue; iniciar(); } });
/* menú de la cuenta */
function cerrarMenu() { $('#usm').hidden = true; $('#usr').setAttribute('aria-expanded', 'false'); }
$('#usr').addEventListener('click', () => {
  const m = $('#usm'); if (!m.hidden) return cerrarMenu();
  m.hidden = false; const r = $('#usr').getBoundingClientRect(); m.style.top = r.bottom + 8 + 'px'; m.style.left = Math.max(12, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 12)) + 'px';
  $('#usr').setAttribute('aria-expanded', 'true'); $('#usm button').focus();
});
document.addEventListener('pointerdown', e => { if (!$('#usm').hidden && !e.target.closest('#usm,#usr')) cerrarMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#usm').hidden) { cerrarMenu(); $('#usr').focus(); } });
async function cerrarSesion() {
  cerrarMenu();
  if (FORM && FORM.dirty && !(await modal('Tienes cambios sin guardar', 'Si cierras la sesión ahora, se pierden.', [{ t: 'Cerrar sesión igual', v: 1, cls: 'danger' }, { t: 'Seguir editando', v: 0, cls: 'ghost2' }]))) return;
  await llamar('mup_salir', {}).catch(() => { });
  salir('Cerraste tu sesión, también en el MUP y en el Reporte de Incidentes.', false, true);
}
/* actualización automática cada minuto (si no hay una edición en curso) */
setInterval(async () => {
  if (!TOKEN || !QUIEN || document.hidden || V !== 'lista' || POP || $('.modal') || (document.activeElement && document.activeElement.matches('select.tp'))) return;
  if (!LOADED) return cargar().then(render).catch(() => { });
  try { const a = JSON.stringify(EM); await cargar(); if (JSON.stringify(EM) !== a && V === 'lista') { kpis(); pintarLista(); } } catch (e) { if (TOKEN) setLive(false); }
}, 60000);
if (TOKEN) iniciar(); else verLogin();
