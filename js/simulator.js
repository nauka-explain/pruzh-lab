const ws = document.getElementById('ws'), tray = document.getElementById('tray');
const fly = document.getElementById('fly');
const BX = 20, BY = 12, BW = 730, BH = 770, WW = 750, TDY = 80;   // нижняя часть сцены (стол, рейка) поднята на TDY   // ширина рабочей области (справа обрезано то, куда не доходит штатив)
const HOOKS = [{ x: 250, y: 74 }, { x: 540, y: 74 }];
const MU = { A: .19, B: .58 }, SC = 300, XMIN = 390, XMAX = 675, OFF = 309, RY = 818, DL = 150;   // трение, px/м, границы бруска, смещения
const chains = [[], []], free = {}, st = {}, sw = [{ a: 0, v: 0 }, { a: 0, v: 0 }];
const table = { rail: null, block: false, x: XMAX, stack: [], dyn: null, v: 0, F: 0 };
let ANIMATING = false, bp = { rot: 0, flip: 0 }, bv = { rot: 0, flip: 0 }, over = { rot: false, flip: false, rotOut: -1e9, flipOut: -1e9 };
const shade = v => { const c = Math.round(255 - 58 * v); return `rgb(${c},${c},${c})`; };
let drag = null, ghosts = [], raf = 0, last = 0, pan = null, pull = null, LD = null, dpull = null, ranim = null, rotDown = null, flipDown = false, fanim = null;
const vw = { x: BX, y: BY, w: BW, h: BH }, vt = { ...vw }, clamp = (v, a, b) => Math.min(Math.max(v, a), b);
// ---------- звук ----------
let AC = null, muted = false; try { muted = localStorage.getItem('snd') === '0'; } catch (e) {}
function tone(f0, f1, dur, vol, type = 'sine', delay = 0) {
  if (muted) return; AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + .03); }
const SND = { pick: () => tone(520, 700, .07, .04), put: () => tone(300, 200, .07, .05), back: () => tone(500, 260, .14, .035),
  hang: () => { tone(190, 120, .16, .05); tone(430, 320, .1, .008, 'triangle', .02); }, tick: () => tone(1100, 900, .012, .012, 'triangle'), snap: () => { tone(230, 120, .09, .035); }, undo: () => tone(620, 420, .08, .035), redo: () => tone(420, 620, .08, .035),
  restart: () => { tone(400, 200, .2, .035); tone(300, 150, .25, .03, 'sine', .08); }, warn: () => tone(330, 300, .25, .03, 'triangle'),
  ok: () => { tone(523, 523, .12, .045); tone(784, 784, .22, .045, 'sine', .1); }, bad: () => tone(300, 220, .22, .035, 'triangle') };
// ---------- история ----------
const snap = () => JSON.stringify({ c: chains, f: free, t: { rail: table.rail, block: table.block, x: Math.round(table.x), stack: table.stack, dyn: table.dyn } });
let hist = [snap()], hi = 0;
function ui() { undo.disabled = hi === 0; redo.disabled = hi >= hist.length - 1; sndUI(); }
function commit() { const x = snap(); if (x !== hist[hi]) { hist.length = hi + 1; hist.push(x); hi++; } ui(); }
function restore(x) { PF[0] = PF[1] = 0; dpull = null; const o = JSON.parse(x); chains.forEach((c, i) => { c.length = 0; c.push(...o.c[i]); });
  for (const k in free) delete free[k]; Object.assign(free, o.f); Object.assign(table, o.t, { v: 0, F: 0 }); for (const k in st) delete st[k];
  chains.forEach(c => c.forEach((id, i) => st[id] = { F: loadBelow(c, i), v: 0, dx: 0, dy: 0 })); sw.forEach(q => q.v += .25); wake(); }
function undoA() { if (!drag && hi > 0) { restore(hist[--hi]); SND.undo(); } ui(); }
function redoA() { if (!drag && hi < hist.length - 1) { restore(hist[++hi]); SND.redo(); } ui(); }
function clearAll() { PF[0] = PF[1] = 0; dpull = null; chains.forEach(c => c.length = 0); for (const k in free) delete free[k]; Object.assign(table, { rail: null, block: false, x: XMAX, stack: [], dyn: null, v: 0, F: 0 }); }
function collectFly() { const out = [], q = sel => ws.querySelector(sel), T = table;
  chains.forEach((c, ci) => c.forEach((id, i) => { const el = q(`.it[data-c="${ci}"][data-i="${i}"]`); if (el) out.push(flyFrom(id, el)); }));
  T.stack.forEach((id, i) => { const el = q(`.it[data-t="stack"][data-i="${i}"]`); if (el) out.push(flyFrom(id, el)); });
  [[T.dyn, 'dyn'], [T.block && 'blk', 'block'], [T.rail && 'rail', 'rail']].forEach(([id, t]) => { const el = id && q(`.it[data-t="${t}"]`); if (el) out.push(flyFrom(id, el)); });
  if (free.ruler) { const el = q('.it[data-f="ruler"]'); if (el) out.push(flyFrom('ruler', el, free.ruler.h)); }
  return out; }
function restart() { if (drag) return; const fx = collectFly(); clearAll(); resetForm(); setZoom(1, 385, 437); fx.forEach((d, k) => sendToCase(d, k > 0)); SND.restart(); commit(); wake(); }
function setZoom(z, cx, cy) { z = clamp(z, 1, 3.5); const w = BW / z, h = BH / z; vt.w = w; vt.h = h; vt.x = clamp(cx - w / 2, BX, BX + BW - w); vt.y = clamp(cy - h / 2, BY, BY + BH - h); ui(); wake(); }
const zoomBy = f => setZoom(BW / vt.w * f, vt.x + vt.w / 2, vt.y + vt.h / 2);

const clampFree = p => ({ h: p.h, x: p.h ? clamp(p.x, 0, WW - RULW / 2) : clamp(p.x, 30, WW - 30), y: p.h ? clamp(p.y, 4, BY + BH - 30) : clamp(p.y, 4, 800) });
const byId = id => EQUIP.find(e => e.id === id);
function note(t, cls) { const box = document.getElementById('fh'); if (box.classList.contains('nar')) return; const txt = NBT(t), last = box.lastElementChild;
  if (last && last.textContent === txt) { clearTimeout(last._t); last._t = setTimeout(() => last.remove(), 6500); return; }
  const d = document.createElement('div'); d.className = 'cl ' + cls; d.textContent = txt; box.appendChild(d); while (box.children.length > 2) box.firstChild.remove(); d._t = setTimeout(() => d.remove(), 6500); }
function say(t) { note(t, 'say'); }
function warn(t) { SND.warn(); note(t, 'wrn'); }
function narr(t) { const f = document.getElementById('fh'); f.classList.add('nar'); f.textContent = NBT(t); }
function narrOff() { const f = document.getElementById('fh'); f.classList.remove('nar'); f.textContent = ''; }
const loadBelow = (c, i) => { let m = 0; for (let j = i + 1; j < c.length; j++) m += byId(c[j]).mass; return m * G; };
const elastic = c => c.map(byId).find(e => e.type === 'dyn' || e.type === 'spring');
const pullable = c => { if (!c.length) return false; const t = byId(c[c.length - 1]).type; return t === 'dyn' || t === 'spring' || (t === 'mass' && !!elastic(c)); };
const PF = [0, 0], LB = (c, i) => loadBelow(c, i) + PF[chains.indexOf(c)];   // PF — дополнительная сила, с которой ученик тянет вниз
const bot = id => byId(id).bottom(st[id].F);
const chainEnd = ci => chains[ci].reduce((y, id) => y + bot(id), HOOKS[ci].y);
// точка верхнего крючка предмета с учётом того, за какое место его держат
function origin(d) { const a = d.ang * Math.PI / 180, X = d.sc * d.lx, Y = d.sc * d.ly; return { x: d.x - (X * Math.cos(a) - Y * Math.sin(a)), y: d.y - (X * Math.sin(a) + Y * Math.cos(a)) }; }
const near = d => { const o = origin(d); return HOOKS.findIndex((h, ci) => Math.abs(o.x - h.x) < 70 && Math.abs(o.y - chainEnd(ci)) < 90); };

function tableStep(dt) {   // брусок на рейке: трение покоя и скольжения
  const T = table; if (!T.block) { T.F = 0; return false; }
  const e = T.dyn && byId(T.dyn), m = .05 + T.stack.reduce((s, i) => s + byId(i).mass, 0), mk = MU[T.rail] * m * G;
  const V0 = 36;   // скорость равномерного движения, px/с
  for (let k = 0; k < 4; k++) { const h = dt / 4;
    T.F = e && pull ? e.fmax * clamp((T.x - OFF - pull.xp) / DL, 0, 1.05) : 0;
    if (e && pull && T.x - OFF - pull.xp < -1) { T.x = clamp(pull.xp + OFF, XMIN, XMAX); T.v = 0; T.F = 0; continue; }   // динамометр сдвигает брусок вправо без растяжения
    if (e && pull) {   // курсор далеко влево: сила равна трению скольжения, брусок едет медленно и ровно
      if (T.v < -.5) { if (T.F < mk * .9) { T.v = 0; } else { T.v = -V0; T.F = mk; } }
      else if (T.F > mk * 1.15) { T.v = -V0; T.F = mk; }
      else T.v = 0;
    } else if (T.v < -.5 || T.v > .5) { const d = T.v < 0 ? -1 : 1; T.v -= d * Math.min(Math.abs(T.v), mk / m * SC * h * 4); if (d * T.v < 0) T.v = 0; }
    T.x += T.v * h; if (T.x < XMIN) { T.x = XMIN; T.v = 0; } if (T.x > XMAX) { T.x = XMAX; T.v = 0; } }
  return Math.abs(T.v) > .5 || !!(e && pull);
}
function rotateRuler(id) { const q = free[id], [cx0, cy0] = rulCenter(q.h), nh = !q.h, [cx1, cy1] = rulCenter(nh);
  const n = clampFree({ x: q.x + cx0 - cx1, y: q.y + cy0 - cy1, h: nh });
  ranim = { id, t0: performance.now(), from: nh ? 90 : -90 }; free[id] = n; SND.put(); commit(); wake(); }
function step(dt) {
  bp.rot += ((rotDown ? 1 : 0) - bp.rot) * (1 - Math.exp(-dt * 20)); bp.flip += ((flipDown ? 1 : 0) - bp.flip) * (1 - Math.exp(-dt * 20));
  const nowT = performance.now(), coarse = matchMedia('(hover:none)').matches, tgR = rotDown || over.rot || nowT < over.rotOut + 900 || coarse ? 1 : 0, tgF = flipDown || over.flip || nowT < over.flipOut + 900 || coarse ? 1 : 0;
  bv.rot += (tgR - bv.rot) * (1 - Math.exp(-dt * 12)); bv.flip += (tgF - bv.flip) * (1 - Math.exp(-dt * 12));
  let busy = Math.abs(bv.rot - tgR) > .01 || Math.abs(bv.flip - tgF) > .01 || (!over.rot && nowT < over.rotOut + 950) || (!over.flip && nowT < over.flipOut + 950) || Math.abs(bp.rot - (rotDown ? 1 : 0)) > .01 || Math.abs(bp.flip - (flipDown ? 1 : 0)) > .01 || !!drag || !!dpull || !!ranim || !!fanim || ghosts.length > 0 || tableStep(dt);
  chains.forEach((c, ci) => { c.forEach((id, i) => { const s = st[id], T = LB(c, i), z = byId(id).type === 'spring' ? .44 : .8, w = 15;
      for (let k = 0; k < 3; k++) { s.v += (w * w * (T - s.F) - 2 * z * w * s.v) * dt / 3; s.F += s.v * dt / 3; }
      s.dx *= Math.exp(-dt * 9); s.dy *= Math.exp(-dt * 9);
      if (Math.abs(T - s.F) > .002 || Math.abs(s.v) > .01 || Math.abs(s.dx) + Math.abs(s.dy) > .3) busy = true; });
    const q = sw[ci]; q.v += (-20 * q.a - 3.4 * q.v) * dt; q.a += q.v * dt;
    if (Math.abs(q.a) > .0004 || Math.abs(q.v) > .004) busy = true; });
  if (drag) { const k = 1 - Math.exp(-dt * 12); drag.ang += (0 - drag.ang) * k; drag.sc += (1 - drag.sc) * k; }
  ghosts.forEach(g => { if (g.tx !== undefined) { const k = 1 - Math.exp(-dt * 12); g.x += (g.tx - g.x) * k; g.y += (g.ty - g.y) * k; g.ang += (g.tang - g.ang) * k; g.sc += (g.tsc - g.sc) * k; g.age = (g.age || 0) + dt; g.life = (Math.hypot(g.tx - g.x, g.ty - g.y) < 2 && Math.abs(g.sc - g.tsc) < .015) || g.age > 1.3 ? 0 : 1; } else { g.life -= dt * 4; g.sc *= 1 - dt * 3; } });
  ghosts = ghosts.filter(g => g.life > 0);
  const kv = 1 - Math.exp(-dt * 14); for (const k in vw) { const d = vt[k] - vw[k]; vw[k] += d * kv; if (Math.abs(d) > .05) busy = true; else vw[k] = vt[k]; }
  return busy;
}
function loop(t) { const dt = Math.min((t - last) / 1000 || .016, .033); last = t; const busy = step(dt); render(); raf = busy ? requestAnimationFrame(loop) : 0; }
const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };

const tableSvg = () => { const t = tableSvg0(); return t ? `<g transform="translate(0 ${-TDY})">${t}</g>` : ''; };
const dropHint = () => { const t = dropHint0(); return t ? `<g transform="translate(0 ${-TDY})">${t}</g>` : ''; };
function flipRail() { const T = table; fanim = { t0: performance.now(), from: T.rail }; T.rail = T.rail === 'A' ? 'B' : 'A'; SND.put(); say('Поверхность ' + (T.rail === 'A' ? 'А' : 'Б')); commit(); wake(); }
function tableSvg0() {
  const T = table; if (!T.rail) return '';
  let fa = null; const fo = fanim;
  if (fo) { const t = (performance.now() - fo.t0) / 360; if (t >= 1) fanim = null; else fa = t * t * (3 - 2 * t); }
  const rd = fa === null ? byId('rail').draw(T.rail) : `<g opacity="${(1 - fa).toFixed(3)}">${byId('rail').draw(fo.from)}</g><g opacity="${fa.toFixed(3)}">${byId('rail').draw(T.rail)}</g>`;
  const sx = fa === null ? 1 : Math.max(.04, Math.abs(Math.cos(Math.PI * fa))), letter = fa !== null && fa < .5 ? fo.from : T.rail;
  let s = `<g class="it" data-t="rail" transform="translate(${RX0} ${RY})" filter="url(#sh)" style="cursor:grab">${rd}</g>
  <g class="flip" opacity="${bv.flip.toFixed(3)}" transform="translate(${RX1 + 16} 828)" style="cursor:pointer"><g transform="scale(${(1 - .07 * bp.flip).toFixed(3)})"><circle r="12" fill="${shade(bp.flip)}" stroke="#35506a" stroke-width="2"/><text y="4.5" transform="scale(${sx.toFixed(3)} 1)" text-anchor="middle" font-size="13" font-weight="700" fill="#1b55b3" pointer-events="none">${letter === 'A' ? 'А' : 'Б'}</text></g></g>`;
  if (!T.block) return s;
  let y = -30, k = '';
  T.stack.forEach((id, i) => { y -= byId(id).spec.h; k += `<g class="it" data-t="stack" data-i="${i}" transform="translate(0 ${y - 12})" style="cursor:grab">${byId(id).flat()}</g>`; });
  const hk = '#a3afb9', rl = free.ruler;
  if (rl && rl.h) s += `<line x1="${T.x - 38}" x2="${T.x - 38}" y1="${Math.min(RY - 30, rl.y)}" y2="${Math.max(RY, rl.y + 30)}" stroke="#d6262c" stroke-width="1" stroke-dasharray="3 3" opacity=".7"/>`;
  s += `<g transform="translate(${T.x} ${RY})" filter="url(#sh)"><g class="it" data-t="block" style="cursor:grab"><rect x="-38" y="-30" width="76" height="30" rx="2" fill="url(#wood)" stroke="#9a7440"/><path d="M-30 -20h60M-30 -11h60" stroke="#b98b52" stroke-width=".6" opacity=".7"/><path d="M-38 -15h-8M38 -15h8" stroke="${hk}" stroke-width="2.4"/><circle cx="-50" cy="-15" r="4.2" fill="none" stroke="${hk}" stroke-width="2.4"/><circle cx="50" cy="-15" r="4.2" fill="none" stroke="${hk}" stroke-width="2.4"/></g>${k}</g>`;
  if (T.dyn) { const e = byId(T.dyn), xh = T.x - 76, f = Math.min(T.F / e.fmax, 1.05), rx = xh - (233 + f * DL);
    s += `<path d="M${T.x - 54} 803L${xh} 793" stroke="#7b8791" stroke-width="1.5"/><g class="it" data-t="dyn" transform="translate(${xh} 793) rotate(90)" filter="url(#sh)" style="cursor:grab">${e.draw(T.F)}</g>
    <circle class="pull" cx="${rx}" cy="793" r="15" fill="#1b55b3" fill-opacity="${pull ? .25 : .001}" style="cursor:ew-resize"/>`;
    if (!pull && T.F < .001) s += `<text x="${rx - 22 - 4 * Math.sin(performance.now() / 200)}" y="798" font-size="16" fill="#1b55b3" opacity=".8" pointer-events="none">◀</text>`; }
  return s;
}
function render() {
  ws.setAttribute('viewBox', `${vw.x} ${vw.y} ${vw.w} ${vw.h}`);
  let s = `<defs><linearGradient id="tbl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b79a74"/><stop offset="1" stop-color="#8f7456"/></linearGradient><filter id="fblur" x="-20%" y="-300%" width="140%" height="700%"><feGaussianBlur stdDeviation="3.5"/></filter><linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dbe2e8"/><stop offset=".4" stop-color="#a3aeb8"/><stop offset="1" stop-color="#626e79"/></linearGradient><radialGradient id="glow"><stop offset="0" stop-color="#6aa4ff" stop-opacity=".7"/><stop offset="1" stop-color="#6aa4ff" stop-opacity="0"/></radialGradient></defs>
  <rect width="800" height="900" fill="#dfe7ec"/><path d="M0 120H800M0 240H800M0 360H800M0 480H800M0 600H800M0 720H800" stroke="#cfd9e0" stroke-width="1"/>
  <g transform="translate(0 -80)"><rect y="838" width="800" height="62" fill="url(#tbl)"/><rect y="836" width="800" height="4" fill="#d9c3a0"/>
  <ellipse cx="138" cy="846" rx="100" ry="5" fill="#2a1d10" opacity=".4" filter="url(#fblur)"/><rect x="40" y="826" width="196" height="16" rx="5" fill="#39424b"/><rect x="40" y="826" width="196" height="5" rx="3" fill="#5a6671"/></g>
  <rect x="62" y="36" width="16" height="712" fill="url(#rod)"/><rect x="52" y="32" width="36" height="26" rx="4" fill="#4a535c"/><circle cx="70" cy="45" r="5" fill="#9aa6b0"/>
  <rect x="78" y="38" width="526" height="13" rx="4" fill="url(#beam)" filter="url(#sh)"/>`;
  HOOKS.forEach(h => s += `<path d="M${h.x} 50v12a5.5 5.5 0 1 0 5.5 5.5" fill="none" stroke="#6f7a84" stroke-width="3.2" stroke-linecap="round"/>`);
  let hh = '';
  if (drag && !ANIMATING) { const t = byId(drag.id).type, pu = 1.2 * Math.sin(performance.now() / 300);
    HOOKS.forEach((h, ci) => { if (((t === 'dyn' || t === 'spring') && !chains[ci].length) || (t === 'mass' && elastic(chains[ci]))) hh += `<circle cx="${h.x}" cy="${chainEnd(ci)}" r="${15 + pu}" fill="#2d6cdf" fill-opacity=".16" stroke="#2d6cdf" stroke-width="2"/>`; }); }
  const nc = drag ? near(drag) : -1;
  if (nc >= 0) s += `<circle cx="${HOOKS[nc].x}" cy="${chainEnd(nc)}" r="${34 + 4 * Math.sin(performance.now() / 160)}" fill="url(#glow)"/>`;
  s += tableSvg() + dropHint();
  chains.forEach((c, ci) => { let y = HOOKS[ci].y, g = '';
    c.forEach((id, i) => { const e = byId(id), q = st[id];
      g += `<g transform="translate(${HOOKS[ci].x + q.dx} ${y + q.dy})" filter="url(#sh)" class="it" data-c="${ci}" data-i="${i}" style="cursor:grab">${e.draw(q.F)}</g>`; y += e.bottom(q.F); });
    if (pullable(c)) { const q = st[c[c.length - 1]];
      g += `<g class="dpull" data-c="${ci}" transform="translate(${HOOKS[ci].x + q.dx} ${y - 4 + q.dy})"><circle class="hc" r="13" style="cursor:ns-resize"/><path class="arr" d="M-5 18l5 5 5-5" fill="none" stroke="#2d6cdf" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>`; }
    s += `<g transform="rotate(${sw[ci].a * 57.3} ${HOOKS[ci].x} ${HOOKS[ci].y})">${g}</g>`; });
  s += hh;
  const now = performance.now();
  Object.entries(free).forEach(([id, p]) => { const [cx, cy] = rulCenter(p.h); let ang = 0;
    if (ranim && ranim.id === id) { const t = (now - ranim.t0) / 240; if (t >= 1) ranim = null; else ang = ranim.from * Math.pow(1 - t, 3); }
    s += `<g transform="translate(${p.x} ${p.y})" filter="url(#sh)" class="it" data-f="${id}" style="cursor:grab">${byId(id).draw(p.h, ang)}</g>
  <g class="rot" data-id="${id}" opacity="${bv.rot.toFixed(3)}" transform="translate(${p.x + cx + 35} ${p.y + cy + 35})" style="cursor:pointer"><g transform="scale(${(1 - .07 * bp.rot).toFixed(3)})"><circle r="15" fill="${shade(bp.rot)}" fill-opacity=".95" stroke="#8a7a3c" stroke-width="1.8"/><text y="7" text-anchor="middle" font-size="21" fill="#6b5d1f" pointer-events="none">↻</text></g></g>`; });
  const gh = (g, f) => `<g transform="translate(${g.x} ${g.y}) rotate(${g.ang}) scale(${g.sc}) translate(${-g.lx} ${-g.ly})" ${f}>${byId(g.id).draw(g.id === 'ruler' ? g.h : 0)}</g>`;
  let fl = ''; ghosts.forEach(g => fl += gh(g, `opacity="${g.tx !== undefined ? 1 : g.life}" filter="url(#sh)"`));
  if (drag) fl += gh(drag, 'filter="url(#shl)"');
  ws.innerHTML = s; const m = ws.getScreenCTM(); fly.innerHTML = fl ? `<g transform="matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})">${fl}</g>` : '';
  { const wr = ws.getBoundingClientRect(); fly.style.clipPath = `inset(${wr.top}px ${innerWidth - wr.right}px ${innerHeight - wr.bottom}px 0px)`; }   // за границей рабочей области предмет скрыт, слева — кейс
  const used = new Set([...chains.flat(), ...Object.keys(free), table.rail && 'rail', table.block && 'blk', ...table.stack, table.dyn, drag && drag.id, ...ghosts.filter(g => g.tx !== undefined).map(g => g.id)]);
  tray.querySelectorAll('.eq').forEach(c => { c.classList.toggle('used', used.has(c.dataset.id)); });
  loupe();
  if (table.dyn && table.F >= byId(table.dyn).fmax * 1.049 && !render.w) { warn('Перегрузка: ' + byId(table.dyn).name + ' — сила выше предела'); render.w = 1; setTimeout(() => render.w = 0, 4000); }
  chains.forEach(c => c.forEach((id, i) => { if (byId(id).over && byId(id).over(LB(c, i)) && !render.w) { warn('Перегрузка: ' + byId(id).name + ' — нагрузка выше предела'); render.w = 1; setTimeout(() => render.w = 0, 4000); } }));
}
function dropHint0() {
  if (!drag || ANIMATING) return ''; const T = table, e = byId(drag.id), pulse = .3 + .2 * Math.sin(performance.now() / 260), f = `fill="#0e1722" fill-opacity="${pulse.toFixed(3)}" stroke="#0e1722" stroke-opacity="${(pulse * 1.5).toFixed(3)}" stroke-width="1.5"`;
  if (e.type === 'rail' && !T.rail) return `<rect x="${RX0 - 4}" y="${RY - 4}" width="${RX1 - RX0 + 8}" height="28" rx="5" ${f}/>`;
  if (drag.id === 'blk' && T.rail && !T.block) { const cx = clamp(drag.x, XMIN, XMAX); return `<rect x="${cx - 40}" y="${RY - 32}" width="80" height="32" rx="3" ${f}/>`; }
  if (e.type === 'mass' && e.id !== 'blk' && T.block) { const top = RY - 30 - T.stack.reduce((a, id) => a + byId(id).spec.h, 0); return `<rect x="${T.x - e.spec.w / 2 - 2}" y="${top - e.spec.h - 2}" width="${e.spec.w + 4}" height="${e.spec.h + 4}" rx="3" ${f}/>`; }
  if (e.type === 'dyn' && T.block && !T.dyn) return `<rect x="${T.x - 76 - 255}" y="781" width="262" height="24" rx="4" ${f}/>`;
  return ''; }
function pt(ev) { const p = ws.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(ws.getScreenCTM().inverse()); }
// el — элемент, за который взяли предмет: запоминаем точку хвата в системе координат предмета
function startDrag(id, ev, fromTray, el, h) {
  const p = pt(ev); let lx = 0, ly = 0, sc = 1, ang = 0;
  if (fromTray) { const sv = el.querySelector('svg'), m = sv.getScreenCTM(), q = sv.createSVGPoint(); q.x = ev.clientX; q.y = ev.clientY; const r = q.matrixTransform(m.inverse());
    lx = r.x; ly = r.y; sc = m.a / ws.getScreenCTM().a; if (el.dataset.rot) { lx = r.y; ly = -r.x; ang = 90; } }
  else { const q = ws.createSVGPoint(); q.x = ev.clientX; q.y = ev.clientY; const r = q.matrixTransform(el.getScreenCTM().inverse()); lx = r.x; ly = r.y; }
  drag = { id, x: p.x, y: p.y, ang, sc, lx, ly, h: !!h }; SND.pick(); wake();
}
function placeTable(d, e) {
  const T = table;
  if (e.type === 'rail') { if (T.rail) return false; T.rail = 'A'; say('Наведите курсор на рейку: справа появится кнопка переворота (А ↔ Б)'); SND.put(); return true; }
  if (!T.rail) return false;
  if (e.id === 'blk') { if (T.block) return false; T.block = true; T.x = clamp(d.x, XMIN, XMAX); T.v = 0; SND.hang(); return true; }
  if (!T.block) return false;
  if (e.type === 'dyn') { if (T.dyn || d.x > T.x + 40 || d.x < T.x - 300) return false; T.dyn = e.id; LD = e.id; say('Потяните динамометр за кольцо влево — брусок поедет'); SND.hang(); return true; }
  if (e.type === 'mass') { if (Math.abs(d.x - T.x) > 90 || T.stack.length >= 5) return false; T.stack.push(e.id); SND.put(); return true; }
  return false;
}
const overKit = ev => { const el = document.elementFromPoint(ev.clientX, ev.clientY); return !!(el && el.closest('#case')); };
function sendToCase(d, quiet) { const e = byId(d.id), g = { ...d, life: 1 }, card = tray.querySelector(`.eq[data-id="${d.id}"]`);
  if (card) { const r = card.getBoundingClientRect(), q = ws.createSVGPoint(), ctm = ws.getScreenCTM(); q.x = r.left + r.width / 2; q.y = r.top + r.height / 2; const w = q.matrixTransform(ctm.inverse());
    g.tsc = card.querySelector('svg').getScreenCTM().a / ctm.a; g.tang = d.h || e.horiz ? 90 : 0; const a = g.tang * Math.PI / 180, c = d.h ? [RULW / 2, 15] : e.horiz ? [RAILW / 2, 10] : e.type === 'free' ? [5, RULW / 2] : [0, e.h / 2], X = g.tsc * (d.lx - c[0]), Y = g.tsc * (d.ly - c[1]);
    g.tx = w.x + X * Math.cos(a) - Y * Math.sin(a); g.ty = w.y + X * Math.sin(a) + Y * Math.cos(a); }
  ghosts.push(g); if (!quiet) SND.back(); wake(); }
function drop(ev) {
  const d = drag, e = byId(d.id), o = origin(d); drag = null; document.getElementById('case').classList.remove('drop');
  const back = () => sendToCase(d);
  if (overKit(ev)) back();
  else if (e.type === 'free') { free[d.id] = clampFree({ x: o.x, y: o.y, h: d.h }); SND.put(); }
  else { const ci = e.type === 'rail' ? -1 : near(d); let ok = false;
    if (ci >= 0) { st[d.id] = { F: 0, v: 0, dx: o.x - HOOKS[ci].x, dy: o.y - chainEnd(ci) }; chains[ci].push(d.id); if (e.type === 'dyn') LD = d.id; sw[ci].v += (Math.random() < .5 ? -1 : 1) * .35; SND.hang(); ok = true; }
    else if (d.y > 400) ok = placeTable(d, e);
    if (!ok) { back(); warn('Предмет вернулся в ящик: повесьте его на крючок или поставьте на рейку'); } }
  commit(); wake();
}
document.addEventListener('pointermove', ev => {
  if (drag) { const p = pt(ev); drag.x = Math.min(p.x, vw.x + vw.w); drag.y = clamp(p.y, vw.y, vw.y + vw.h); document.getElementById('case').classList.toggle('drop', overKit(ev)); wake(); }
  else if (pull) { pull.xp = pt(ev).x - pull.off; wake(); }
  else if (pan) { const u = ws.getScreenCTM().a; vt.x = vw.x = clamp(pan.x - (ev.clientX - pan.cx) / u, BX, BX + BW - vw.w); vt.y = vw.y = clamp(pan.y - (ev.clientY - pan.cy) / u, BY, BY + BH - vw.h); render(); } });
document.addEventListener('pointerup', ev => { pan = null; ws.style.cursor = ''; if (pull) { pull = null; commit(); wake(); } if (drag) drop(ev);
  if (flipDown) { flipDown = false; if (ev.target.closest && ev.target.closest('.flip') && table.rail) flipRail(); wake(); }
  if (rotDown) { const id = rotDown, rt = ev.target.closest && ev.target.closest('.rot'); rotDown = null; if (rt && rt.dataset.id === id && free[id]) rotateRuler(id); wake(); } });
ws.addEventListener('pointerdown', ev => {
  if (ev.button) return;
  const T = table, rt = ev.target.closest('.rot');
  if (rt) { ev.preventDefault(); rotDown = rt.dataset.id; wake(); return; }
  if (ev.target.closest('.flip')) { ev.preventDefault(); flipDown = true; wake(); return; }
  if (ev.target.closest('.pull')) { ev.preventDefault(); const p = pt(ev), f = Math.min(T.F / byId(T.dyn).fmax, 1.05); pull = { off: p.x - (T.x - 76 - 233 - f * DL), xp: 0 }; pull.xp = p.x - pull.off; wake(); return; }
  const dpe = ev.target.closest('.dpull');
  if (dpe) { ev.preventDefault(); const ci = +dpe.dataset.c; dpull = { ci, D: elastic(chains[ci]), y0: pt(ev).y, F0: PF[ci], idx: -1 }; SND.pick(); wake(); return; }
  const g = ev.target.closest('.it');
  if (!g) { if (vt.w < BW) { pan = { cx: ev.clientX, cy: ev.clientY, x: vt.x, y: vt.y }; ws.style.cursor = 'grabbing'; } return; }
  if (g.dataset.f) { const id = g.dataset.f, h = free[id].h; delete free[id]; startDrag(id, ev, false, g, h); return; }
  const t = g.dataset.t;
  if (t === 'stack') { if (+g.dataset.i !== T.stack.length - 1) return warn('Сначала снимите верхние грузы'); startDrag(T.stack.pop(), ev, false, g); }
  else if (t === 'block') { if (T.stack.length || T.dyn) return warn('Сначала снимите грузы и динамометр'); T.block = false; startDrag('blk', ev, false, g); }
  else if (t === 'dyn') { const id = T.dyn; T.dyn = null; startDrag(id, ev, false, g); }
  else if (t === 'rail') { if (T.block) return warn('Сначала снимите брусок'); T.rail = null; startDrag('rail', ev, false, g); }
  else { const c = chains[+g.dataset.c];
    if (+g.dataset.i !== c.length - 1) return warn('Сначала снимите нижние предметы');
    sw[+g.dataset.c].v += .3; startDrag(c.pop(), ev, false, g); } });
ws.addEventListener('wheel', ev => { ev.preventDefault(); const p = pt(ev), z = clamp(BW / vt.w * Math.exp(-ev.deltaY * .0015), 1, 3.5), w = BW / z, h = BH / z;
  vt.w = w; vt.h = h; vt.x = clamp(p.x - (p.x - vw.x) * w / vw.w, BX, BX + BW - w); vt.y = clamp(p.y - (p.y - vw.y) * h / vw.h, BY, BY + BH - h); ui(); wake(); }, { passive: false });
const $ = id => document.getElementById(id), undo = $('undo'), redo = $('redo'), snd = $('snd');
const ICON = {
  on: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  off: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M16 9l5 6M21 9l-5 6"/></svg>' };
function sndUI() { snd.innerHTML = muted ? ICON.off : ICON.on; snd.dataset.tip = (muted ? 'Звук выключен' : 'Звук включён') + ' (Alt+M)'; }
function toggleSound() { muted = !muted; try { localStorage.setItem('snd', muted ? '0' : '1'); } catch (e) {} sndUI(); if (!muted) SND.pick(); }
undo.onclick = undoA; redo.onclick = redoA; $('rst').onclick = restart; snd.onclick = toggleSound; $('hnt').onclick = showHint;
$('hp').onclick = () => $('help').hidden = false; $('hx').onclick = () => $('help').hidden = true; $('tos').onclick = e => { e.preventDefault(); $('tosm').hidden = false; }; $('tx').onclick = () => $('tosm').hidden = true;
['help', 'tosm', 'varm', 'exm', 'rsm', 'vidm'].forEach(id => { const o = $(id); let dwn = false; o.addEventListener('pointerdown', e => { dwn = e.target === o; }); o.addEventListener('click', e => { if (e.target === o && dwn) { o.hidden = true; if (id === 'vidm' && window.closeVideo) closeVideo(); } dwn = false; }); });   // окно закрывается, только если нажатие началось на затемнении
document.addEventListener('keydown', ev => {
  const inp = /INPUT|SELECT|TEXTAREA/.test(ev.target.tagName), m = ev.ctrlKey || ev.metaKey, c = ev.code;
  if (c === 'Escape') { ['help', 'tosm', 'varm', 'cm', 'exm', 'rsm', 'vidm'].forEach(id => $(id).hidden = true); if (window.closeVideo) closeVideo(); return; }
  if (m && c === 'KeyZ' && !inp) { ev.preventDefault(); ev.shiftKey ? redoA() : undoA(); } else if (m && c === 'KeyY' && !inp) { ev.preventDefault(); redoA(); }
  else if (ev.altKey && !m) { if (c === 'KeyR') { ev.preventDefault(); guard(restart); } else if (c === 'KeyM') { ev.preventDefault(); toggleSound(); } else if (c === 'KeyH') { ev.preventDefault(); showHint(); } }
  else if (!m && !inp) { if (c === 'Equal' || c === 'NumpadAdd') zoomBy(1.25); else if (c === 'Minus' || c === 'NumpadSubtract') zoomBy(.8); else if (c === 'Digit0' || c === 'Numpad0') setZoom(1, 400, 450); } });

/* подсказка */
let hbT;
function showHint() { const b = $('hintbox'), fl = b.parentNode; b.textContent = NBT(hintText()); b.hidden = false; b.style.opacity = 1; fl.classList.add('hint'); clearTimeout(hbT); SND.pick();
  hbT = setTimeout(() => { b.style.opacity = 0; hbT = setTimeout(() => { b.hidden = true; fl.classList.remove('hint'); }, 1000); }, 9000); }

/* лупа для шкал динамометров: показываются все динамометры на столе, при двух и более — мельче */
let lastLp = '';
const dynOut = () => [...new Set([...chains.flat(), table.dyn].filter(id => id && byId(id).type === 'dyn'))];
const dynF = id => { if (id === table.dyn) return table.F; const ci = chains.findIndex(c => c.includes(id)); return ci < 0 ? 0 : LB(chains[ci], chains[ci].indexOf(id)); };   // в лупе показание без инерции колебаний
function lpD(D) {
  const C = D.C, F = Math.min(Math.max(dynF(D.id), 0), D.fmax * 1.05), k = 150 / (11 * C), Y = v => 150 + (v - F) * k;
  const i0 = Math.max(0, Math.ceil((F - 11 * C) / C - 1e-9)), i1 = Math.min(Math.round(D.fmax / C), Math.floor((F + 11 * C) / C + 1e-9));
  let s = `<svg viewBox="0 -24 130 372" preserveAspectRatio="xMidYMid meet"><defs><clipPath id="lpc${D.id}"><rect y="0" width="130" height="300"/></clipPath></defs><text x="65" y="-7" text-anchor="middle" font-size="15" font-weight="700" style="fill:var(--tx)">Динамометр №${D.id[1]}</text><g clip-path="url(#lpc${D.id})"><rect x="4" y="0" width="122" height="300" rx="4" fill="${D.bg}" stroke="#8a8f95" stroke-width="2"/><text x="118" y="22" text-anchor="end" font-size="17" font-weight="700" fill="#222">Н</text>`;
  for (let i = i0; i <= i1; i++) { const y = Y(i * C), big = i % D.major === 0;
    s += `<line x1="6" x2="${big ? 44 : 26}" y1="${y}" y2="${y}" stroke="#222" stroke-width="${big ? 1.6 : 1}"/>`;
    if (i % D.lab === 0) s += `<text x="50" y="${y + 6}" font-size="18" font-weight="600" fill="#222">${String(+(i * C).toFixed(1)).replace('.', ',')}</text>`; }
  return s + `<rect x="6" y="148.5" width="118" height="3" fill="#d22"/><path d="M6 140L22 150L6 160Z" fill="#d22"/></g></svg>`; }
function loupe() {
  const o = dynOut(), n = o.length;
  const h = n ? `<div class="pair n${n}">${o.map(id => `<div class="slot">${lpD(byId(id))}</div>`).join('')}</div>` : '<div class="pair"><div class="slot"><span class="hint">Повесьте динамометр на крючок штатива или подцепите его к бруску</span></div></div>';
  if (h !== lastLp) { $('lp').innerHTML = h; lastLp = h; } }

/* ящик-кейс: предметы стоят вертикально, у каждого своя «ячейка» */
function cardVB(e) { if (e.horiz) return [-24, -4, 28, RAILW + 8];
  if (e.type === 'free') return [-12, -2, 34, e.h + 4];
  const w = e.type === 'dyn' ? 54 : e.type === 'spring' ? 76 : e.spec.w + 4; return [-w / 2, -2, w, e.h + 4]; }
function cardHTML(e, S) { const [x, y, w, h] = cardVB(e); return `<svg viewBox="${x} ${y} ${w} ${h}" style="width:calc(${w * S}px * var(${e.type === 'mass' ? '--km' : '--k'}, 1));height:calc(${h * S}px * var(${e.type === 'mass' ? '--km' : '--k'}, 1))">${e.horiz ? `<g transform="rotate(90)">${e.draw(0)}</g>` : e.draw(0)}</svg>`; }
const scaleOf = e => e.type === 'mass' ? .8 : e.type === 'dyn' ? .38 : .3;
const labelOf = e => e.type === 'dyn' ? `№${e.id[1]}<br>${e.fmax} Н` : e.type === 'spring' ? `Пружина<br>№${e.id[1]}` : e.id === 'blk' ? 'Брусок' : e.id === 'ruler' ? 'Линейка' : e.id === 'rail' ? 'Рейка А/Б' : `№${e.id[1]}`;
const mkCard = id => { const e = byId(id), c = document.createElement('div'); c.className = 'eq'; c.dataset.id = id; if (e.horiz) c.dataset.rot = '1';
  c.innerHTML = cardHTML(e, scaleOf(e));
  c.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); delete free[e.id]; startDrag(e.id, ev, true, c); }); return c; };
{ const row = document.createElement('div'), wcol = document.createElement('div'); row.className = 'trow top'; wcol.className = 'wcol';
  ['d1', 'd2', 's1', 's2', 'rail', 'ruler'].forEach(id => row.appendChild(mkCard(id)));
  [['w1', 'w2', 'w3'], ['w4', 'w5', 'w6'], ['blk']].forEach(ids => { const wr = document.createElement('div'); wr.className = 'wrow'; ids.forEach(id => wr.appendChild(mkCard(id))); wcol.appendChild(wr); });
  row.appendChild(wcol); tray.appendChild(row); }

/* кейс по высоте равен рабочей области: подбираем масштаб предметов */
function fitCase() {
  const tr = $('tray'), nav = $('nav');
  if (matchMedia('(max-width:900px)').matches) { nav.style.height = ''; tr.style.setProperty('--k', 1); tr.style.setProperty('--km', 1); return; }
  nav.style.height = ws.getBoundingClientRect().height + 'px';   // панель «работы — кейс — комментарии» по высоте равна рабочей области
  if (!tr.clientHeight) return;
  const cst = getComputedStyle(tr), padX = parseFloat(cst.paddingLeft) + parseFloat(cst.paddingRight), padY = parseFloat(cst.paddingTop) + parseFloat(cst.paddingBottom);
  const trow = tr.querySelector('.trow.top'), wcol = tr.querySelector('.wcol'), rul = tr.querySelector('.eq[data-id="ruler"]'), gap = parseFloat(getComputedStyle(trow).columnGap) || 0;
  const rw = r => [...r.children].reduce((a, c) => a + c.offsetWidth, 0) + (parseFloat(getComputedStyle(r).columnGap) || 0) * (r.children.length - 1);
  let k = parseFloat(tr.style.getPropertyValue('--k')) || 1;
  for (let i = 0; i < 28; i++) {
    tr.style.setProperty('--k', k); tr.style.setProperty('--km', 1);
    const avW = tr.clientWidth - padX, avH = tr.clientHeight - padY, others = rw(trow) - wcol.offsetWidth - gap;
    const natW = Math.max(...[...wcol.children].map(rw)), natH = wcol.offsetHeight;
    tr.style.setProperty('--km', clamp(Math.min(k * 1.5, avH / natH, Math.max(.3, (avW - others) / natW)), .3, 1.8));   // грузы крупнее остальных предметов в 1,5 раза, пока хватает места
    const r = Math.min(avH / rul.offsetHeight, avW / rw(trow));
    if (Math.abs(r - 1) < .008) break; k = clamp(k * (1 + (r - 1) * .9), .3, 3); } }
{ const ro = new ResizeObserver(fitCase); ro.observe(ws); ro.observe($('nav')); } addEventListener('load', fitCase);

/* тема: тёмная по умолчанию */
const thm = $('thm');
function themeUI() { const dark = document.documentElement.dataset.theme !== 'light';
  thm.innerHTML = dark ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
  thm.dataset.tip = dark ? 'Светлая тема' : 'Тёмная тема'; }
thm.onclick = () => { const t = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; document.documentElement.dataset.theme = t; try { localStorage.setItem('theme', t); } catch (e) {} themeUI(); };
themeUI();

/* растяжение динамометра: тянем за кольцо вниз, пока кнопка зажата */
document.addEventListener('pointermove', ev => { if (!dpull) return; const p = pt(ev), D = dpull.D;
  PF[dpull.ci] = clamp(dpull.F0 + D.fpx * (p.y - dpull.y0), 0, D.cap);
  const idx = Math.floor(PF[dpull.ci] / D.tick + 1e-6); if (idx !== dpull.idx) { dpull.idx = idx; SND.tick(); } wake(); });
document.addEventListener('pointerup', () => { if (dpull) { PF[dpull.ci] = 0; dpull = null; SND.snap(); wake(); } });

/* всплывающие подписи предметов, как в мензурной */
const tipEl = $('tip'); let tipT = 0, tlx = 0, tly = 0;
const nameFor = g => { if (g.dataset.f) return byId(g.dataset.f).name;
  if (g.dataset.c !== undefined) { const id = chains[+g.dataset.c][+g.dataset.i]; return id ? byId(id).name : ''; }
  const t = g.dataset.t, T = table; return t === 'stack' ? byId(T.stack[+g.dataset.i]).name : t === 'block' ? 'Брусок' : t === 'dyn' ? byId(T.dyn).name : t === 'rail' ? 'Рейка А / Б' : ''; };
function hideTip() { clearTimeout(tipT); tipEl.hidden = true; }
function hoverTip(ev, getName) { clearTimeout(tipT); if (Math.hypot(ev.clientX - tlx, ev.clientY - tly) > 2) tipEl.hidden = true; tlx = ev.clientX; tly = ev.clientY;
  if (drag || dpull || pull) return hideTip(); const n = getName(); if (!n) return;
  tipT = setTimeout(() => { tipEl.textContent = NBT(n); tipEl.style.left = tlx + 14 + 'px'; tipEl.style.top = tly + 20 + 'px'; tipEl.hidden = false; }, 550); }
ws.addEventListener('pointermove', ev => hoverTip(ev, () => { const g = ev.target.closest('.it'); return g ? nameFor(g) : ''; }));
tray.addEventListener('pointermove', ev => hoverTip(ev, () => { const c = ev.target.closest('.eq'); return c && !c.classList.contains('used') ? byId(c.dataset.id).name : ''; }));
[ws, tray].forEach(e => { e.addEventListener('pointerleave', hideTip); e.addEventListener('pointerdown', hideTip); });

/* контекстное меню по правой кнопке мыши: разместить, повернуть, убрать, снять */
const cmEl = $('cm');
function hideMenu() { cmEl.hidden = true; }
function showMenu(ev, list) { hideMenu(); hideTip(); if (!list.length) return; cmEl.innerHTML = '';
  list.forEach(([t, fn, off]) => { const b = document.createElement('button'); b.textContent = NBT(t); b.disabled = !!off; b.onclick = () => { hideMenu(); fn(); }; cmEl.appendChild(b); });
  cmEl.style.left = Math.min(ev.clientX, innerWidth - 250) + 'px'; cmEl.style.top = Math.min(ev.clientY, innerHeight - 40 * list.length - 16) + 'px'; cmEl.hidden = false; }
const flyFrom = (id, el, h) => { const r = el.getBoundingClientRect(), q = ws.createSVGPoint(); q.x = r.left + r.width / 2; q.y = r.top + r.height / 2; const w = q.matrixTransform(ws.getScreenCTM().inverse()), e = byId(id), c = h ? [RULW / 2, 15] : e.horiz ? [RAILW / 2, 10] : e.type === 'free' ? [5, RULW / 2] : [0, e.h / 2];
  return { id, x: w.x, y: w.y, ang: 0, sc: 1, lx: c[0], ly: c[1], h: !!h }; };
function takeChain(ci, i) { const c = chains[ci], els = []; for (let j = i; j < c.length; j++) els.push(ws.querySelector(`.it[data-c="${ci}"][data-i="${j}"]`));
  const ids = c.splice(i); ids.forEach((id, k) => { if (els[k]) sendToCase(flyFrom(id, els[k])); }); sw[ci].v += .3; commit(); wake(); }
function takeTable(kind, i) { const T = table, q = sel => ws.querySelector(sel), out = [];
  const go = (id, el, h) => { if (el) out.push(flyFrom(id, el, h)); };
  if (kind === 'rail') { if (T.dyn) { go(T.dyn, q('.it[data-t="dyn"]')); T.dyn = null; } T.stack.slice().reverse().forEach((id, k) => go(id, q(`.it[data-t="stack"][data-i="${T.stack.length - 1 - k}"]`))); T.stack = [];
    if (T.block) { go('blk', q('.it[data-t="block"]')); T.block = false; } go('rail', q('.it[data-t="rail"]')); T.rail = null; }
  else if (kind === 'block') { if (T.dyn) { go(T.dyn, q('.it[data-t="dyn"]')); T.dyn = null; } T.stack.slice().reverse().forEach((id, k) => go(id, q(`.it[data-t="stack"][data-i="${T.stack.length - 1 - k}"]`))); T.stack = []; go('blk', q('.it[data-t="block"]')); T.block = false; }
  else if (kind === 'stack') { const ids = T.stack.splice(i), els = ids.map((id, k) => q(`.it[data-t="stack"][data-i="${i + k}"]`)); ids.forEach((id, k) => go(id, els[k])); }
  else if (kind === 'dyn') { go(T.dyn, q('.it[data-t="dyn"]')); T.dyn = null; }
  out.forEach(sendToCase); pull = null; commit(); wake(); }
function takeRuler() { const q = free.ruler, el = ws.querySelector('.it[data-f="ruler"]'); if (!q) return; const d = el && flyFrom('ruler', el, q.h); delete free.ruler; if (d) sendToCase(d); commit(); wake(); }
function hangAuto(id, ci) { st[id] = { F: 0, v: 0, dx: 0, dy: 0 }; chains[ci].push(id); if (byId(id).type === 'dyn') LD = id; sw[ci].v += .3; SND.hang(); commit(); wake(); }
function putAuto(id) { const e = byId(id), T = table, d = { x: e.type === 'dyn' ? T.x - 100 : id === 'blk' ? XMAX - 20 : T.x, y: 760 }; if (placeTable(d, e)) { commit(); wake(); } else warn('Сюда предмет сейчас не поставить'); }
function itemMenu(g) { const T = table, L = [];
  if (g.dataset.f) { L.push(['Повернуть линейку', () => rotateRuler('ruler')], ['Убрать в кейс', takeRuler]); }
  else if (g.dataset.c !== undefined) { const ci = +g.dataset.c, i = +g.dataset.i, n = chains[ci].length - 1 - i; L.push([n ? `Убрать в кейс этот предмет и всё, что ниже (${n})` : 'Снять и убрать в кейс', () => takeChain(ci, i)]); }
  else { const t = g.dataset.t, i = +g.dataset.i;
    if (t === 'rail') L.push([`Перевернуть: сейчас поверхность ${T.rail === 'A' ? 'А' : 'Б'}`, flipRail], [T.block ? 'Убрать рейку и всё, что на ней, в кейс' : 'Убрать рейку в кейс', () => takeTable('rail')]);
    else if (t === 'block') L.push([T.stack.length || T.dyn ? 'Убрать брусок с грузами и динамометром в кейс' : 'Убрать брусок в кейс', () => takeTable('block')]);
    else if (t === 'stack') L.push([i === T.stack.length - 1 ? 'Снять груз и убрать в кейс' : 'Убрать этот груз и верхние в кейс', () => takeTable('stack', i)]);
    else if (t === 'dyn') L.push(['Отцепить динамометр и убрать в кейс', () => takeTable('dyn')]); }
  return L; }
function cardMenu(id) { const e = byId(id), T = table, L = [], side = ci => ci ? 'правый' : 'левый';
  if (e.type === 'dyn' || e.type === 'spring') [0, 1].forEach(ci => L.push([`Повесить на ${side(ci)} крючок`, () => hangAuto(id, ci), chains[ci].length > 0]));
  if (e.type === 'dyn') L.push(['Подцепить к бруску на рейке', () => putAuto(id), !(T.rail && T.block && !T.dyn)]);
  if (e.type === 'mass') { [0, 1].forEach(ci => L.push([`Повесить на ${side(ci)} крючок, под предметы`, () => hangAuto(id, ci), !elastic(chains[ci])]));
    if (id === 'blk') L.push(['Поставить на рейку', () => putAuto(id), !T.rail || T.block]); else L.push(['Положить на брусок', () => putAuto(id), !(T.block && T.stack.length < 5)]); }
  if (e.type === 'rail') L.push(['Поставить на стол', () => putAuto(id), !!T.rail]);
  if (e.type === 'free') L.push(['Поставить вертикально', () => { free.ruler = clampFree({ x: 312, y: 118, h: false }); SND.put(); commit(); wake(); }], ['Поставить горизонтально', () => { free.ruler = clampFree({ x: WW - RULW, y: 850, h: true }); SND.put(); commit(); wake(); }]);
  return L; }
ws.addEventListener('contextmenu', ev => { ev.preventDefault(); if (drag || dpull || pull) return; const g = ev.target.closest('.it'); if (g) showMenu(ev, itemMenu(g)); else hideMenu(); });
tray.addEventListener('contextmenu', ev => { ev.preventDefault(); const c = ev.target.closest('.eq'); if (c && !c.classList.contains('used')) showMenu(ev, cardMenu(c.dataset.id)); else hideMenu(); });
document.addEventListener('pointerdown', ev => { if (!ev.target.closest('#cm')) hideMenu(); });
addEventListener('scroll', hideMenu);

ws.addEventListener('pointermove', ev => { const n = performance.now(), t = ev.target, r = !!(t.closest && t.closest('.it[data-f],.rot')), f = !!(t.closest && t.closest('.it[data-t="rail"],.flip'));
  if (over.rot && !r) over.rotOut = n; if (over.flip && !f) over.flipOut = n; if (r !== over.rot || f !== over.flip) { over.rot = r; over.flip = f; wake(); } });
ws.addEventListener('pointerleave', () => { const n = performance.now(); if (over.rot) over.rotOut = n; if (over.flip) over.flipOut = n; over.rot = over.flip = false; wake(); });
ws.addEventListener('dblclick', ev => { if (!ev.target.closest('.it,.rot,.flip,.dpull')) setZoom(1, 385, 437); });
render(); ui();
