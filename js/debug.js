// Команды отладки. Набираются на странице вне полей ввода (раскладка не важна), затем Enter:
//   test  — заполнить «Измерения» эталонными данными (построений на столе нет)
//   anim1 — быстро выполнить эталонные построения, вписывая данные по ходу, в конце нажать «Проверить»
//   anim2 — то же медленно, с крупными пояснениями под столом
//   stop / Esc — прервать анимацию
(() => {
  const STOP = 'stop', rt = (x, s) => +(Math.round(x / s) * s).toFixed(3), fm = x => String(x).replace('.', ',');
  let tok = null, slow = false, typed = '', typedT = 0, saved = null;

  /* ---------- эталонные данные по модели ---------- */
  function ref() {
    const k1 = byId('s1').k, sel = {}, v = {};
    if (curLab === 4) { const W = wn(), D = dn(), P = rt(W.mass * G, D.C / 2), dl = Math.round(W.mass * G / k1 * 1000) / 10;
      Object.assign(v, { p: P, dp: D.C, dl, ddl: .2, k: Math.round(P / (dl / 100)) }); }
    if (curLab === 5) { const k5 = byId(VAR.s).k; let m = 0;
      [1, 2, 3].forEach(n => { m += byId(VAR.ws[n - 1]).mass; Object.assign(v, { ['l' + n]: Math.round(m * G / k5 * 1000) / 10, ['e' + n]: .2, ['p' + n]: rt(m * G, .1), ['q' + n]: .1 }); }); sel.c5 = 'up'; }
    if (curLab === 6) { const P = rt(Pset(VAR.ws), .1), dF = VAR.surf === 'A' ? .02 : .1, F = rt(MU[VAR.surf] * P, dF); Object.assign(v, { p: P, dp: .1, ft: F, df: dF, mu: rt(F / P, .01) }); }
    if (curLab === 7) { const F = rt(MU[VAR.surf] * Pset(VAR.ws), .1), S = VAR.S; Object.assign(v, { ft: F, df: .1, s: S, ds: .2, a: +(-F * S / 100).toFixed(3) }); }
    if (curLab === 8) { let m = .05; [1, 2, 3].forEach(n => { m += byId(VAR.ws[n - 1]).mass; const P = rt(m * G, .1); Object.assign(v, { ['P' + n]: P, ['dP' + n]: .1, ['T' + n]: rt(MU[VAR.surf] * m * G, .1), ['dT' + n]: .1 }); }); sel.c8 = 'up'; }
    return { v, sel };
  }
  const setVal = (id, x) => { const el = $(id); el.value = fm(x); el.classList.add('dbg'); setTimeout(() => el.classList.remove('dbg'), 1400); };
  const setSel = (id, v) => { const inp = $(id), b = inp.nextElementSibling && inp.nextElementSibling.querySelector(`.opt[data-v="${v}"]`); if (b) b.click(); };
  const ty = () => slow ? 40 : 28;
  async function fill(keys) { const R = ref();
    for (const k of keys) {
      if (k in R.v) { const el = $(k); await cursorTo(ctr(el)); el.classList.add('dbg'); el.value = ''; for (const ch of fm(R.v[k])) { el.value += ch; await sleep(ty()); } el.classList.remove('dbg'); await sleep(ty() * 2); }
      else if (R.sel[k]) { const inp = $(k), b = inp.nextElementSibling.querySelector(`.opt[data-v="${R.sel[k]}"]`); await cursorTo(ctr(b)); b.classList.add('pr'); await sleep(slow ? 380 : 200); b.classList.remove('pr'); b.click(); await sleep(250); } } }
  const fillAll = () => { const R = ref(); Object.keys(R.v).forEach(k => setVal(k, R.v[k])); Object.keys(R.sel).forEach(k => setSel(k, R.sel[k])); };

  /* ---------- «руки»: синтетические события указателя ---------- */
  let cursorOn = false, curEl = null, cp = { x: 0, y: 0 };
  let gr = false, capT0 = 0;
  function mkCursor() { if (curEl) return; curEl = document.createElement('div'); curEl.id = 'vcur'; curEl.hidden = true;
    curEl.innerHTML = '<svg class="arw" viewBox="0 0 32 32" width="34" height="34"><path d="M7 3.5v21.2l5.4-5 3.6 8 3.9-1.8-3.6-7.9 7.4-.4z" fill="#fff" stroke="#10151c" stroke-width="1.6" stroke-linejoin="round"/></svg>'
      + '<svg class="hnd" viewBox="0 0 32 32" width="34" height="34"><path d="M9.5 15.5c0-1.5 1.1-2.5 2.5-2.5.5 0 .9.1 1.3.3.2-1.3 1.3-2.2 2.7-2.2 1 0 1.9.5 2.4 1.2.5-.5 1.2-.8 2-.8 1.7 0 2.9 1.3 2.9 3v5.1c0 4.1-3 6.9-7.1 6.9h-1.2c-2.9 0-4.8-1.3-6.2-3.6l-2.1-3.4c-.6-1 0-2.2 1.1-2.4.7-.1 1.2.2 1.6.8l.9 1.2z" fill="#fff" stroke="#10151c" stroke-width="1.5" stroke-linejoin="round"/><path d="M13.3 14.4v3.3M17.2 13.1v4.2M21 14.2v3.2" stroke="#10151c" stroke-width="1.3" stroke-linecap="round"/></svg>'; document.body.appendChild(curEl); }
  const showCur = (x, y) => { cp = { x, y }; const dx = gr ? 17 : 7, dy = gr ? 17 : 3.5; curEl.style.transform = `translate(${x - dx}px, ${y - dy}px)`; };
  const sleep = ms => { const m = tok; return new Promise((res, rej) => setTimeout(() => tok === m && m ? res() : rej(STOP), ms * (slow ? 1.05 : 1))); };
  const ev = (type, x, y, target) => { if (cursorOn) { if (type === 'pointerdown') gr = !!(target && target.closest && target.closest('.eq,.it,.pull,.dpull')); else if (type === 'pointerup') gr = false; curEl.classList.toggle('dn', gr); showCur(x, y); } return (target || document).dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1 })); };
  const wsPt = (x, y) => { const m = ws.getScreenCTM(); return { x: m.a * x + m.e, y: m.d * y + m.f }; };
  const ctr = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const frame = () => { const m = tok; return new Promise((res, rej) => requestAnimationFrame(() => tok === m && m ? res() : rej(STOP))); };
  async function cursorTo(p, ms = 460) { if (!cursorOn) return; const f = { ...cp }, t0 = performance.now();
    for (;;) { const t = Math.min(1, (performance.now() - t0) / ms), e = t * t * (3 - 2 * t); showCur(f.x + (p.x - f.x) * e, f.y + (p.y - f.y) * e); await frame(); if (t >= 1) break; } }
  async function glide(from, to, ms) { const dur = ms || (slow ? 600 : 480), t0 = performance.now();
    for (;;) { const t = Math.min(1, (performance.now() - t0) / dur), e = t * t * (3 - 2 * t); ev('pointermove', from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e); await frame(); if (t >= 1) break; } }
  // взять предмет из кейса и отпустить в точке (x, y) рабочей области; fn(drag) может вычислить точку по точке хвата
  async function fromCase(id, target) { const c = tray.querySelector(`.eq[data-id="${id}"]`), a = ctr(c.querySelector('svg'));
    await cursorTo(a); c.classList.add('hl'); await sleep(slow ? 260 : 140); c.classList.remove('hl');
    ev('pointerdown', a.x, a.y, c); await sleep(80); const t = typeof target === 'function' ? target(drag) : target, q = wsPt(t.x, t.y);
    await glide(a, q); await sleep(350); ev('pointerup', q.x, q.y, document.body); await sleep(250); }
  async function toCase(el, id) { const a = ctr(el), q = ctr(tray.querySelector(`.eq[data-id="${id}"] svg`)); await cursorTo(a); ev('pointerdown', a.x, a.y, el); await sleep(80); await glide(a, q); await sleep(120); ev('pointerup', q.x, q.y, document.body); await sleep(420); }
  const hang = (ci, id) => fromCase(id, d => ({ x: HOOKS[ci].x + d.lx, y: chainEnd(ci) + d.ly }));
  const tableTarget = (id, x) => { const e = byId(id), T = table, sumH = T.stack.reduce((a, i) => a + byId(i).spec.h, 0);
    if (e.type === 'rail') return { x: (RX0 + RX1) / 2, y: RY + 10 - TDY };
    if (id === 'blk') return { x: x || XMAX - 15, y: RY - 15 - TDY };
    if (e.type === 'mass') return { x: T.x, y: RY - 30 - sumH - e.spec.h / 2 - TDY + 2 };
    return { x: T.x - 76 - 125, y: 793 - TDY }; };   // динамометр
  const onTable = (id, x) => fromCase(id, tableTarget(id, x));
  async function unhang(ci) { const i = chains[ci].length - 1; await sleep(120); await toCase(ws.querySelector(`[data-c="${ci}"][data-i="${i}"]`), chains[ci][i]); }
  async function unhangAll() { for (let ci = 0; ci < 2; ci++) while (chains[ci].length) await unhang(ci); }
  const putRuler = (x, y, flip) => fromCase('ruler', d => ({ x: x + d.lx, y: y + d.ly })).then(async () => { if (flip) { await sleep(200); let r = ws.querySelector('.rot'); if (r) { const a = ctr(r); await cursorTo(a); ev('pointerdown', a.x, a.y, r); await sleep(220); r = ws.querySelector('.rot'); ev('pointerup', a.x, a.y, r); await sleep(450); } } });
  async function flipTo(s) { if (table.rail === s) return; await sleep(150); let f = ws.querySelector('.flip'); const a = ctr(f); await cursorTo(a); ev('pointerdown', a.x, a.y, f); await sleep(220); f = ws.querySelector('.flip'); ev('pointerup', a.x, a.y, f); await sleep(500); }
  async function setupTable(surf, dynId, blockX) {
    await onTable('rail', (RX0 + RX1) / 2); await flipTo(surf); await onTable('blk', blockX);
  }
  async function stackW(ids) { for (const id of ids) { await sleep(100); await onTable(id); } }
  async function shove(toX) {   // вернуть брусок вправо: двигаем кольцо динамометра вправо без растяжения
    if (table.x >= toX - 4) return; await sleep(150); const el = ws.querySelector('.pull'), c = ctr(el); await cursorTo(c); ev('pointerdown', c.x, c.y, el); await sleep(80);
    const q = wsPt(toX - OFF + pull.off, 793); await glide(c, q); await sleep(150); ev('pointerup', q.x, q.y, document.body); await sleep(350); }
  async function pullAnim(dist, hold, fk = 1.1) {   // тянем за кольцо динамометра; dist — путь бруска в px
    await sleep(200); const el = ws.querySelector('.pull'), c = ctr(el); await cursorTo(c); ev('pointerdown', c.x, c.y, el); await sleep(80);
    const e = byId(table.dyn), m = .05 + table.stack.reduce((s, i) => s + byId(i).mass, 0), mk = MU[table.rail] * m * G, x0 = table.x; let moving = false, n = 0;
    const aim = f => { const px = table.x - OFF - Math.min(f, 1.02) * DL + pull.off, q = wsPt(px, 793); ev('pointermove', q.x, q.y); };
    while (n++ < 900) { aim((moving ? fk : 1.3) * mk / e.fmax); await sleep(16); if (!moving && table.v < -.5) moving = true; if (moving && (x0 - table.x >= dist || table.x <= XMIN + .5)) break; }
    for (let i = 0; i < hold / 16; i++) { aim(fk * mk / e.fmax); await sleep(16); }
    ev('pointerup', 0, 0, document.body); await sleep(500); }

  /* ---------- сценарии ---------- */
  const cap = async (t, ms = 1300) => { if (!slow) return; if (window.__capLog) __capLog.push([Math.round((performance.now() - capT0) / 1000), t]); narr(t); await sleep(ms); };
  const SCEN = {
    4: async () => { const W = VAR.w[1], D = VAR.d[1];
      await cap('Повесим пружину №1 на крючок штатива'); await hang(0, 's1');
      await cap('Рядом поставим линейку: её нуль совпадает с концом ненагруженной пружины'); await putRuler(312, 118);
      await cap(`Подвесим груз №${W} к пружине и измерим удлинение Δl`); await hang(0, VAR.w); await sleep(1400);
      await fill(['dl', 'ddl']); await cap('Записали удлинение и погрешность линейки: ±2 мм = ±0,2 см');
      await cap(`Снимем груз и подвесим динамометр №${D} на второй крючок`); await unhang(0); await hang(1, VAR.d);
      await cap(`К динамометру подвесим тот же груз №${W}: он покажет вес`); await hang(1, VAR.w); await sleep(1600);
      await fill(['p', 'dp']); await cap('Записали вес груза и погрешность динамометра — это цена его деления');
      await cap('Жёсткость k = P / Δl, сантиметры переводим в метры'); await fill(['k']); },
    5: async () => {
      await cap(`Повесим пружину №${VAR.s[1]} и поставим линейку`); await hang(0, VAR.s); await putRuler(312, 118);
      for (const n of [1, 2, 3]) { await cap(`Подвесим грузов: ${n}. Измерим растяжение`); await hang(0, VAR.ws[n - 1]); await sleep(1300); await fill(['l' + n, 'e' + n]); }
      await cap('Теперь определим вес грузов динамометром №2'); for (let i = 0; i < 4; i++) await unhang(0);
      await hang(1, 'd2');
      for (const n of [1, 2, 3]) { await cap(`Вешаем грузов: ${n}. Снимаем показание динамометра`); await hang(1, VAR.ws[n - 1]); await sleep(1400); await fill(['p' + n, 'q' + n]); }
      await cap('Вывод: чем больше растяжение, тем больше сила упругости'); await fill(['c5']); },
    6: async () => {
      await cap('Сначала узнаем вес бруска с тремя грузами: подвесим их на динамометр №2'); await hang(0, 'd2'); for (const id of ['blk', ...VAR.ws]) await hang(0, id);
      await sleep(1400); await fill(['p', 'dp']); await cap('Записали вес P и погрешность динамометра №2: ±0,1 Н');
      await unhangAll();
      await cap(`Соберём установку: рейка поверхностью ${surfRu(VAR.surf)}, брусок и три груза`); await setupTable(VAR.surf, null, 660); await stackW(VAR.ws);
      const dy = VAR.surf === 'A' ? 'd1' : 'd2';
      await cap(`Присоединим динамометр №${dy[1]} и потянем брусок: отводим курсор влево`); await onTable(dy);
      await shove(650); await pullAnim(45, 1500); await fill(['ft', 'df']); await cap('При равномерном движении сила трения равна показанию динамометра');
      await cap('Коэффициент трения μ = F_тр / P'); await fill(['mu']); },
    7: async () => {
      await cap(`Рейка поверхностью ${surfRu(VAR.surf)}, брусок и три груза`); await setupTable(VAR.surf, null, 668); await stackW(VAR.ws);
      await cap('Линейка рядом с рейкой: по ней отмерим перемещение'); await putRuler(485, 605, true);
      await cap(`Присоединим динамометр №2 и равномерно переместим брусок на ${VAR.S} см`); await onTable('d2');
      await shove(668); await pullAnim(VAR.S * 16, 0); await fill(['ft', 'df', 's', 'ds']); await cap('Записали силу трения и путь с погрешностями');
      await cap('Работа силы трения отрицательна: A = −F_тр · S, путь переводим в метры'); await fill(['a']); },
    8: async () => {
      await cap(`Рейка поверхностью ${surfRu(VAR.surf)}, брусок и динамометр №2`); await setupTable(VAR.surf, null, 668); await onTable('d2');
      for (const n of [1, 2, 3]) { await cap(`Грузов на бруске: ${n}. Протянем равномерно и снимем силу трения`); await sleep(100); await onTable(VAR.ws[n - 1]); await shove(650); await pullAnim(40, 1300); await fill(['P' + n, 'dP' + n, 'T' + n, 'dT' + n]); }
      await cap('Вывод: чем больше сила нормального давления, тем больше сила трения'); await fill(['c8']); }
  };

  /* ---------- заморозка действий пользователя на время анимации ---------- */
  let lockX = 0, lockY = 0;
  ['pointerdown', 'pointerup', 'pointermove', 'pointerover', 'pointerout', 'mousedown', 'mouseup', 'mousemove', 'click', 'dblclick', 'contextmenu', 'touchstart', 'touchmove', 'touchend', 'wheel'].forEach(t => addEventListener(t, e => {
    if (!ANIMATING || !e.isTrusted) return; if (e.target.closest && e.target.closest('#rst') && t !== 'wheel') return;
    e.stopImmediatePropagation(); e.preventDefault(); }, { capture: true, passive: false }));
  addEventListener('keydown', e => { if (!ANIMATING || !e.isTrusted) return; const mod = e.ctrlKey || e.metaKey || e.altKey;
    if (e.key === 'Escape' || e.key === 'Enter' || (!mod && (/^Key[A-Z]$/.test(e.code) || /^Digit[1-9]$/.test(e.code)))) return; e.stopImmediatePropagation(); e.preventDefault(); }, true);
  addEventListener('scroll', () => { if (ANIMATING && (scrollX !== lockX || scrollY !== lockY)) scrollTo(lockX, lockY); });

  /* ---------- запуск и остановка ---------- */
  function cleanup() { ANIMATING = false; cursorOn = false; gr = false; document.body.classList.remove('anim3'); if (curEl) { curEl.hidden = true; curEl.classList.remove('dn'); }
    if (saved) { say = saved.say; warn = saved.warn; saved = null; }
    if (typeof drag !== 'undefined' && drag) { const q = ctr($('tray')); ev('pointerup', q.x, q.y, document.body); }
    ev('pointerup', 0, 0, document.body); document.querySelectorAll('.pr,.dbg,.hl').forEach(e => e.classList.remove('pr', 'dbg', 'hl')); narrOff(); }
  async function anim(isSlow, withCursor) {
    if (tok) return;
    const my = tok = {}; slow = isSlow; ANIMATING = true; lockX = scrollX; lockY = scrollY; capT0 = performance.now(); cursorOn = !!withCursor; document.body.classList.toggle('anim3', cursorOn); if (cursorOn) { mkCursor(); showCur(innerWidth / 2, innerHeight / 2); curEl.hidden = false; } saved = { say, warn }; say = () => {}; warn = () => {};
    try { restart(); await sleep(500); await SCEN[curLab](); await sleep(700); if (slow) await cap('Нажимаем «Проверить»', 800); const bt = $('chk'); await cursorTo(ctr(bt)); bt.classList.add('pr'); await sleep(slow ? 450 : 220); bt.classList.remove('pr'); bt.click(); await sleep(slow ? 700 : 150);
      if (slow) await cap(document.querySelector('#res .er') ? 'Есть замечания — смотрите результаты проверки' : 'Проверка пройдена: все пункты выполнены верно', 2000); }
    catch (e) { if (e !== STOP) console.error(e); }
    finally { if (tok === my) tok = null; cleanup(); } }
  function stop() { tok = null; }
  window.stopAnim = stop;

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (tok) stop(); return; }
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (['help', 'tosm', 'varm', 'exm', 'rsm'].some(id => !$(id).hidden)) return;
    const now = Date.now(); if (now - typedT > 3000) typed = ''; typedT = now;
    if (e.key === 'Enter') { const c = typed; typed = ''; if (c) { e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } if (c === 'test') { if (tok) stop(); fillAll(); } else if (c === 'anim1') anim(false); else if (c === 'anim2') anim(true); else if (c === 'anim3') anim(true, true); else if (c === 'stop') stop(); return; }
    const m = /^(Key([A-Z])|Digit(\d))$/.exec(e.code); if (m) typed += (m[2] || m[3]).toLowerCase();
  });
})();
