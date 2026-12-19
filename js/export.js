// Сохранение результата: предупреждение при рестарте и экспорт картинки (имя, задание, стол, измерения, проверка)
let checked = false, exported = false, pendingAct = null, exTheme = 'dark';
const needSave = () => checked && !exported;
function guard(fn) { if (!needSave()) return fn(); pendingAct = fn; $('rsm').hidden = false; }
$('rsg').onclick = () => { $('rsm').hidden = true; const f = pendingAct; pendingAct = null; if (f) f(); };
$('rsc').onclick = () => { $('rsm').hidden = true; pendingAct = null; };
$('rsv').onclick = () => { $('rsm').hidden = true; pendingAct = null; openExport(); };
$('rst').onclick = () => { if (ANIMATING) { stopAnim(); setTimeout(restart, 350); return; } guard(restart); };
$('tcol').onclick = () => { const c = $('ctask').classList.toggle('col'); $('tcol').setAttribute('aria-label', c ? 'Развернуть задание' : 'Свернуть задание'); SND.pick(); };

/* ---------- сбор данных ---------- */
const plainK = k => k.replace(/\\text\{([^}]*)\}/g, '$1').replace(/\\Delta\s*/g, 'Δ').replace(/\\mu/g, 'μ').replace(/\\pm/g, '±').replace(/\\ /g, ' ').replace(/_\{([^}]*)\}/g, '_$1').replace(/[{}]/g, '');
const vals = el => [...el.querySelectorAll('input')].map(i => i.value || '—').join(' ± ');
// «P, Н» → имя и единица; значение «3,5 ± 0,1» → «P = (3,5 ± 0,1) Н»
const entry = (label, value) => { const k = label.indexOf(', '), nm = k < 0 ? label : label.slice(0, k), un = k < 0 ? '' : label.slice(k + 2); return `${nm} = ${value.includes(' ± ') ? '(' + value + ')' : value}${un ? ' ' + un : ''}`; };
function gather(name) { const L = curL(), flow = [], lines = [];
  $('dr').querySelectorAll(':scope > label, :scope > .tb3, :scope > .col').forEach(el => {
    if (el.tagName === 'LABEL') flow.push(entry(plainK(el.querySelector('[data-k]').dataset.k), vals(el)));
    else if (el.classList.contains('tb3')) { const head = [...el.querySelectorAll('th')].map(th => plainK(th.dataset.k || th.textContent));
      [...el.querySelectorAll('tbody tr')].forEach(tr => lines.push([`${head[0]} = ${tr.children[0].textContent}`, ...[...tr.children].slice(1).map((td, i) => entry(head[i + 1], td.querySelector('input') ? vals(td) : td.textContent))])); }
    else { const on = el.querySelector('.opt.on'); lines.push([`${el.querySelector('.lbl').textContent}: ${on ? on.textContent : '—'}`], 'wide'); } });
  const groups = []; if (flow.length) groups.push({ items: flow }); const rows = []; lines.forEach(l => { if (l === 'wide') rows[rows.length - 1].wide = true; else rows.push({ items: l }); }); groups.push(...rows);
  const res = [...document.querySelectorAll('#res div')].map(d => ({ ok: d.classList.contains('ok'), text: d.dataset.t || d.textContent.replace(/^[✔✘]\s*/, '') }));
  return { name, L, vi: L.vars ? varIdx() + 1 : 0, sub: L.vars ? L.card(VAR).sub : '', task: L.task(), groups, res, checked, theme: exTheme }; }
let wsImg = null;
function loadWs() { return new Promise(ok => { const c = ws.cloneNode(true); c.querySelectorAll('.rot,.flip,.dpull').forEach(e => e.remove());
  ['style', 'class', 'role', 'aria-label', 'id'].forEach(a => c.removeAttribute(a));
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('viewBox', `${BX} ${BY} ${BW} ${BH}`); c.setAttribute('width', BW * 2); c.setAttribute('height', BH * 2); c.setAttribute('font-family', 'Segoe UI, system-ui, -apple-system, Roboto, sans-serif');
  c.insertBefore(document.querySelector('body > svg defs').cloneNode(true), c.firstChild);
  const img = new Image(); img.onload = () => ok(img); img.onerror = () => ok(null); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c)); }); }

/* ---------- рисование отчёта ---------- */
const FNT = (px, w = 400) => `${w} ${px}px "Segoe UI", system-ui, -apple-system, Roboto, sans-serif`;
const PAL = { dark: { BG: '#141a21', INK: '#e6ebf1', MUT: '#9aa7b6', BD: '#2f3b48', PANEL: '#1d2630', OK: '#5ccf80', ER: '#ff7b6b', CELL: '#26313d', HEAD: '#2f3b48' },
  light: { BG: '#ffffff', INK: '#18232f', MUT: '#5b6877', BD: '#d5dbe3', PANEL: '#f4f6f9', OK: '#1b8a3c', ER: '#c0392b', CELL: '#ffffff', HEAD: '#e8edf3' } };
function build(ctx, dry, D) {
  const W = 1400, M = 40, AC = '#1b55b3', { INK, MUT, BD, PANEL, OK, ER } = PAL[D.theme];
  let dn = dry;
  const R = (x, y, w, h, fill, stroke, r) => { if (dn) return; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r || 0); else ctx.rect(x, y, w, h); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); } };
  const T = (txt, x, y, font, color, align) => { if (dn) return; ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(txt, x, y); };
  const wrap = (txt, font, maxW) => { ctx.font = font; const out = []; String(txt).split('\n').forEach(par => { let line = ''; par.split(/\s+/).forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }); out.push(line); }); return out; };
  const rich = (txt, x, y, px, w, color) => { let cx = x; txt.split(/(_[^\s,]+)/).forEach(p => { if (!p) return; const sub = p[0] === '_' && p.length > 1, s = sub ? p.slice(1) : p, f = FNT(sub ? px * .72 : px, w); ctx.font = f; T(s, cx, y + (sub ? px * .22 : 0), f, color); cx += ctx.measureText(s).width; }); return cx - x; };
  const measureWith = fn => { const old = dn; dn = true; const h = fn(); dn = old; return h; };
  /* шапка */
  R(0, 0, W, 96, AC);
  T(`Комплект №2 · Работа №${D.L.id}`, M, 42, FNT(28, 700), '#fff'); T(D.L.name, M, 78, FNT(20), 'rgba(255,255,255,.88)');
  if (D.vi) { T(`Вариант №${D.vi}`, W - M, 42, FNT(26, 700), '#fff', 'right'); T(D.sub, W - M, 78, FNT(16), 'rgba(255,255,255,.88)', 'right'); }
  let y = 96 + 38;
  T(`Ученик: ${D.name || '—'}`, M, y, FNT(20, 700), INK); T(new Date().toLocaleString('ru-RU', { dateStyle: 'long', timeStyle: 'short' }), W - M, y, FNT(16), MUT, 'right');
  y += 18;
  /* слева друг под другом: задание, измерения, проверка; справа — рабочая область */
  const LW = 600, RX = M + LW + 30, RW = W - M - RX, P = 16, CW = LW - 2 * P, TAB = 36;
  const taskP = (x, y0) => { let yy = y0 + 32; T('ЗАДАНИЕ', x + P, yy, FNT(14, 700), MUT); yy += 10;
    D.task.text.forEach(s => wrap(s, FNT(16), CW).forEach(l => { yy += 22; T(l, x + P, yy, FNT(16), INK); })); yy += 16;
    yy += 22; T('В бланке ответов №2:', x + P, yy, FNT(16, 700), INK);
    D.task.blank.forEach((s, i) => wrap(`${i + 1}. ${s}`, FNT(16), CW).forEach((l, k) => { yy += 22; T(k ? '    ' + l : l, x + P, yy, FNT(16), INK); })); return yy + P - y0; };
  // записи «величина = (число ± погрешность) размерность» идут в строку через интервал в одну табуляцию, запись не разрывается
  const measP = (x0, y0) => { const x = x0 + P; let yy = y0 + 32; T('ИЗМЕРЕНИЯ', x, yy, FNT(14, 700), MUT); yy += 8;
    D.groups.forEach(g => { if (g.wide) { wrap(g.items[0], FNT(18), CW).forEach(l => { yy += 30; T(l, x, yy, FNT(18), INK); }); return; }
      let cx = x; yy += 30; g.items.forEach(t => { const w = measureWith(() => rich(t, 0, 0, 18, 400, INK)); if (cx > x && cx + w > x + CW) { cx = x; yy += 30; } rich(t, cx, yy, 18, 400, INK); cx += w + TAB; }); });
    return yy + P + 4 - y0; };
  const chkP = (x0, y0) => { const x = x0 + P; let yy = y0 + 32; T('ПРОВЕРКА', x, yy, FNT(14, 700), MUT); yy += 14;
    if (!D.checked) { yy += 24; T('Проверка ещё не выполнена', x, yy, FNT(16), MUT); return yy + P - y0; }
    const okN = D.res.filter(r => r.ok).length; yy += 26; T(`Верно: ${okN} из ${D.res.length}`, x, yy, FNT(20, 700), okN === D.res.length ? OK : ER); yy += 6;
    D.res.forEach(r => { wrap(r.text, FNT(15), CW - 26).forEach((l, k) => { yy += 21; if (!k) T(r.ok ? '✔' : '✘', x, yy, FNT(15, 700), r.ok ? OK : ER); rich(l, x + 24, yy, 15, 400, r.ok ? INK : ER); }); yy += 4; }); return yy + P - y0; };
  const imgH = (RW - 2 * P) * BH / BW, wsP = (x, y0) => { T('РАБОЧАЯ ОБЛАСТЬ', x + P, y0 + 32, FNT(14, 700), MUT);
    if (!dn) { if (D.img) { ctx.save(); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + P, y0 + 44, RW - 2 * P, imgH, 10) : ctx.rect(x + P, y0 + 44, RW - 2 * P, imgH); ctx.clip(); ctx.drawImage(D.img, x + P, y0 + 44, RW - 2 * P, imgH); ctx.restore(); } else T('Изображение стола недоступно', x + P, y0 + 80, FNT(16), MUT); }
    return 44 + imgH + P; };
  const hT = measureWith(() => taskP(M, y)), hM = measureWith(() => measP(M, y)), hC = measureWith(() => chkP(M, y)), hW = measureWith(() => wsP(RX, y)), GAP = 14;
  const stack = hT + hM + hC + 2 * GAP, hh = Math.max(stack, hW), extra = hh - stack;
  R(RX, y, RW, hh, PANEL, BD, 12); wsP(RX, y);
  let yy = y; R(M, yy, LW, hT, PANEL, BD, 12); taskP(M, yy); yy += hT + GAP;
  R(M, yy, LW, hM, PANEL, BD, 12); measP(M, yy); yy += hM + GAP;
  R(M, yy, LW, hC + extra, PANEL, BD, 12); chkP(M, yy);
  return y + hh + 32; }
const validName = v => v.trim().length >= 1;
async function renderExport() { const cv = $('exc'), D = gather($('exn').value.trim()); D.img = wsImg;
  const mc = document.createElement('canvas').getContext('2d'), H = build(mc, true, D), S = 1.5;
  cv.width = Math.round(1400 * S); cv.height = Math.ceil(H * S); const ctx = cv.getContext('2d'); ctx.setTransform(S, 0, 0, S, 0, 0); ctx.fillStyle = PAL[exTheme].BG; ctx.fillRect(0, 0, 1400, H); build(ctx, false, D);
  document.querySelector('.exview').style.background = PAL[exTheme].BG; }
let exT = 0;
function exCheck() { $('excopy').disabled = $('exdl').disabled = !validName($('exn').value); clearTimeout(exT); exT = setTimeout(renderExport, 120); }
$('exn').addEventListener('input', exCheck);
const SUN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>', MOON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
function exThemeUI() { $('exth').innerHTML = exTheme === 'dark' ? SUN : MOON; $('exth').dataset.tip = exTheme === 'dark' ? 'Светлая тема картинки' : 'Тёмная тема картинки'; }
$('exth').onclick = () => { exTheme = exTheme === 'dark' ? 'light' : 'dark'; exThemeUI(); renderExport(); };
function openExport() { exTheme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; exThemeUI(); $('exm').hidden = false; exCheck(); $('exn').focus(); wsImg = null; loadWs().then(i => { wsImg = i; renderExport(); }); }
$('exp').onclick = openExport; $('exx').onclick = () => $('exm').hidden = true;
const fileName = () => `Комплект-2_Работа-${curLab}_${curL().vars ? 'Вариант-' + (varIdx() + 1) + '_' : ''}${$('exn').value.trim().replace(/\s+/g, '_').replace(/[\\/:*?"<>|]/g, '')}.png`;
const flash = (btn, txt) => { const old = btn.dataset.t0 || btn.textContent; btn.dataset.t0 = old; btn.textContent = txt; clearTimeout(btn._t); btn._t = setTimeout(() => btn.textContent = old, 1800); };
$('exdl').onclick = () => $('exc').toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName(); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); exported = true; flash($('exdl'), 'Скачано ✓'); SND.ok(); }, 'image/png');
$('excopy').onclick = () => $('exc').toBlob(async b => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); exported = true; flash($('excopy'), 'Скопировано ✓'); SND.ok(); } catch (e) { flash($('excopy'), 'Не удалось, скачайте'); SND.bad(); } }, 'image/png');
