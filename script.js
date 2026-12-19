(() => {
  const S = window.SITE || {};
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]still/.test(location.search); // ?still - просмотр без движения
  if (still) root.classList.add('still');
  const N = String.fromCharCode(160);
  const money = n => n.toLocaleString('ru-RU').replace(/\s/g, N) + N + '₽';
  const clamp = x => Math.min(1, Math.max(0, x));
  const smooth = x => x * x * (3 - 2 * x);

  /* ---------- Контакты ---------- */
  const telHref = 'tel:' + (S.phone || '').replace(/[^\d+]/g, '');
  $$('[data-phone]').forEach(a => { a.textContent = S.phone; a.href = telHref; });
  $$('[data-phone-link]').forEach(a => { a.href = telHref; });
  // Пустой мессенджер в config.js - прячем его ссылки и вариант ответа
  for (const [key, sel, label] of [['max', '[data-max]', 'MAX'], ['telegram', '[data-tg]', 'Telegram']]) {
    $$(sel).forEach(a => { a.hidden = !S[key]; if (S[key]) { a.href = S[key]; a.target = '_blank'; a.rel = 'noopener'; } });
    $(`input[name=via][value="${label}"]`).closest('label').hidden = !S[key];
  }
  if (!S.max && !S.telegram) $$('[data-msg],[data-via]').forEach(e => { e.hidden = true; });
  if (S.route) $$('[data-route]').forEach(a => { a.href = S.route; });

  /* ---------- Время Сочи, приём, закат ---------- */
  const open = S.open ?? 8, close = S.close ?? 21;
  const sochi = () => { const d = new Date(Date.now() + 3 * 3600e3); return { h: d.getUTCHours(), m: d.getUTCMinutes(), d }; };
  const mins = () => { const t = sochi(); return t.h * 60 + t.m; };
  const hm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  const dateAt = add => { const d = new Date(sochi().d.getTime() + add * 864e5); return `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
  const lateFrom = close * 60 - 15; let autoDay = false; // за 15 минут до конца приёма на сегодня уже не записываем
  const dur = m => { const h = Math.floor(m / 60), r = m % 60; return [h && `${h}${N}ч`, r && `${r}${N}мин`].filter(Boolean).join(' ') || `1${N}мин`; };
  function sunTimes() { // упрощённая формула, точность 2-3 минуты
    const { d } = sochi(); const rad = Math.PI / 180;
    const n = Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5);
    const decl = -23.44 * Math.cos(rad * (360 / 365) * (n + 10));
    const b = rad * (360 / 364) * (n - 81);
    const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
    const lat = S.lat ?? 43.43, lon = S.lon ?? 39.92;
    const ha = Math.acos((Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(decl * rad)) / (Math.cos(lat * rad) * Math.cos(decl * rad))) / rad;
    const noon = 720 - 4 * lon - eot + 180;
    return { rise: noon - ha * 4, set: noon + ha * 4 };
  }
  function tick() {
    const now = mins(), st = $('[data-status]'), span = $('span', st);
    let t, off = false;
    if (now < open * 60) { t = `Приём откроется в ${open}:00`; off = true; }
    else if (now >= close * 60) { t = 'На сегодня приём закрыт, записываем на завтра'; off = true; }
    else { const left = close * 60 - now; t = left <= 60 ? `Приём на ночь закроется через ${dur(left)}` : `Принимаем до ${close}:00, на ночь осталось ${dur(left)}`; }
    span.textContent = t; st.classList.toggle('off', off);
    const sun = sunTimes();
    $('[data-now]').textContent = hm(now); $('[data-sunset]').textContent = hm(sun.set);
    const p = clamp((now - sun.rise) / (sun.set - sun.rise)), a = Math.PI * (1 - p);
    const c = $('[data-sun]'); c.setAttribute('cx', 110 + 100 * Math.cos(a)); c.setAttribute('cy', 62 - 52 * Math.sin(a));
    c.style.opacity = now < sun.rise || now > sun.set ? .35 : 1;
    // форма и симптомы вне часов приёма
    const day = now >= open * 60 && now < close * 60, late = now >= lateFrom;
    $('[data-form-title]').textContent = day && !late ? 'Запишитесь на сегодняшний вечер' : 'Запишитесь на ближайший вечер';
    const today = $('input[name=when][value="Сегодня вечером"]'), tomorrow = $('input[name=when][value="Завтра"]');
    today.disabled = late;
    today.nextElementSibling.textContent = now >= close * 60 ? 'Сегодня приём закрыт' : late ? 'Сегодня - только звонком' : 'Сегодня вечером';
    if (late && today.checked) { tomorrow.checked = true; autoDay = true; }
    else if (!late && autoDay) { today.checked = true; autoDay = false; }
    $$('.sym__p').forEach(p => {
      const b = $('.sym__u b', p), lvl = +p.dataset.level; b.dataset.t ||= b.textContent;
      b.textContent = day || lvl === 1 ? b.dataset.t : lvl === 3 ? 'Не ехать' : 'Ехать осторожно, приезжайте, когда откроемся';
      if (lvl < 3) return;
      $('.closed', p).hidden = day; $('[data-day]', p).hidden = !day;
      const c = $('[data-night]', p); c.textContent = day ? 'Записаться на диагностику' : c.dataset.night;
      c.classList.toggle('btn', !day); c.classList.toggle('btn-2', day);
    });
  }
  tick(); setInterval(tick, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  $$('input[name=when]').forEach(i => i.addEventListener('change', () => { autoDay = false; }));

  /* ---------- Шапка ---------- */
  const top = $('.top'), burger = $('.burger'), dock = $('[data-dock]');
  const menu = on => { top.classList.toggle('open', on); burger.setAttribute('aria-expanded', on); burger.textContent = on ? 'Закрыть' : 'Меню'; root.style.overflowY = on ? 'hidden' : ''; [$('main'), $('.foot'), dock].forEach(e => { e.inert = on; }); onScroll(); };
  burger.addEventListener('click', () => menu(!top.classList.contains('open')));
  $$('.nav a').forEach(a => a.addEventListener('click', () => menu(false)));
  $('.logo').addEventListener('click', () => menu(false));
  matchMedia('(min-width:1024px)').addEventListener('change', e => { if (e.matches) menu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && top.classList.contains('open')) { menu(false); burger.focus(); } });

  /* ---------- Главная сцена: въезд в букву П ---------- */
  const hero = $('.hero'), stage = $('.stage'), word = $('.word'), gate = $('.gate'), rest = $('.rest'), copy = $('.copy'), hud = $('.hud'),
    garage = $('.garage'), gImg = $('img', garage), sunset = $('.sunset'), far = $('.sunset__far'), near = $('.sunset__near');
  const T = Math.tan(12 * Math.PI / 180); let m = null, lastW = 0;
  function measure() {
    if (still) return;
    word.style.transform = 'none'; gate.style.transform = 'none';
    const r = gate.getBoundingClientRect(), b = stage.getBoundingClientRect(), w = word.getBoundingClientRect(), k = r.height / 100;
    m = { W: stage.clientWidth, H: stage.clientHeight, ow: 46 * k, oh: 79 * k, cx: r.left - b.left + 47 * k, cy: r.top - b.top + 60.5 * k };
    m.S = 1.15 * Math.max(m.W / m.ow, m.H / m.oh);
    word.style.transformOrigin = `${m.cx - (w.left - b.left)}px ${m.cy - (w.top - b.top)}px`;
    sunset.style.transformOrigin = `${m.cx}px ${m.cy}px`;
    lastW = innerWidth; drawHero();
  }
  function drawHero() {
    if (!m) return;
    const r = hero.getBoundingClientRect(); if (r.bottom < -50) return;
    const p = clamp(-r.top / Math.max(1, r.height - m.H)), e = smooth(clamp((p - .06) / .74)), s = Math.pow(m.S, e);
    const tx = (m.W / 2 - m.cx) * e, ty = (m.H / 2 - m.cy) * e, k = T * (1 - e);
    word.style.transform = `translate(${tx}px,${ty}px) scale(${s})`;
    gate.style.transform = `skewX(${-12 * (1 - e)}deg)`;
    rest.style.opacity = 1 - clamp(e / .4);
    const c = smooth(clamp((e - .22) / .35)); // стена темнеет, кромка светится неоном
    gate.style.fill = `color-mix(in srgb,#FFE3CC ${(100 - c * 100).toFixed(1)}%,#2A1646)`;
    gate.style.stroke = '#F76C9B'; gate.style.strokeWidth = .7; gate.style.strokeOpacity = c;
    gate.style.filter = word.style.textShadow = e > .02 ? 'none' : '';
    word.style.visibility = e > .985 ? 'hidden' : 'visible';
    const x = m.cx + tx, y = m.cy + ty, a = m.ow * s / 2, h = m.oh * s / 2, d = k * h, P = (X, Y) => `${X.toFixed(1)}px ${Y.toFixed(1)}px`;
    garage.style.clipPath = `polygon(${P(x - a + d, y - h)},${P(x + a + d, y - h)},${P(x + a - d, y + h)},${P(x - a - d, y + h)})`;
    gImg.style.transform = `scale(${1.28 - .28 * e})`;
    sunset.style.transform = `scale(${1 + .5 * e})`;
    garage.style.setProperty('--in', (.7 * (1 - clamp(e / .6))).toFixed(3));
    far.style.transform = `translateY(${-2 * p}%)`; near.style.transform = `translateY(${-4.5 * p}%)`;
    const o = 1 - clamp((p - .04) / .2);
    for (const el of [copy, hud]) { el.style.opacity = o; el.style.visibility = o ? 'visible' : 'hidden'; if (p > .02) el.style.animation = 'none'; }
  }
  /* параллакс фонов */
  const frames = $$('.frame .far');
  function parallax() {
    if (still) return;
    for (const f of frames) {
      const r = f.closest('.scene').getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) continue;
      const p = (innerHeight - r.top) / (innerHeight + r.height);
      f.style.transform = `translateY(${(p - .5) * -6}%) scale(1.1)`;
    }
  }
  /* ночь по часам: закреплённые кадры */
  const nightBg = $('.scene--night .scene__bg'), shots = $$('.shot'), steps = $$('.step'), clock = $('[data-clock]'), dot = $('[data-dot]');
  const pin = document.createElement('div'); pin.className = 'pin';
  if (!still) { shots.forEach(s => pin.append(s)); nightBg.append(pin); }
  else { shots.forEach((s, i) => { if (i !== 3) s.hidden = true; }); }
  const arc = $('.clock .arc'), L = arc.getTotalLength(); let cur = -1;
  function setStep(i) {
    if (i === cur) return; const prev = cur; cur = i;
    shots.forEach((s, j) => { s.classList.toggle('on', j === i); s.classList.toggle('was', j < i || j === prev && j < i); s.style.zIndex = j; });
    steps.forEach((s, j) => s.classList.toggle('cur', j === i));
    clock.textContent = $('time', steps[i]).textContent;
    const pt = arc.getPointAtLength(L * i / (steps.length - 1)); dot.style.transform = `translate(${pt.x - 10}px,${pt.y - 22}px)`;
    dot.style.fill = pt.y > 64 ? '#CDB6DD' : '';
  }
  setStep(0);
  function night() {
    if (still) return; let best = 0, bd = 1e9;
    steps.forEach((s, i) => { const r = s.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - innerHeight * .58); if (d < bd) { bd = d; best = i; } });
    setStep(best);
  }
  let raf = 0;
  const chosen = new Set();
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => {
    raf = 0; top.classList.toggle('on', scrollY > 40); drawHero(); parallax(); night();
    const past = scrollY > (still ? innerHeight * .6 : hero.offsetHeight - innerHeight * 1.1);
    const f = $('.formbox').getBoundingClientRect(), inForm = f.top < innerHeight * .75 && f.bottom > 120;
    const foot = $('.foot').getBoundingClientRect().top > innerHeight * .7;
    dock.classList.toggle('on', past && !inForm && foot && !top.classList.contains('open') && (innerWidth < 768 || chosen.size > 0));
  }); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { if (innerWidth !== lastW) measure(); onScroll(); });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { measure(); onScroll(); });

  /* ---------- Появление, счётчики ---------- */
  const count = el => {
    const to = +el.dataset.count, t0 = performance.now();
    const f = t => { const p = clamp((t - t0) / 900); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString('ru-RU').replace(/\s/g, N); if (p < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  };
  if (!still && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.filter(e => e.isIntersecting).forEach((e, i) => {
      e.target.style.setProperty('--dl', Math.min(i, 3) * 60 + 'ms'); e.target.classList.add('in'); $$('[data-count]', e.target).forEach(count); io.unobserve(e.target);
    }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    $$('.rv,.est').forEach(el => io.observe(el));
  } else $$('.rv,.est').forEach(el => el.classList.add('in'));

  /* ---------- Симптомы (вкладки) ---------- */
  const tabs = $$('.sym__b'), pans = $$('.sym__p');
  const pick = (i, focus) => { tabs.forEach((t, j) => { t.setAttribute('aria-selected', j === i); t.tabIndex = j === i ? 0 : -1; }); pans.forEach((p, j) => p.classList.toggle('on', j === i)); if (focus) tabs[i].focus(); };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { pick(i); if (innerWidth < 1024) $('.sym__out').scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }); });
    t.addEventListener('keydown', e => { if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); pick(e.key === 'Home' ? 0 : tabs.length - 1, true); return; } const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick((i + d + tabs.length) % tabs.length, true); } });
  });

  /* ---------- Корзина работ ---------- */
  const tasks = new Map($$('.task').map(t => [t.dataset.id, { el: t, name: $('b', t).textContent, price: +t.dataset.price, min: +t.dataset.min }]));
  const plural = n => `${n}${N}${n % 10 === 1 && n % 100 !== 11 ? 'работа' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'работы' : 'работ'}`;
  const CHECK = ['diag', 'podveska']; // диагностику вычитаем, если выбран ремонт
  const sum = () => {
    const fix = [...chosen].some(id => !CHECK.includes(id)); let p = 0, m = 0, cut = false;
    chosen.forEach(id => { m += tasks.get(id).min; if (fix && CHECK.includes(id)) cut = true; else p += tasks.get(id).price; });
    return { p, m, cut, long: chosen.has('sceplenie') || m > 420 };
  };
  const say = t => { $('[data-live]').textContent = t; };
  let symptom = null;
  function render(said) {
    const n = chosen.size, s = sum();
    tasks.forEach((t, id) => t.el.setAttribute('aria-pressed', chosen.has(id)));
    $$('[data-toggle]').forEach(b => { b.dataset.t ||= b.textContent; const on = chosen.has(b.dataset.add); b.textContent = on ? 'В записи' : b.dataset.t; b.classList.toggle('in', on); });
    const info = $('[data-dock-info]'); info.hidden = !n;
    if (n) {
      $('[data-dock-sum]').textContent = `${plural(n)}, от ${money(s.p)} без запчастей, около ${dur(s.m)}`;
      $('[data-dock-note]').textContent = s.long ? 'Срок дольше ночи, напишем в смете' : s.cut ? 'Диагностику вычли: чините у нас' : 'Запчасти посчитаем в смете';
      info.classList.toggle('warn', s.long);
      info.classList.remove('bump'); void info.offsetWidth; info.classList.add('bump');
    }
    const label = n ? 'Записать машину' : 'Записаться на диагностику';
    $('[data-dock-btn]').textContent = label; $('[data-submit]').textContent = label;
    const list = $('[data-cart]'); list.replaceChildren();
    if (!n) { const li = document.createElement('li'); li.innerHTML = '<span>Диагностика. <a href="#tseny">Работы можно отметить в ценах</a></span>'; list.append(li); }
    chosen.forEach(id => { const li = document.createElement('li'), sp = document.createElement('span'), b = document.createElement('button'); sp.textContent = tasks.get(id).name; b.type = 'button'; b.className = 'link'; b.textContent = 'Убрать'; b.setAttribute('aria-label', 'Убрать: ' + sp.textContent); b.onclick = () => { chosen.delete(id); render(); say(`Убрано: ${tasks.get(id).name}`); ($('[data-cart] button') || $('[data-submit]')).focus(); }; li.append(sp, b); list.append(li); });
    const cs = $('[data-cart-sum]'); cs.hidden = !n; cs.textContent = `от ${money(s.p)} за работу, запчасти - в смете${s.cut ? '. Диагностику вычли: чините у нас' : ''}`;
    const sy = $('[data-cart-sym]'); sy.hidden = !symptom; sy.textContent = symptom ? `Жалоба: ${symptom.name}` : '';
    onScroll();
    if (said) say(`Добавлено: ${tasks.get(said).name}. Всего ${plural(n)}, от ${money(s.p)} без запчастей`);
  }
  // диски уже включают колодки - вместе не считаем
  const put = id => { if (id === 'diski') chosen.delete('kolodki'); if (id === 'kolodki') chosen.delete('diski'); chosen.add(id); };
  const toggle = id => { const add = !chosen.has(id); add ? put(id) : chosen.delete(id); render(add && id); if (!add) say(`Убрано: ${tasks.get(id).name}`); };
  tasks.forEach((t, id) => t.el.addEventListener('click', () => toggle(id)));
  $$('[data-add]').forEach(b => b.addEventListener('click', () => { if ('toggle' in b.dataset) toggle(b.dataset.add); else { if (b.dataset.symptom) symptom = { name: b.dataset.symptom, level: +b.dataset.level }; put(b.dataset.add); render(b.dataset.add); } }));
  $('[data-clear]').addEventListener('click', () => { chosen.clear(); symptom = null; render(); say('Список очищен'); $('[data-dock-btn]').focus(); });
  $$('[data-filter]').forEach(c => c.addEventListener('click', () => {
    $$('[data-filter]').forEach(x => x.setAttribute('aria-pressed', x === c));
    $$('.tasks li').forEach((li, i) => { const ok = c.dataset.filter === 'all' || li.dataset.tags.split(' ').includes(c.dataset.filter); li.classList.toggle('off', !ok); if (ok && !still) li.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 25, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); });
  }));

  /* ---------- Точки гаража ---------- */
  const goPoint = i => { $$('.dot').forEach((d, j) => { d.classList.toggle('on', j === i); d.setAttribute('aria-pressed', j === i); }); $$('.bay__tabs .chip').forEach((c, j) => c.setAttribute('aria-pressed', j === i)); $$('.pt').forEach((p, j) => p.classList.toggle('on', j === i)); };
  $$('[data-point]').forEach(b => b.addEventListener('click', () => goPoint(+b.dataset.point)));

  /* ---------- Лента работ: едет сама, листается пальцем ---------- */
  const belt = $('.belt'), inner = $('.belt__in');
  if (!still) {
    let hold = false, t = 0, x = 0, vis = false;
    const half = () => (inner.children[4].offsetLeft - inner.children[0].offsetLeft);
    ['pointerenter', 'focusin', 'touchstart'].forEach(e => belt.addEventListener(e, ev => { if (ev.type === 'pointerenter' && ev.pointerType !== 'mouse') return; clearTimeout(t); hold = true; }, { passive: true }));
    ['pointerleave', 'focusout', 'touchend', 'touchcancel'].forEach(e => belt.addEventListener(e, ev => { if (ev.type === 'pointerleave' && ev.pointerType !== 'mouse') return; clearTimeout(t); t = setTimeout(() => { hold = false; x = belt.scrollLeft; }, e.startsWith('touch') ? 2500 : 200); }, { passive: true }));
    new IntersectionObserver(es => { vis = es[0].isIntersecting; x = belt.scrollLeft; }).observe(belt);
    let last = performance.now();
    const step = now => { const dt = Math.min(60, now - last); last = now; if (vis && !hold) { x += dt * .03; if (x >= half()) x -= half(); belt.scrollLeft = x; } requestAnimationFrame(step); };
    requestAnimationFrame(step);
  } else [...inner.children].slice(4).forEach(c => { c.hidden = true; });

  /* ---------- Образец сметы ---------- */
  const est = $('[data-est]'), msg = $('.est__msg');
  $('[data-yes]').onclick = () => { est.classList.add('ok'); msg.textContent = 'Так вы согласуете смету. Если работы изменятся, спросим ещё раз.'; };
  $('[data-ask]').onclick = () => { est.classList.remove('ok'); msg.textContent = 'Мастер позвонит и объяснит каждую строку. Ремонт подождёт.'; };

  /* ---------- Карта ---------- */
  $$('[data-go]').forEach(b => b.addEventListener('click', () => { $$('[data-go]').forEach(x => x.setAttribute('aria-pressed', x === b)); $$('.rt').forEach(r => r.classList.toggle('on', r.dataset.rt === b.dataset.go)); }));

  /* ---------- Форма ---------- */
  const form = $('#form'), phone = $('#phone'), agree = $('#agree'), done = $('[data-done]'), err = $('[data-err]');
  const digits = v => v.replace(/\D/g, '');
  function phoneError(v) {
    let d = digits(v);
    if (/^\s*\+(?!7)/.test(v)) return d.length >= 10 && d.length <= 15 ? '' : 'Проверьте номер: в нём должно быть от 10 до 15 цифр';
    if (!d) return 'Напишите телефон, чтобы мы могли перезвонить';
    if (d[0] === '9' && d.length <= 10) d = '7' + d;
    if (d[0] !== '7' && d[0] !== '8') return 'Номер должен начинаться с +7 или 8';
    if (d.length < 11) return 11 - d.length === 1 ? 'В номере не хватает одной цифры' : `В номере не хватает цифр: ${11 - d.length}`;
    if (d.length > 11) return `В номере лишние цифры: ${d.length - 11}`;
    return '';
  }
  const show = (inp, t) => { $('#' + inp.getAttribute('aria-describedby')).textContent = t; inp.setAttribute('aria-invalid', !!t); return !t; };
  phone.addEventListener('input', () => { if (phone.getAttribute('aria-invalid') === 'true') show(phone, phoneError(phone.value)); });
  phone.addEventListener('blur', () => { if (phone.value) show(phone, phoneError(phone.value)); });
  agree.addEventListener('change', () => { if (agree.checked) show(agree, ''); });
  function fail(text, body) {
    err.textContent = text + ' ';
    if (!body) return;
    const c = document.createElement('a'); c.href = telHref; c.className = 'link'; c.textContent = 'Позвонить'; err.append(c, ' ');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'link'; b.textContent = 'Скопировать заявку';
    b.onclick = async () => { try { await navigator.clipboard.writeText(body); b.textContent = 'Скопировано'; } catch { b.textContent = body; } };
    err.append(b);
  }
  let busy = false, edited = false; const reqId = window.crypto?.randomUUID?.() || String(Date.now());
  form.addEventListener('submit', async e => {
    e.preventDefault(); err.textContent = ''; tick();
    const a = show(phone, phoneError(phone.value)), b = show(agree, agree.checked ? '' : 'Отметьте согласие: без него мы не можем принять ваш номер');
    if (!a || !b) { err.textContent = 'Проверьте отмеченные поля'; (a ? agree : phone).focus(); return; }
    if (busy) return; busy = true;
    const s = sum(), fd = new FormData(form), btn = $('[data-submit]'), label = btn.textContent;
    const when = fd.get('when'), date = when === 'Завтра' ? dateAt(1) : when === 'Сегодня вечером' ? dateAt(0) : '';
    const data = { id: reqId, edited, sentAt: new Date().toISOString(), consent: true, phone: phone.value, name: fd.get('name'), car: fd.get('car'), when, date, via: fd.get('via') || 'Звонок', symptom: symptom?.name || '', works: [...chosen].map(id => tasks.get(id).name), sum: s.p, page: location.href };
    if (S.webhook) {
      btn.disabled = true; btn.textContent = 'Отправляем';
      const text = `Телефон: ${data.phone}. Имя: ${data.name || '-'}. Машина: ${data.car || '-'}. Когда: ${when} ${date}. Ответить: ${data.via}. Жалоба: ${data.symptom || '-'}. Работы: ${data.works.join('; ') || 'диагностика'}`;
      const ac = new AbortController(), lim = setTimeout(() => ac.abort(), 12000);
      try { const r = await fetch(S.webhook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: ac.signal }); if (!r.ok) throw 0; }
      catch { fail(navigator.onLine ? `Заявка не ушла. Позвоните ${S.phone} или скопируйте текст и отправьте нам.` : 'Нет связи. Текст в форме сохранён, попробуйте ещё раз.', text); btn.disabled = false; btn.textContent = label; busy = false; return; }
      finally { clearTimeout(lim); }
      btn.disabled = false; btn.textContent = label;
      $('[data-done-demo]').textContent = `Мы получили заявку на запись. Время подтвердим ${data.via === 'Звонок' ? 'по телефону' : 'в ' + data.via}.`;
    }
    const now = mins(), verb = data.via === 'Звонок' ? 'мастер перезвонит' : `мастер напишет в ${data.via}`, hot = symptom?.level === 3;
    const call = now >= open * 60 && now < lateFrom ? `До ${hm(now + 15)} ${verb}` : `${now >= lateFrom ? 'Завтра' : 'Сегодня'} с ${open}:00 до ${open + 1}:00 ${verb}`;
    const put2 = (sel, bold, rest) => { const el = $(sel), bb = document.createElement('b'); bb.textContent = bold; el.replaceChildren(bb, rest); };
    put2('[data-d1]', call, ' и предложит время.');
    if (hot) put2('[data-d2]', 'Не выезжайте сами.', ' Мастер скажет, нужен ли эвакуатор.');
    else put2('[data-d2]', when === 'Сегодня вечером' ? `Приезжайте до ${close}:00.` : when === 'Завтра' ? `Приезжайте завтра, ${date}, до ${close}:00.` : `Приезжайте в назначенный день до ${close}:00.`, ' Возьмите ключи, СТС и секретку для колёс, если она есть.');
    if (hot) put2('[data-d4]', 'Срок напишем в смете.', ' Он зависит от того, что найдёт мастер.');
    else if (s.long) put2('[data-d4]', 'Срок напишем в смете.', ' За одну ночь эти работы не сделать.');
    else put2('[data-d4]', `Забирайте с ${open}:00`, ', если все работы с отметкой «за ночь» и запчасти на складе. Иначе срок будет в смете.');
    $('[data-done-works]').textContent = data.works.length ? `Вы выбрали: ${data.works.join('; ')}. От ${money(s.p)} за работу.` : 'Вы записались на диагностику.';
    const roll = $('.roll'), swap = () => { form.hidden = true; done.hidden = false; done.focus({ preventScroll: true }); $('.formbox').scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }); $('[data-dock-btn]').textContent = 'Заявка принята'; };
    if (still) swap(); else { roll.classList.add('go'); $('#zapis').classList.add('sent'); setTimeout(swap, 500); setTimeout(() => { roll.classList.remove('go'); $('#zapis').classList.remove('sent'); }, 1900); }
  });
  $('[data-edit]').onclick = () => { busy = false; edited = true; done.hidden = true; form.hidden = false; render(); phone.focus(); };
  $('[data-submit]').disabled = false;
  render();
  window.__ok = 1;
})();
