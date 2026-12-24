/* ═══════════════════════════════════════════════════════════
   INVST://STOCK — 코어
   화면 등록·주소(#) 이동 · 저장소 · 숫자/이름 표기 · 테마 · 창(dialog) · 부팅
   새 화면 추가 = js/pages/ 에 파일 하나 만들고 App.registerPage() 호출

   데이터 요청은 data.js, 차트·신호 그림은 widgets.js, 종목 창은 detail.js 에 있다.
═══════════════════════════════════════════════════════════ */
window.App = (function () {
  const C = window.AppConfig;
  const N = window.AppNames;
  const pages = [];          // {id, label, icon, order, html, init, show}
  const loaded = {};
  const $ = id => document.getElementById(id);

  /* ── 문자열 ──────────────────────────────────────── */
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ── 숫자 표기 ───────────────────────────────────── */
  const group = (v, d) => v.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  /* 큰 금액을 조·억으로. 달러도 T/B 대신 "3.4조 달러"처럼 읽을 수 있게 쓴다 */
  function big(v) {
    const a = Math.abs(v);
    if (a >= 1e14) return group(v / 1e12, 0) + '조';
    if (a >= 1e12) return group(v / 1e12, 1) + '조';
    if (a >= 1e10) return group(v / 1e8, 0) + '억';
    if (a >= 1e8) return group(v / 1e8, 1) + '억';
    if (a >= 1e4) return group(v / 1e4, 0) + '만';
    return group(v, 0);
  }
  const isWon = cur => cur === 'KRW';
  const fmt = {
    big,
    price(v, cur) {
      if (v == null) return '–';
      if (isWon(cur)) return group(v, 0) + '원';
      const d = Math.abs(v) < 1 ? 4 : 2;
      return '$' + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    },
    /* 지수·환율·금리처럼 종류별로 단위가 다른 값 */
    kind(v, kind) {
      if (v == null) return '–';
      if (kind === 'rate') return group(v, 2) + '%';
      if (kind === 'fx') return group(v, 2) + '원';
      if (kind === 'usd') return '$' + v.toLocaleString('en-US', { maximumFractionDigits: v >= 10000 ? 0 : 2, minimumFractionDigits: v >= 10000 ? 0 : 2 });
      return group(v, 2);
    },
    money(v, cur) { return v ? big(v) + (isWon(cur) ? '원' : ' 달러') : '–'; },
    won(v) { return v == null ? '–' : group(v, 0) + '원'; },
    count(v) { return v ? big(v) + '주' : '–'; },
    /* 등락률. 반올림해서 0.00%가 되면 부호를 떼고 보합으로 */
    pct(v, d = 2) {
      if (v == null) return '–';
      if (Math.abs(v) < 0.5 / 10 ** d) return (0).toFixed(d) + '%';
      return (v > 0 ? '+' : '−') + group(Math.abs(v), d) + '%';
    },
    signed(v, f) { return v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v)); },
  };
  /* 등락 방향 클래스 — 색은 오르내림에만 쓴다 (빨강 = 상승, 파랑 = 하락) */
  const dir = v => (v == null || Math.abs(v) < 0.005 ? 'flat' : v > 0 ? 'up' : 'dn');

  /* ── 종목 이름 ───────────────────────────────────── */
  function krName(raw) {
    let s = raw.trim();
    /* ETF: "Samsung KODEX 200 ETF" → "KODEX 200" */
    const etf = s.match(/\b(KODEX|TIGER|KBSTAR|RISE|ACE|SOL|HANARO|ARIRANG|PLUS|KOSEF|KIWOOM|TIMEFOLIO|WON)\b(.*)/i);
    if (etf && /ETF|ETN|Index|Fund/i.test(s)) {
      return (etf[1].toUpperCase() + etf[2]).replace(/\s*\(.*?\)\s*/g, ' ').replace(/\b(ETF|Fund|Securities|Trust)\b.*$/i, '').trim();
    }
    let tail = '';
    const pref = s.match(/(\d*)우선주(\(?[A-Z]?\)?)$/);
    if (pref) { tail = (pref[1] && pref[1] !== '1' ? pref[1] : '') + '우' + pref[2].replace(/[()]/g, ''); s = s.slice(0, pref.index); }
    s = s.replace(/보통주$/, '').replace(/\(주\)|주식회사/g, '')
      .replace(/(기업구조조정|위탁관리|자기관리)부동산투자회사$/, '').trim();
    if (N.krExact[s]) return N.krExact[s] + tail;
    if (!N.krPrefixSkip.some(p => s.startsWith(p))) {
      const hit = N.krPrefix.find(([p]) => s.startsWith(p));
      if (hit) s = hit[1] + s.slice(hit[0].length).trim();
    }
    return s + tail;
  }
  function usName(ticker, raw) {
    if (N.us[ticker]) return N.us[ticker];
    return raw
      .replace(/,?\s+(Sponsored|Unsponsored)?\s*ADR.*$/i, '')
      .replace(/\s+Class [A-Z]$/i, '')
      .replace(/,?\s+(Common Stock|Ordinary Shares?)$/i, '')
      .replace(/,?\s+(Inc|Incorporated|Corp|Corporation|Company|Co|Ltd|Limited|PLC|N\.?V|S\.?A|SE|LP|L\.P)\.?$/i, '')
      .trim() || raw;
  }
  const fixedNames = {};
  C.CHART_GROUPS.concat(C.WORLD).forEach(([, list]) => list.forEach(([s, n, k]) => { fixedNames[s] = { name: n, kind: k }; }));
  C.STRIP.forEach(x => { fixedNames[x.sym] = fixedNames[x.sym] || { name: x.label, kind: x.kind }; });
  /* 국내 이름표(names-kr.js) — 시세를 못 받아도 숫자 코드 대신 이름이 나오게 한다 */
  const KR = new Map();
  ((window.AppNamesKR || {}).list || '').split('\n').forEach(l => { if (l) KR.set(l.slice(1, 7), { m: l[0], n: l.slice(7) }); });
  const base = tk => (tk[5] === '0' ? null : KR.get(tk.slice(0, 5) + '0'));       // 우선주 → 보통주
  /* 심볼 + 서버가 준 이름 → 화면에 쓸 이름 */
  function name(sym, raw) {
    if (fixedNames[sym]) return fixedNames[sym].name;
    const [ex, tk] = [sym.split(':')[0], sym.split(':').slice(1).join(':')];
    if (ex === 'KRX') {
      const k = KR.get(tk), b = base(tk);
      if (k) return N.krExact[k.n] || k.n;
      if (raw) return krName(raw);
      if (b) return (N.krExact[b.n] || b.n) + ({ 5: '우', 7: '2우B', 9: '3우B' }[tk[5]] || ' 우선주');
      return store.get(C.STORAGE.names, {})[tk] || tk;
    }
    return usName(tk, raw || tk);
  }
  const ticker = sym => sym.split(':').slice(1).join(':');
  /* 이름 아래 작은 글씨: 국내는 시장 이름, 미국은 티커 */
  function sub(sym) {
    if (!sym.startsWith('KRX:') || fixedNames[sym]) return ticker(sym);
    const k = KR.get(ticker(sym)) || base(ticker(sym));
    return k ? { P: '코스피', Q: '코스닥', E: 'ETF', N: 'ETN' }[k.m] : '국내';
  }
  const isKR = sym => sym.startsWith('KRX:');
  const kindOf = sym => (fixedNames[sym] || {}).kind || null;   // 지수·환율이면 종류, 종목이면 null
  const curOf = (sym, cur) => cur || (isKR(sym) ? 'KRW' : 'USD');
  /* 종목은 통화로, 지수·환율은 종류별 단위로 */
  const priceText = (sym, v, cur) => (kindOf(sym) ? fmt.kind(v, kindOf(sym)) : fmt.price(v, curOf(sym, cur)));

  function logo(id, label) {
    const ch = esc((label || '?').trim()[0] || '?');
    if (!id || !/^[\w\-./]+$/.test(id)) return `<span class="logo-c" aria-hidden="true">${ch}</span>`;
    return `<span class="logo-c" aria-hidden="true">${ch}<img src="https://s3-symbol-logo.tradingview.com/${esc(id)}.svg" alt="" onload="this.className='on'" onerror="this.remove()"></span>`;
  }

  /* ── 저장소 ──────────────────────────────────────── */
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); }
      catch (e) { return fallback; }
    },
    set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; } },
    getRaw(key) { try { return localStorage.getItem(key) || ''; } catch (e) { return ''; } },
    setRaw(key, val) { try { localStorage.setItem(key, val); } catch (e) { /* 저장 불가 환경 */ } },
  };

  /* ── 간단한 이벤트: 'quotes' · 'universe' · 'watch' · 'theme' ── */
  const subs = {};
  function on(ev, fn) { (subs[ev] = subs[ev] || []).push(fn); }
  function emit(ev, arg) { (subs[ev] || []).forEach(fn => { try { fn(arg); } catch (e) { console.error(e); } }); }

  /* ── 내 종목 ─────────────────────────────────────── */
  const SYM_RE = /^[A-Z0-9_]{1,16}:[A-Z0-9._!&\-]{1,24}$/;
  const watch = {
    list() {
      const v = store.get(C.STORAGE.watchlist, null);
      return Array.isArray(v) ? v.filter(s => typeof s === 'string' && SYM_RE.test(s)) : C.DEFAULT_WATCHLIST.slice();
    },
    has(sym) { return watch.list().includes(sym); },
    save(list) { store.set(C.STORAGE.watchlist, list); emit('watch'); },
    toggle(sym) {
      const l = watch.list(), had = l.includes(sym);
      watch.save(had ? l.filter(s => s !== sym) : l.concat(sym));
      return !had;
    },
    move(sym, step) {
      const l = watch.list(), i = l.indexOf(sym), j = i + step;
      if (i < 0 || j < 0 || j >= l.length) return;
      [l[i], l[j]] = [l[j], l[i]];
      watch.save(l);
    },
    /* 보유 수량·평균 매수가 (이 브라우저에만 저장) */
    holdings() {
      const v = store.get(C.STORAGE.holdings, {}), out = {};
      Object.entries(v && typeof v === 'object' ? v : {}).forEach(([s, h]) => {
        if (SYM_RE.test(s) && h && h.qty > 0 && h.avg > 0) out[s] = { qty: +h.qty, avg: +h.avg };
      });
      return out;
    },
    hold(sym, h) {
      const all = watch.holdings();
      if (h && h.qty > 0 && h.avg > 0) all[sym] = { qty: h.qty, avg: h.avg }; else delete all[sym];
      store.set(C.STORAGE.holdings, all);
      emit('watch');
    },
    valid: s => SYM_RE.test(s),
  };

  /* 별표 버튼 — 어디에 있든 누르면 내 종목에 넣고 뺀다 */
  function starBtn(sym, label) {
    const onNow = watch.has(sym);
    return `<button class="star${onNow ? ' on' : ''}" data-star="${esc(sym)}" data-name="${esc(label)}" aria-pressed="${onNow}"
      aria-label="${esc(label)} 내 종목에 ${onNow ? '있음' : '추가'}" title="내 종목">${icon('star')}</button>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-star]');
    if (!b) return;
    e.stopPropagation(); e.preventDefault();
    const now = watch.toggle(b.dataset.star);
    toast(now ? `${b.dataset.name} – 내 종목에 넣었습니다` : `${b.dataset.name} – 내 종목에서 뺐습니다`,
      now ? null : { label: '되돌리기', fn: () => watch.toggle(b.dataset.star) });
  }, true);
  on('watch', () => document.querySelectorAll('[data-star]').forEach(b => {
    const v = watch.has(b.dataset.star);
    b.classList.toggle('on', v); b.setAttribute('aria-pressed', v);
  }));

  /* ── 아이콘 (선 아이콘, currentColor) ───────────── */
  const ICONS = {
    home: '<path d="M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8"/>',
    star: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.600 9.700l5.800-.8z"/>',
    rank: '<path d="M4 20V11h4.500v9M9.750 20V4h4.500v16M15.500 20v-6H20v6"/>',
    map: '<path d="M4 4h9v9H4zM16 4h4v5h-4zM16 12h4v8h-4zM4 16h9v4H4z"/>',
    chart: '<path d="M3.500 17.500 9 11l4 3.500 7.500-9M15.500 5.500h5v5"/>',
    doc: '<path d="M6 3.500h8.500L18.500 8v12.500H6zM9 11.500h6.500M9 15.500h6.500"/>',
    search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
    close: '<path d="M5.500 5.500l13 13M18.500 5.500l-13 13"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700"/>',
    moon: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',
    refresh: '<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3.500v4h-4"/>',
    up: '<path d="m6 14.500 6-6 6 6"/>', down: '<path d="m6 9.500 6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    out: '<path d="M9 5H5v14h14v-4M13 4.500h6.500V11M19 5l-8.500 8.500"/>',
  };
  function icon(n) { return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`; }

  /* 주기적으로 다시 그려도 키보드 초점과 가로 스크롤 위치를 잃지 않게 */
  function paint(host, html) {
    const a = document.activeElement, inside = a && a !== host && host.contains(a);
    const all = () => [...host.querySelectorAll('button,a')];
    const i = inside ? all().indexOf(a) : -1, x = host.scrollLeft, y = host.scrollTop;
    host.innerHTML = html;
    host.scrollLeft = x; host.scrollTop = y;
    if (i >= 0 && all()[i]) all()[i].focus({ preventScroll: true });
  }

  /* ── 안내 메시지 ─────────────────────────────────── */
  let toastT = null;
  function toast(msg, action) {
    let t = $('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); }
    /* 창(dialog)이 떠 있으면 그 안에 넣어야 가려지지 않는다 */
    (stack.length ? stack[stack.length - 1].el : document.body).appendChild(t);
    t.textContent = msg;
    if (action) {
      const b = document.createElement('button');
      b.textContent = action.label;
      b.onclick = () => { action.fn(); t.classList.remove('on'); };
      t.appendChild(b);
    }
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('on'), action ? 5000 : 2600);
  }

  /* ── 창 (native dialog) ──────────────────────────────
     폰의 뒤로가기로 닫히도록 열 때마다 방문 기록을 하나 쌓는다.
     file:// 에서는 주소를 바꾸는 pushState 가 막히므로 주소 없이 다시 시도한다. */
  const stack = [];          // {el, onClose, pushed}
  function pushEntry(url) {
    const st = { depth: stack.length + 1 };
    try { history.pushState(st, '', url || location.href); return true; }
    catch (e) { try { history.pushState(st, ''); return true; } catch (e2) { return false; } }
  }
  function openDialog({ cls, label, html, url, onClose, noPush }) {
    const el = document.createElement('dialog');
    el.className = 'dlg ' + (cls || '');
    el.setAttribute('aria-label', label || '');
    el.innerHTML = html;
    document.body.appendChild(el);
    const pushed = noPush ? false : pushEntry(url);
    const item = { el, onClose, pushed };
    stack.push(item);
    el.addEventListener('cancel', e => { e.preventDefault(); closeDialog(); });
    el.addEventListener('mousedown', e => {          // 창 바깥(어두운 곳)을 누르면 닫는다. 창 안쪽 여백은 제외
      const r = el.getBoundingClientRect();
      if (e.target === el && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) closeDialog();
    });
    el.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeDialog(); });
    el.showModal();
    document.documentElement.classList.add('locked');
    return el;
  }
  function dropTop() {
    const it = stack.pop();
    if (!it) return;
    const t = $('toast'); if (t && it.el.contains(t)) document.body.appendChild(t);
    it.el.close(); it.el.remove();
    if (it.onClose) it.onClose();
    if (!stack.length) document.documentElement.classList.remove('locked');
  }
  function closeDialog() {
    const it = stack[stack.length - 1];
    if (!it) return;
    if (it.pushed) { history.back(); return; }     // popstate 가 실제로 닫는다
    dropTop();
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* file:// */ }
  }
  window.addEventListener('popstate', e => {
    const depth = (e.state && e.state.depth) || 0;
    while (stack.length > depth) dropTop();
  });

  /* ── 화면 등록과 이동 ────────────────────────────── */
  function registerPage(page) { pages.push(page); }
  /* 예전 주소(#dash·#us·#kr·#hot·#sig)도 계속 열린다 */
  const ALIAS = { dash: 'home', us: 'sector/us', kr: 'sector/kr', hot: 'rank', sig: 'mine' };
  let current = null;
  function parseHash() {
    let h = location.hash.slice(1);
    try { h = decodeURIComponent(h); } catch (e) { /* 깨진 주소는 그대로 */ }
    h = ALIAS[h] || h;
    const [id, ...rest] = h.split('/');
    return pages.some(p => p.id === id) ? { id, arg: rest.join('/') } : { id: pages[0].id, arg: '' };
  }
  /* show('sector/us') — 주소를 바꾸면 route() 가 실제로 그린다 */
  function show(path) {
    path = ALIAS[path] || path;
    if (location.hash.slice(1) === path) route(); else location.hash = path;
  }
  function route() {
    const { id, arg } = parseHash();
    const pg = pages.find(p => p.id === id);
    const changed = current !== id;
    current = id;
    document.body.dataset.page = id;
    document.querySelectorAll('.page').forEach(p => { p.hidden = p.id !== 'page-' + id; });
    document.querySelectorAll('[data-nav]').forEach(t => {
      const a = t.dataset.nav === id;
      t.classList.toggle('active', a);
      if (a) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    document.title = (id === pages[0].id ? '' : pg.label + ' – ') + 'INVST://STOCK';
    if (changed) window.scrollTo(0, 0);
    if (!loaded[id]) { loaded[id] = true; if (pg.init) pg.init(arg); }
    if (pg.show) pg.show(arg);
  }

  /* ── 시장 상태 ───────────────────────────────────────
     시각 + 휴장일 표 + 실제 시세 날짜로 판단한다. 표에 없는 임시 휴장도
     "장중이어야 하는데 오늘 시세가 없다"로 잡아낸다. */
  function zoned(tz, date) {
    const p = {};
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short',
    }).formatToParts(date || new Date()).forEach(x => { p[x.type] = x.value; });
    return { ymd: `${p.year}-${p.month}-${p.day}`, mins: +p.hour * 60 + +p.minute, hm: `${p.hour}:${p.minute}`, wd: p.weekday };
  }
  function marketStatus(key, barTime, now) {
    const m = C.MARKETS[key], z = zoned(m.tz, now);
    const hol = C.CALENDAR.holidays[key][z.ymd];
    const sp = C.CALENDAR.hours[key][z.ymd] || {};
    const open = sp.open || m.open, close = sp.close || m.close;
    const out = (state, label) => ({ state, label, hm: z.hm, ymd: z.ymd });
    if (z.wd === 'Sat' || z.wd === 'Sun') return out('closed', '주말 휴장');
    if (hol) return out('closed', /휴장$/.test(hol) ? hol : hol + ' 휴장');
    if (z.mins >= open && z.mins < close) {
      if (barTime && z.mins > open + 40 && zoned(m.tz, new Date(barTime * 1000)).ymd !== z.ymd) return out('closed', '휴장');
      return out('open', '장중');
    }
    if (m.pre && z.mins >= m.pre && z.mins < open) return out('ext', '개장 전 거래');
    if (m.after && !sp.close && z.mins >= close && z.mins < m.after) return out('ext', '마감 후 거래');
    return out('closed', z.mins < open ? '개장 전' : '장 마감');
  }
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  function dayText(ymd) {
    const [y, mo, d] = ymd.split('-').map(Number);
    return `${mo}월 ${d}일(${WD[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()]})`;
  }

  /* ── 테마 ────────────────────────────────────────── */
  const theme = () => document.documentElement.dataset.theme || 'dark';
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = t === 'light' ? '#e9ebee' : '#1c1e22';
    const b = $('theme-btn');
    if (b) {
      b.innerHTML = icon(t === 'light' ? 'moon' : 'sun');
      b.setAttribute('aria-label', t === 'light' ? '어두운 화면으로' : '밝은 화면으로');
      b.title = b.getAttribute('aria-label');
    }
  }

  /* ── 부팅 ────────────────────────────────────────── */
  /* 새 버전이 배포됐으면 스스로 새로고침한다. 홈 화면에 추가한 앱은 며칠씩 닫히지 않아 옛 화면이 남기 때문.
     창이 열려 있으면(입력 중일 수 있음) 다음 기회로 미루고, 같은 버전으로는 한 번만 한다 */
  let buildAt = 0;
  async function checkBuild() {
    const mine = document.querySelector('meta[name=build]');
    if (!mine || !mine.content || !/^http/.test(location.protocol) || document.hidden || stack.length || Date.now() - buildAt < 60000) return;
    buildAt = Date.now();
    try {
      const m = (await (await fetch(location.pathname, { cache: 'no-store' })).text()).match(/<meta name="build" content="(\w+)"/);
      if (!m || m[1] === mine.content || stack.length || sessionStorage.getItem('invst_build') === m[1]) return;
      sessionStorage.setItem('invst_build', m[1]);
      location.reload();
    } catch (e) { /* 확인 못 하면 그냥 쓴다 */ }
  }

  function boot() {
    setTheme(store.get(C.STORAGE.theme, 'dark') === 'light' ? 'light' : 'dark');
    pages.sort((a, b) => a.order - b.order);
    const main = $('main');
    pages.forEach(pg => {
      ['nav', 'tabbar'].forEach(host => {
        const a = document.createElement('a');
        a.href = '#' + pg.id; a.dataset.nav = pg.id;
        a.innerHTML = (host === 'tabbar' ? icon(pg.icon) : '') + `<span>${pg.label}</span>`;
        $(host).appendChild(a);
      });
      const sec = document.createElement('section');
      sec.className = 'page'; sec.id = 'page-' + pg.id; sec.hidden = true;
      sec.setAttribute('aria-label', pg.label);
      sec.innerHTML = pg.html;
      main.appendChild(sec);
    });
    $('theme-btn').onclick = () => {
      const t = theme() === 'light' ? 'dark' : 'light';
      store.set(C.STORAGE.theme, t); setTheme(t); emit('theme');
    };
    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || stack.length) return;
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      const i = +e.key - 1;
      if (e.key === '/') { e.preventDefault(); if (App.openSearch) App.openSearch(); }
      else if (i >= 0 && i < pages.length) show(pages[i].id);
    });

    window.addEventListener('hashchange', route);
    if (App.startLive) App.startLive();
    route();

    /* ?sym=KRX:005930 → 종목 창 바로 열기 */
    const q = (new URLSearchParams(location.search).get('sym') || '').toUpperCase();
    if (SYM_RE.test(q)) App.openSymbol(q, '', { noPush: true });
    if (App.checkImport) App.checkImport();

    checkBuild();
    document.addEventListener('visibilitychange', checkBuild);
    setInterval(checkBuild, 600000);
  }

  return { registerPage, show, route, boot, esc, fmt, dir, name, sub, KR, ticker, isKR, kindOf, curOf, priceText, logo, icon,
           store, on, emit, watch, starBtn, paint, toast, openDialog, closeDialog, zoned, marketStatus, dayText, theme,
           page: () => current, $ };
})();
