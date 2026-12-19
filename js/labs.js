// Лабораторные работы: задание, форма «Измерений», проверка, подсказки. Новая работа = новый объект в LABS.
const num = id => parseFloat(document.getElementById(id).value.replace(',', '.'));
const val = id => document.getElementById(id).value;
const pm = (a, b) => `<span class="pm"><input id="${a}" inputmode="decimal"><i>±</i><input id="${b}" inputmode="decimal"></span>`;
const one = (k, id) => `<label><span data-k="${k}"></span><input id="${id}" inputmode="decimal"></label>`;
const two = (k, a, b) => `<label><span data-k="${k}"></span>${pm(a, b)}</label>`;
const legend = rows => `<div class="legend">${rows.map(([k, t]) => `<span data-k="${k}"></span> — ${t}`).join('<br>')}</div>`;
const opts = (id, lbl, arr, tex) => `<div class="col"><div class="lbl">${lbl}</div><input type="hidden" id="${id}"><div class="opts">${arr.map(([v, t]) => `<button type="button" class="opt" data-v="${v}">${tex ? `<span data-k="${t}"></span>` : t}</button>`).join('')}</div></div>`;
const PMH = '<span data-k="\\pm"></span> — абсолютная погрешность измерения';
const cm = x => String(x).replace('.', ',');
const W123 = ['w1', 'w2', 'w3'], W456 = ['w4', 'w5', 'w6'];
const idsTxt = ws => ws.map(id => '№' + id[1]).join(', ').replace(/, ([^,]*)$/, ' и $1');
const msum = ids => ids.reduce((a, id) => a + byId(id).mass, 0);
const Pset = ws => (.05 + msum(ws)) * G;   // вес бруска с грузами, Н
const sameSet = (a, b) => a.join() === b.join();
const surfRu = s => s === 'A' ? 'А' : 'Б';
const tableHint = (surf, minW, ruler) => {
  if (!table.rail) return `Достаньте рейку и поставьте её на стол\nНужна поверхность ${surfRu(surf)}: буква видна на рейке\nПеревернуть рейку можно кнопкой справа от неё (она появляется при наведении курсора)`;
  if (table.rail !== surf) return `Сейчас на рейке поверхность ${surfRu(table.rail)}\nНажмите кнопку справа от рейки, чтобы получить ${surfRu(surf)}`;
  if (!table.block) return 'Поставьте брусок на рейку';
  if (table.stack.length < minW) return `Положите на брусок грузы\nСейчас ${table.stack.length}, нужно ${minW}`;
  if (!table.dyn) return 'Достаньте динамометр и поставьте его слева от бруска\nОн сам прицепится к бруску';
  if (ruler && !free.ruler) return 'Достаньте линейку, чтобы отмерить перемещение бруска';
  return 'Отведите курсор от бруска влево, держа кольцо динамометра\nБрусок поедет равномерно, а показание динамометра будет равно силе трения\nСнимите показание по шкале (лупа покажет её крупно)\nЗатем заполните «Измерения»';
};
let VAR = { w: 'w4', d: 'd1' };   // вариант по умолчанию — первый
const dn = () => byId(VAR.d), wn = () => byId(VAR.w);
// допуски проверки: см. файл check-ranges.md
const rel = (x, ref, tolAbs) => Math.abs(x - ref) <= tolAbs + 1e-9;
const ruleOk = (a, b) => Math.abs(a - b) < 1e-6;
const railIcon = surf => `<svg viewBox="-4 -4 ${RAILW + 8} 28" style="width:120px;height:34px;overflow:visible">${byId('rail').draw(surf)}</svg>`;
const setPics = ws => ws.map(id => cardHTML(byId(id), .78)).join('');
const surfCard = v => ({ pics: `<div class="vp2"><div class="vr1">${setPics(v.ws)}</div>${railIcon(v.surf)}</div>`, sub: `Поверхность ${surfRu(v.surf)} · грузы ${idsTxt(v.ws)}` });

const LABS = [
  { id: 4, name: 'Измерение жёсткости пружины', vars: [{ w: 'w4', d: 'd1' }, { w: 'w6', d: 'd1' }, { w: 'w1', d: 'd2' }, { w: 'w5', d: 'd2' }],   // вес груза не выходит за предел динамометра
    card: v => ({ pics: cardHTML(byId(v.w), 1.25) + cardHTML(byId(v.d), .5), sub: `Груз №${v.w[1]} · Дин. №${v.d[1]} (до ${byId(v.d).fmax} Н)` }),
    task: () => ({ name: '«Измерение жёсткости пружины»',
      text: [`Используя штатив с держателем, пружину №1 со шкалой (или линейку), динамометр №${VAR.d[1]} и груз №${VAR.w[1]}, соберите установку для измерения жёсткости пружины`, 'Определите жёсткость пружины, подвесив к ней груз', 'Для измерения веса груза воспользуйтесь динамометром', `Погрешность удлинения пружины составляет ±2 мм, погрешность веса груза равна ±${cm(dn().C)} Н`],
      blank: ['Сделайте рисунок экспериментальной установки', 'Запишите формулу для расчёта жёсткости пружины', 'Укажите результаты измерения веса груза и удлинения пружины с учётом погрешностей', 'Запишите значение жёсткости пружины'] }),
    legend: legend([['P', 'вес груза — показание динамометра'], ['\\Delta l', 'удлинение пружины под действием груза'], ['k', 'жёсткость пружины'], [PMH.split('"')[1], PMH.split('— ')[1]]]),
    form: two('P,\\ \\text{Н}', 'p', 'dp') + two('\\Delta l,\\ \\text{см}', 'dl', 'ddl') + one('k,\\ \\text{Н/м}', 'k'),
    check(add) {
      const C = dn().C, Pt = wn().mass * G, k1 = byId('s1').k, dlt = Pt / k1 * 100;
      const P = num('p'), dP = num('dp'), dl = num('dl'), ddl = num('ddl'), k = num('k');
      add(ruleOk(dP, C), `Погрешность веса: динамометр №${VAR.d[1]}, ΔP = ${cm(C)} Н`);
      add(ruleOk(ddl, 0.2), 'Погрешность удлинения Δl = 0,2 см (2 мм)');
      if ([P, dl, k].every(isFinite)) {
        add(rel(P, Pt, 1.5 * C), `Вес груза №${VAR.w[1]} измерен верно (в пределах погрешности опыта)`);
        add(rel(dl, dlt, 0.3), 'Удлинение пружины №1 измерено верно (в пределах погрешности линейки)');
        add(Math.abs(P / (dl / 100) - k) <= 0.03 * k, 'k согласуется с вашими P и Δl (не забудьте перевести см в м)');
        add(rel(k, k1, k1 * (C / Pt + 0.2 / dlt)), 'Значение жёсткости совпадает с пружиной №1 в пределах погрешности опыта');
      } else add(false, 'Заполните P, Δl и k числами'); },
    hint() { const sp = chains.find(c => c.includes('s1')), dy = chains.find(c => c.includes(VAR.d));
      if (!sp) return 'Достаньте пружину №1 из кейса\nПовесьте её на крючок штатива';
      if (!free.ruler) return 'Достаньте линейку и поставьте её рядом с пружиной\nНулевое деление — у конца ненагруженной пружины';
      if (!sp.includes(VAR.w) && !(dy && dy.includes(VAR.w))) return `Подвесьте груз №${VAR.w[1]} к кольцу пружины\nПосмотрите по линейке, на сколько она растянулась`;
      if (sp.includes(VAR.w)) return `Запишите удлинение Δl\nЗатем снимите груз и подвесьте его к динамометру №${VAR.d[1]} на втором крючке\nТак вы измерите вес груза`;
      return 'Снимите показание динамометра (лупа покажет шкалу крупно)\nЗапишите P\nЗатем заполните «Измерения»: Δl переведите в метры'; } },

  { id: 5, name: 'Зависимость силы упругости от растяжения',
    vars: [{ s: 's1', ws: W123 }, { s: 's1', ws: W456 }, { s: 's2', ws: W456 }, { s: 's2', ws: ['w6', 'w5', 'w4'] }],
    card: v => ({ pics: cardHTML(byId(v.s), .3) + setPics(v.ws), sub: `Пружина №${v.s[1]} · грузы ${idsTxt(v.ws)}` }),
    task: () => ({ name: '«Исследование зависимости силы упругости, возникающей в пружине, от степени растяжения пружины»',
      text: [`Используя штатив с муфтой и лапкой, пружину №${VAR.s[1]}, динамометр №2, линейку и ${sameSet(VAR.ws, W123) ? 'набор из трёх грузов по 100 г каждый' : `грузы ${idsTxt(VAR.ws)}`}, соберите установку для исследования зависимости силы упругости, возникающей в пружине, от степени растяжения пружины`, 'Определите растяжение пружины, подвешивая к ней поочерёдно один, два и три груза', ...(VAR.ws[0] === 'w6' ? [`Грузы подвешивайте в порядке ${VAR.ws.map(id => '№' + id[1]).join(', ')}`] : []), 'Для определения веса груза(-ов) воспользуйтесь динамометром', 'Погрешность растяжения пружины с помощью линейки принять равной ±2 мм, погрешность силы с помощью динамометра принять равной ±0,1 Н'],
      blank: ['Сделайте рисунок экспериментальной установки', 'С учётом погрешности укажите результаты измерения веса груза(-ов) и удлинения пружины для трёх случаев в виде таблицы', 'Сформулируйте вывод о зависимости силы упругости, возникающей в пружине, от степени растяжения пружины'] }),
    legend: legend([['n', 'число подвешенных грузов'], ['\\Delta l', 'растяжение пружины'], ['P', 'вес грузов, равный силе упругости'], [PMH.split('"')[1], PMH.split('— ')[1]]]),
    form: `<table class="tb3"><thead><tr><th data-k="n"></th><th data-k="\\Delta l,\\ \\text{см}"></th><th data-k="P,\\ \\text{Н}"></th></tr></thead><tbody>` +
      [1, 2, 3].map(n => `<tr><td>${n}</td><td>${pm('l' + n, 'e' + n)}</td><td>${pm('p' + n, 'q' + n)}</td></tr>`).join('') + '</tbody></table>' +
      opts('c5', 'Вывод', [['up', 'Чем больше растяжение, тем больше сила упругости'], ['down', 'Чем больше растяжение, тем меньше сила упругости'], ['none', 'Сила упругости не зависит от растяжения']]),
    check(add) {
      const k1 = byId(VAR.s).k; let ok = true, m = 0;
      [1, 2, 3].forEach(n => { m += byId(VAR.ws[n - 1]).mass; const Pt = m * G, dlt = Pt / k1 * 100, dl = num('l' + n), e = num('e' + n), P = num('p' + n), q = num('q' + n);
        if (![dl, e, P, q].every(isFinite)) { ok = false; return; }
        add(rel(P, Pt, .15) && ruleOk(q, .1), `Строка ${n}: вес и его погрешность (ΔP = 0,1 Н)`);
        add(rel(dl, dlt, .3) && ruleOk(e, .2), `Строка ${n}: растяжение и его погрешность (Δl = 0,2 см)`); });
      if (!ok) add(false, 'Заполните все ячейки таблицы');
      add(val('c5') === 'up', 'Вывод о зависимости силы упругости от растяжения'); },
    hint() { const sp = chains.find(c => c.includes(VAR.s));
      if (!sp) return `Повесьте пружину №${VAR.s[1]} на крючок штатива`;
      if (!free.ruler) return 'Поставьте рядом с пружиной линейку';
      const n = sp.filter(id => VAR.ws.includes(id)).length;
      if (!n) return `Подвесьте к пружине один груз (№${VAR.ws[0][1]})\nИзмерьте растяжение`;
      if (n < 3) return `Сейчас подвешено грузов: ${n}\nЗапишите Δl и P для этого случая\nЗатем добавьте груз №${VAR.ws[n][1]}`;
      return 'Все три груза подвешены\nПроверьте, что таблица заполнена\nЗатем выберите вывод'; } },

  { id: 6, name: 'Коэффициент трения скольжения',
    vars: [{ surf: 'A', ws: W123 }, { surf: 'A', ws: W456 }, { surf: 'B', ws: W123 }, { surf: 'B', ws: W456 }],
    card: surfCard,
    task: () => ({ name: '«Измерение коэффициента трения скольжения»',
      text: [`Используя брусок с крючком, динамометры №1 и №2, грузы ${idsTxt(VAR.ws)}, направляющую рейку, соберите установку для измерения коэффициента трения скольжения между бруском с тремя грузами и поверхностью рейки`, `Используйте поверхность рейки, обозначенную ${surfRu(VAR.surf)}`, 'Погрешность силы при помощи динамометра №1 равна ±0,02 Н, а при помощи динамометра №2 равна ±0,1 Н'],
      blank: ['Сделайте рисунок экспериментальной установки', 'Запишите формулу для расчёта коэффициента трения скольжения', 'Укажите результаты измерения веса бруска с грузами и силы трения скольжения при движении бруска с грузами по поверхности рейки с учётом погрешностей', 'Запишите значение коэффициента трения скольжения'] }),
    legend: legend([['P', 'вес бруска с грузами'], ['F_{\\text{тр}}', 'сила трения — показание динамометра при равномерном движении'], ['\\mu', 'коэффициент трения скольжения'], [PMH.split('"')[1], PMH.split('— ')[1]]]),
    form: two('P,\\ \\text{Н}', 'p', 'dp') + two('F_{\\text{тр}},\\ \\text{Н}', 'ft', 'df') + one('\\mu', 'mu'),
    check(add) {
      add(!table.rail || table.rail === VAR.surf, `Использована поверхность рейки ${surfRu(VAR.surf)}`);
      const P = num('p'), dP = num('dp'), F = num('ft'), dF = num('df'), mu = num('mu'), Pt = Pset(VAR.ws), mu0 = MU[VAR.surf], Ft = mu0 * Pt, okF = VAR.surf === 'A' ? (ruleOk(dF, .02) || ruleOk(dF, .1)) : ruleOk(dF, .1);
      add(ruleOk(dP, .1), 'Погрешность веса: динамометр №2, ΔP = 0,1 Н');
      add(okF, VAR.surf === 'A' ? 'Погрешность силы трения соответствует использованному динамометру' : 'Погрешность силы трения: сила больше 1 Н, подходит только динамометр №2 (ΔF = 0,1 Н)');
      if ([P, F, mu].every(isFinite)) {
        add(rel(P, Pt, .15), 'Вес бруска с тремя грузами');
        add(rel(F, Ft, 1.5 * (ruleOk(dF, .02) ? .02 : .1)), `Сила трения при равномерном движении по поверхности ${surfRu(VAR.surf)}`);
        add(Math.abs(mu - F / P) <= .03 * mu, 'μ согласуется с вашими F_тр и P');
        add(rel(mu, mu0, mu0 * (dF / Ft + dP / Pt) + .005), `Значение μ для поверхности ${surfRu(VAR.surf)} в пределах погрешности опыта`);
      } else add(false, 'Заполните P, F_тр и μ числами'); },
    hint: () => tableHint(VAR.surf, 3, false) },

  { id: 7, name: 'Работа силы трения скольжения',
    vars: [{ surf: 'B', ws: W123, S: 17 }, { surf: 'B', ws: W456, S: 14 }, { surf: 'A', ws: W123, S: 12 }, { surf: 'A', ws: W456, S: 10 }],
    card: v => { const c = surfCard(v); c.sub += ` · ${v.S} см`; return c; },
    task: () => ({ name: '«Измерение работы силы трения скольжения»',
      text: [`Используя брусок с крючком, динамометр №2, грузы ${idsTxt(VAR.ws)}, направляющую рейку, соберите установку для измерения работы силы трения скольжения между бруском с тремя грузами и поверхностью рейки при перемещении бруска на расстояние ${VAR.S} см`, `Используйте поверхность рейки, обозначенную ${surfRu(VAR.surf)}`, 'Погрешность силы равна ±0,1 Н, погрешность расстояния равна ±0,2 см'],
      blank: ['Сделайте рисунок экспериментальной установки', 'Запишите формулу для расчёта работы силы трения скольжения', 'Укажите результаты измерения модуля перемещения бруска с грузами и силы трения скольжения при движении бруска с грузами по поверхности рейки с учётом погрешностей', 'Запишите значение работы силы трения скольжения'] }),
    legend: legend([['F_{\\text{тр}}', 'сила трения при равномерном движении'], ['S', 'перемещение бруска'], ['A', 'работа силы трения'], [PMH.split('"')[1], PMH.split('— ')[1]]]),
    form: two('F_{\\text{тр}},\\ \\text{Н}', 'ft', 'df') + two('S,\\ \\text{см}', 's', 'ds') + one('A,\\ \\text{Дж}', 'a'),
    check(add) {
      add(!table.rail || table.rail === VAR.surf, `Использована поверхность рейки ${surfRu(VAR.surf)}`);
      const F = num('ft'), dF = num('df'), S = num('s'), dS = num('ds'), A = num('a'), S0 = VAR.S, Ft = MU[VAR.surf] * Pset(VAR.ws), At = -Ft * S0 / 100;
      add(ruleOk(dF, .1), 'Погрешность силы: динамометр №2, ΔF = 0,1 Н');
      add(ruleOk(dS, .2), 'Погрешность расстояния ΔS = 0,2 см');
      if ([F, S, A].every(isFinite)) {
        add(rel(S, S0, .3), `Перемещение бруска ${S0} см (в пределах погрешности)`);
        add(rel(F, Ft, .15), `Сила трения при равномерном движении по поверхности ${surfRu(VAR.surf)}`);
        add(A < 0 && Math.abs(A + F * S / 100) <= .03 * Math.abs(A), 'Работа отрицательна и согласуется с F_тр и S (расстояние переведите в м)');
        add(rel(A, At, Math.abs(At) * (.1 / Ft + .2 / S0) + .005), 'Значение работы в пределах погрешности опыта');
      } else add(false, 'Заполните F_тр, S и A числами'); },
    hint: () => tableHint(VAR.surf, 3, true) },

  { id: 8, name: 'Трение и сила нормального давления',
    vars: [{ surf: 'B', ws: W123 }, { surf: 'B', ws: W456 }, { surf: 'A', ws: W123 }, { surf: 'A', ws: W456 }],
    card: surfCard,
    task: () => ({ name: '«Изучение зависимости силы трения скольжения от силы нормального давления»',
      text: [`Используя брусок с крючком, динамометр №2, набор из трёх грузов (${idsTxt(VAR.ws)}), направляющую рейку ${surfRu(VAR.surf)}, соберите установку для исследования зависимости силы трения скольжения между бруском и поверхностью горизонтальной рейки от силы нормального давления`, 'Определите силу трения скольжения, помещая на брусок поочерёдно один, два и три груза', 'Для определения веса бруска с грузом(-ами) воспользуйтесь динамометром', 'Погрешность сил принять равной ±0,1 Н'],
      blank: ['Сделайте рисунок или описание экспериментальной установки', 'Укажите результаты измерений веса бруска с грузом(-ами) и силы трения скольжения с учётом погрешности для трёх случаев в виде таблицы', 'Сформулируйте вывод о зависимости силы трения скольжения между бруском и поверхностью рейки от силы нормального давления'] }),
    legend: legend([['n', 'число грузов на бруске'], ['P', 'вес бруска с грузами — сила нормального давления'], ['F_{\\text{тр}}', 'сила трения скольжения'], [PMH.split('"')[1], PMH.split('— ')[1]]]),
    form: `<table class="tb3"><thead><tr><th data-k="n"></th><th data-k="P,\\ \\text{Н}"></th><th data-k="F_{\\text{тр}},\\ \\text{Н}"></th></tr></thead><tbody>` +
      [1, 2, 3].map(n => `<tr><td>${n}</td><td>${pm('P' + n, 'dP' + n)}</td><td>${pm('T' + n, 'dT' + n)}</td></tr>`).join('') + '</tbody></table>' +
      opts('c8', 'Вывод', [['up', 'С увеличением силы нормального давления сила трения увеличивается'], ['down', 'С увеличением силы нормального давления сила трения уменьшается'], ['none', 'Сила трения не зависит от силы нормального давления']]),
    check(add) {
      add(!table.rail || table.rail === VAR.surf, `Использована поверхность рейки ${surfRu(VAR.surf)}`);
      let ok = true, m = .05;
      [1, 2, 3].forEach(n => { m += byId(VAR.ws[n - 1]).mass; const Pt = m * G, P = num('P' + n), dP = num('dP' + n), T = num('T' + n), dT = num('dT' + n);
        if (![P, dP, T, dT].every(isFinite)) { ok = false; return; }
        add(rel(P, Pt, .15) && ruleOk(dP, .1), `Строка ${n}: вес бруска с грузами и его погрешность (0,1 Н)`);
        add(rel(T, MU[VAR.surf] * Pt, .15) && ruleOk(dT, .1), `Строка ${n}: сила трения и её погрешность (0,1 Н)`); });
      if (!ok) add(false, 'Заполните все ячейки таблицы');
      add(val('c8') === 'up', 'Вывод о зависимости силы трения от силы нормального давления'); },
    hint: () => tableHint(VAR.surf, 1, false) }];

const TEXMAP = { 'ΔP': '\\Delta P', 'ΔF': '\\Delta F', 'ΔS': '\\Delta S', 'Δl': '\\Delta l', 'F_тр': 'F_{\\text{тр}}', 'μ': '\\mu' };
const TEXRX = /ΔP|ΔF|ΔS|Δl|F_тр|μ|(?<![A-Za-zА-Яа-яЁё_])[kPSAF](?![A-Za-zА-Яа-яЁё_])/g;
const texify = t => t.replace(TEXRX, m => K(TEXMAP[m] || m));   // величины в проверке тем же шрифтом, что в «Измерениях»
let curLab = null;
const curL = () => LABS.find(l => l.id === curLab);
const hintText = () => curL().hint();
function resetForm() { checked = exported = false; document.querySelectorAll('#dr input').forEach(i => i.value = ''); document.querySelectorAll('#dr .opt.on').forEach(b => b.classList.remove('on')); $('res').innerHTML = ''; }
function updTask() { const T = curL().task();
  $('tt').innerHTML = ''; $('te').textContent = NBT(T.text.join('\n'));
  $('tb').innerHTML = NBH('<b>В бланке ответов №2:</b>' + T.blank.map((x, i) => `<div class="ln">${i + 1}. ${x}</div>`).join('')); }
function updPill() { const p = $('var'), L = curL(); p.hidden = !L.vars; if (L.vars) p.textContent = `Вариант №${varIdx() + 1} ▾`; }
const varIdx = () => (curL().vars || []).findIndex(v => JSON.stringify(v) === JSON.stringify(VAR));
function setHash() { try { history.replaceState(null, '', '#' + curLab + (curL().vars ? `-${varIdx() + 1}` : '')); } catch (e) {} }
function setLab(id, user, noModal, vi) {
  const L = LABS.find(l => l.id === id) || LABS[0]; if (curLab === L.id) return;
  const first = curLab === null; curLab = L.id; VAR = L.vars ? { ...L.vars[vi || 0] } : {};
  $('ttl').textContent = `Комплект №2 · Работа №${L.id} · ${L.name}`; document.title = `Лабораторная ОГЭ: ${L.name.toLowerCase()}`;
  $('dr').innerHTML = L.legend ? L.legend + L.form : L.form; renderK($('dr')); typo($('dr'));
  document.querySelectorAll('.lab').forEach(b => b.classList.toggle('on', +b.dataset.lab === L.id));
  $('res').innerHTML = ''; updTask(); updPill(); setHash(); lastLp = ''; syncLoupeH();
  if (!first && user) restart();
  if (L.vars && !noModal) openVariants(); }
function renderK(root) { root.querySelectorAll('[data-k]').forEach(el => el.innerHTML = K(el.dataset.k)); }

/* выбор варианта: один груз и один динамометр */
let vsel = 0;
function openVariants() { const L = curL(); if (!L.vars) return; vsel = Math.max(0, varIdx());
  $('vt').textContent = NBT(`Работа №${L.id}: выберите вариант`); $('vs').textContent = NBT(L.name); $('vh').innerHTML = '<div class="hcols">' + $('helpbody').innerHTML + '</div>';
  $('vc').innerHTML = '<div class="vgrid">' + L.vars.map((v, i) => { const c = L.card(v); return `<button type="button" class="vcard${i === vsel ? ' sel' : ''}" data-i="${i}"><div class="vpics">${c.pics}</div><b>Вариант №${i + 1}</b><span>${c.sub}</span></button>`; }).join('') + '</div><button type="button" class="pri vgo" id="vgo">Начать</button>';
  $('vc').querySelectorAll('.vcard').forEach(b => b.onclick = () => { vsel = +b.dataset.i; SND.pick(); $('vc').querySelectorAll('.vcard').forEach(x => x.classList.toggle('sel', x === b)); });
  $('vgo').onclick = () => { VAR = { ...L.vars[vsel] }; $('varm').hidden = true; SND.pick(); newVariant(); };
  typo($('varm')); $('varm').hidden = false; }
function newVariant() { resetForm(); updTask(); updPill(); setHash(); syncLoupeH(); }
// высота «Лупы» равна высоте «Измерений» без блока результатов: не растягивается после проверки
function syncLoupeH() { const m = $('cmeas'), b = $('chk'); if (!m.offsetHeight) return; $('cloupe').style.height = Math.round(b.getBoundingClientRect().bottom - m.getBoundingClientRect().top + 14) + 'px'; }
addEventListener('resize', syncLoupeH); new ResizeObserver(syncLoupeH).observe($('dr'));

/* кнопки: проверка, выбор в списках, меню работ, вариант */
$('chk').onclick = () => { checked = true; exported = false; const out = [], add = (ok, t) => out.push(`<div class="${ok ? 'ok' : 'er'}" data-t="${t.replace(/"/g, '&quot;')}">${ok ? '✔' : '✘'} ${texify(t)}</div>`);
  curL().check(add); $('res').innerHTML = NBH(out.join('')); (out.every(o => o.includes('class="ok"')) ? SND.ok : SND.bad)(); };
$('dr').addEventListener('click', e => { const b = e.target.closest('.opt'); if (!b) return; const box = b.parentNode, inp = box.previousElementSibling, v = b.dataset.v;
  inp.value = inp.value === v ? '' : v; box.querySelectorAll('.opt').forEach(x => x.classList.toggle('on', x.dataset.v === inp.value)); SND.put(); });
LABS.forEach(l => { const b = document.createElement('button'); b.className = 'lab'; b.dataset.lab = l.id; b.innerHTML = `<b>Работа №${l.id}</b><small>${l.name}</small>`;
  b.onclick = () => { if (l.id !== curLab) guard(() => { SND.pick(); setLab(l.id, true); }); }; $('labs').appendChild(b); });
$('var').onclick = openVariants;
typo($('nav')); typo($('help'));
{ const m = location.hash.match(/^#(\d+)(?:-(\d))?/), id = m ? +m[1] : 4, L = LABS.find(l => l.id === id) || LABS[0];
  const vi = m && m[2] && L.vars && L.vars[+m[2] - 1] ? +m[2] - 1 : 0;
  setLab(L.id, false, !!(m && m[2]), vi); }
