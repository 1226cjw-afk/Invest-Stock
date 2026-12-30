/* ═══════════════════════════════════════════════════════════
   INVST://STOCK — 데이터
   TradingView 스캐너(시세·시장 전체·검색) · 한국어 뉴스 · 일정 계산

   ⚠ 스캐너에 보낼 때 content-type 헤더 금지 — 서버의 CORS 허용 목록에 없어 요청이 통째로 막힌다.
     문자열 body 만 보내는 단순 요청으로 호출할 것.
   ⚠ 지수 구성종목 한정은 symbols.groups 로만 된다 (filter 의 left:'index' 는 조용히 0건).
   ⚠ 거래대금 컬럼은 'Value.Traded' 뿐이다 (다른 이름은 에러 없이 null).
═══════════════════════════════════════════════════════════ */
window.AppData = (function () {
  const C = window.AppConfig;

  /* ── 스캐너 공통 호출 ───────────────────────────────
     요청이 너무 잦으면 서버가 한동안 403 으로 막는다(2026-12-25 실제 발생). 막힌 동안 계속 두드리면
     더 오래 막히므로, 실패하면 자동 갱신을 30초 → 1분 → 2분 → … 최대 5분씩 쉰다. '다시 시도' 버튼은 바로 보낸다 */
  let fails = 0, restUntil = 0;
  const resting = () => Date.now() < restUntil;
  function failed() {
    if (resting()) return;                       // 동시에 보낸 여러 요청이 함께 실패해도 한 번으로 센다
    restUntil = Date.now() + Math.min(300, C.REFRESH.quotes * 2 ** fails++) * 1000;
  }
  async function scan(region, body, ms = 12000) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(`https://scanner.tradingview.com/${region}/scan`, {
        method: 'POST', body: JSON.stringify({ options: { lang: 'ko' }, ...body }), signal: ctl.signal,
      });
      if (r.status === 403 || r.status === 429) throw new TypeError('blocked');
      if (!r.ok) throw new Error('시세 서버 응답 ' + r.status);
      const j = await r.json();
      fails = 0; restUntil = 0;
      if (j.error) throw new Error(String(j.error));
      return j;
    } catch (e) {
      if (e.name === 'AbortError') { failed(); throw new Error('응답이 늦어 중단했습니다'); }
      if (e instanceof TypeError) {               // 막힌 응답은 CORS 때문에 '연결 실패'로만 보인다
        failed();
        throw new Error(navigator.onLine === false ? '인터넷 연결을 확인하세요' : '시세 서버가 잠시 응답하지 않습니다. 몇 분 뒤 다시 시도하세요');
      }
      throw e;
    } finally { clearTimeout(t); }
  }
  const zip = (cols, d) => { const o = {}; cols.forEach((c, i) => { o[c] = d[i]; }); return o; };

  /* 종목·지수·환율·금리를 섞어 한 번에 조회 ('global' 시장이 전부 받는다 — 2026-12-25 확인) */
  async function rows(syms, cols, region = 'global') {
    const out = new Map();
    if (!syms.length) return out;
    const j = await scan(region, { symbols: { tickers: [...new Set(syms)] }, columns: cols });
    (j.data || []).forEach(r => out.set(r.s, zip(cols, r.d)));
    return out;
  }

  /* ── 국내 종목 현재가 덧씌우기 ───────────────────────
     스캐너의 국내 종목은 20분 늦다. 장중에는 중계 서버에서 현재가만 따로 받아 그 위에 얹는다.
     중계가 끊기면 1분 뒤부터 스캐너 값으로 돌아간다 — 멈춘 값을 '실시간'이라고 보여주지 않기 위해 */
  const live = new Map();      // 심볼 → {받은 값, at}
  let liveFails = 0, liveRest = 0;
  const canLive = s => !!C.LIVE_URL && App.isKR(s) && !App.kindOf(s) && /^[0-9A-Z]{6}$/.test(App.ticker(s));
  function liveHours(now = new Date()) {       // 마감 뒤에도 스캐너가 종가를 따라잡을 때까지는 필요하다
    const k = App.zoned('Asia/Seoul', now), open = (C.CALENDAR.hours.kr[k.ymd] || {}).open || 540;
    return k.wd !== 'Sat' && k.wd !== 'Sun' && !C.CALENDAR.holidays.kr[k.ymd] && k.mins >= open && k.mins < 955;
  }
  function overlay(sym, q) {
    const l = live.get(sym);
    if (!q || !l || Date.now() - l.at > 60000 || !liveHours()) return q;
    const o = { ...q, update_mode: l.delay ? `delayed_streaming_${l.delay * 60}` : 'streaming' };
    ['close', 'change', 'change_abs', 'open', 'high', 'low', 'volume'].forEach(k => { if (l[k] != null) o[k] = l[k]; });
    if (l.value) o['Value.Traded'] = l.value;
    if (q.market_cap_basic && q.close) o.market_cap_basic = q.market_cap_basic * o.close / q.close;
    return o;
  }
  async function loadLive(syms) {
    const want = [...new Set(syms)].filter(canLive);
    if (!want.length || !liveHours() || Date.now() < liveRest) return false;
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
    try {
      for (let i = 0; i < want.length; i += 50) {
        const r = await fetch(`${C.LIVE_URL}?codes=${want.slice(i, i + 50).map(App.ticker).join(',')}`, { signal: ctl.signal });
        if (!r.ok) throw new Error('중계 서버 응답 ' + r.status);
        const j = await r.json(), at = Date.now();
        Object.keys(j).forEach(c => { if (j[c] && j[c].close > 0) live.set('KRX:' + c, { ...j[c], at }); });
      }
      liveFails = 0;
      return true;
    } catch (e) {                                // 덤으로 얹는 값이라 조용히 넘기고, 실패할수록 길게 쉰다
      liveRest = Date.now() + Math.min(300, 20 * 2 ** liveFails++) * 1000;
      return false;
    } finally { clearTimeout(t); }
  }
  const base = new Map();      // 스캐너가 준 원래 값 (중계가 끊기면 여기로 되돌린다)
  const applyLive = () => base.forEach((q, s) => { if (canLive(s)) quotes.set(s, overlay(s, q)); });

  /* ── 실시간 묶음: 지수 띠 + 홈의 표 + 내 종목 ──────── */
  const Q_COLS = ['description', 'close', 'change', 'change_abs', 'currency', 'logoid', 'time',
    'price_52_week_high', 'price_52_week_low', 'Perf.W', 'Perf.1M', 'Perf.YTD',
    'Recommend.All|60', 'Recommend.All', 'Recommend.All|1W', 'Recommend.All|1M', 'earnings_release_next_date'];
  const quotes = new Map();
  let quotesAt = 0, quotesErr = null, qBusy = null, qAgain = false;
  const baseSyms = () => {
    const s = C.STRIP.map(x => x.sym);
    C.WORLD.concat(C.CHART_GROUPS).forEach(([, l]) => l.forEach(x => s.push(x[0])));
    Object.values(C.MARKETS).forEach(m => m.indexes.forEach(i => s.push(i.sym)));
    return s;
  };
  function loadQuotes() {
    if (qBusy) { qAgain = true; return qBusy; }
    qBusy = (async () => {
      try {
        (await rows(baseSyms().concat(App.watch.list()), Q_COLS)).forEach((v, k) => { base.set(k, v); quotes.set(k, overlay(k, v)); });
        quotesAt = Date.now(); quotesErr = null;
        /* 이름표에 없는 내 종목(새로 상장 등)은 받은 이름을 적어 둔다 → 다음에 시세를 못 받아도 이름이 나온다 */
        const learned = {};
        App.watch.list().forEach(s => { const q = quotes.get(s), nm = App.isKR(s) && q && q.description && App.name(s, q.description); if (nm && App.name(s) !== nm) learned[App.ticker(s)] = nm; });
        if (Object.keys(learned).length) App.store.set(C.STORAGE.names, { ...App.store.get(C.STORAGE.names, {}), ...learned });
      } catch (e) { quotesErr = e; applyLive(); }
      qBusy = null;
      App.emit('quotes');
      if (qAgain) { qAgain = false; loadQuotes(); }
    })();
    return qBusy;
  }

  /* ── 시장 전체: 지수 구성종목을 통째로 한 번 받아
     종목 분포·많이 움직인 종목·업종·업종 지도가 모두 나눠 쓴다 ── */
  const U_COLS = ['description', 'close', 'change', 'Value.Traded', 'market_cap_basic', 'sector', 'Perf.W', 'Perf.1M', 'Perf.YTD'];
  const uni = new Map();       // 지수 심볼 → {at, rows, err, busy}
  const regionOf = idx => (idx.startsWith('KRX:') ? 'korea' : 'america');
  function universe(idx, maxAgeSec) {
    const e = uni.get(idx) || {};
    if (e.busy) return e.busy;
    const age = maxAgeSec == null ? staleSec(idx) : maxAgeSec;
    if (e.rows && Date.now() - e.at < age * 1000) return Promise.resolve(e);
    if (maxAgeSec == null && resting()) { if (!e.rows) { e.err = e.err || quotesErr || new Error('시세 서버가 잠시 응답하지 않습니다'); uni.set(idx, e); } return Promise.resolve(e); }
    e.busy = (async () => {
      try {
        const j = await scan(regionOf(idx), {
          symbols: { groups: [{ type: 'index', values: [idx] }] }, columns: U_COLS,
          sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, range: [0, 2500],
        });
        const list = (j.data || []).map(r => ({
          sym: r.s, name: App.name(r.s, r.d[0]), raw: r.d[0] || '', close: r.d[1], chg: r.d[2], value: r.d[3] || 0,
          cap: r.d[4] || 0, sector: r.d[5] || 'Miscellaneous', w: r.d[6], m: r.d[7], ytd: r.d[8],
        })).filter(x => x.chg != null);
        if (!list.length) throw new Error('종목 자료가 비어 있습니다');
        e.rows = list; e.at = Date.now(); e.err = null;
      } catch (err) { e.err = err; }
      e.busy = null;
      App.emit('universe', idx);
      return e;
    })();
    uni.set(idx, e);
    return e.busy;
  }
  function staleSec(idx) {
    const key = idx.startsWith('KRX:') ? 'kr' : 'us';
    return status(key).state === 'open' ? C.REFRESH.universe : C.REFRESH.universeClosed;
  }
  function status(key) {
    const q = quotes.get(C.MARKETS[key].statusSym);
    return App.marketStatus(key, q && q.time);
  }

  /* 오른/내린 종목 수와 등락 분포 */
  function breadth(list, limitPct) {
    const E = C.DIST_EDGES, n = E.length + 1;
    const s = { up: 0, flat: 0, dn: 0, value: 0, limUp: 0, limDn: 0, dnB: Array(n).fill(0), upB: Array(n).fill(0) };
    list.forEach(x => {
      s.value += x.value;
      const b = bucket(x.chg);
      if (b === 0) s.flat++;
      else if (b > 0) { s.up++; s.upB[b - 1]++; } else { s.dn++; s.dnB[-b - 1]++; }
      if (limitPct && x.chg >= limitPct) s.limUp++;
      if (limitPct && x.chg <= -limitPct) s.limDn++;
    });
    const moved = s.up + s.dn;
    s.score = moved ? Math.round(s.up / moved * 100) : null;
    s.temp = s.score == null ? '' : C.TEMP.find(t => s.score >= t[0])[1];
    return s;
  }
  /* 등락률 → 구간 번호 (−4…−1, 0, 1…4). 화면에 0.00%로 보이는 값은 보합 */
  function bucket(chg) {
    const a = Math.abs(chg);
    if (a < 0.005) return 0;
    let k = C.DIST_EDGES.findIndex(e => a < e);
    if (k < 0) k = C.DIST_EDGES.length;
    return (chg > 0 ? 1 : -1) * (k + 1);
  }

  /* 업종 평균(시총 가중) — key: chg·w·m·ytd */
  function sectors(list, key) {
    const m = new Map();
    list.forEach(x => {
      const v = x[key];
      if (v == null || !x.cap) return;
      if (!m.has(x.sector)) m.set(x.sector, { id: x.sector, name: C.SECTOR.ko[x.sector] || x.sector, cap: 0, sum: 0, n: 0, up: 0, dn: 0, rows: [] });
      const g = m.get(x.sector);
      g.cap += x.cap; g.sum += x.cap * v; g.n++; g.rows.push(x);
      if (v >= 0.005) g.up++; else if (v <= -0.005) g.dn++;
    });
    return [...m.values()].map(g => ({ ...g, avg: g.sum / g.cap }));
  }

  /* ── 시장 한 줄 ──────────────────────────────────────
     지수 등락과 종목 수를 함께 읽어 "지수만 오른 장인지"까지 말로 풀어준다 */
  function headline(topic, chg, b, live) {
    const flat = Math.abs(chg) < 0.15, up = chg > 0;
    const share = b.up + b.dn ? b.up / (b.up + b.dn) : 0.5;
    const size = Math.abs(chg) >= 3 ? '크게 ' : '';
    const verb = up ? (live ? '오르고 있' : '올랐') : (live ? '내리고 있' : '내렸');
    const more = live ? '많습니다' : '많았습니다';
    if (flat) {
      const t = live ? '제자리걸음입니다' : '거의 제자리로 끝났습니다';
      if (share >= 0.58) return [`${topic} ${t}.`, `지수는 조용하지만 오른 종목이 더 ${more}.`];
      if (share <= 0.42) return [`${topic} ${t}.`, `지수는 조용하지만 내린 종목이 더 ${more}.`];
      return [`${topic} ${t}.`, `오른 종목과 내린 종목도 비슷${live ? '합니다' : '했습니다'}.`];
    }
    const same = up ? share : 1 - share;          // 지수와 같은 방향으로 움직인 종목 비율
    const with_ = up ? '오른' : '내린', against = up ? '내린' : '오른';
    if (same < 0.45) {
      return [`${topic} ${size}${verb}지만, ${against} 종목이 더 ${more}.`,
        up ? '덩치 큰 몇 종목이 지수를 끌어올린 모습입니다.' : '덩치 큰 몇 종목이 지수를 끌어내린 모습입니다.'];
    }
    if (same < 0.55) return [`${topic} ${size}${verb}지만, 오른 종목과 내린 종목은 비슷${live ? '합니다' : '했습니다'}.`,
      '지수보다 종목별로 갈린 하루' + (live ? '입니다.' : '였습니다.')];
    if (same >= 0.7) return [`${topic} ${size}${verb}고, 종목 대부분이 함께 ${up ? (live ? '오르고 있습니다' : '올랐습니다') : (live ? '내리고 있습니다' : '내렸습니다')}.`,
      up ? '몇 종목이 아니라 시장 전체에 온기가 퍼진 모습입니다.' : '몇 종목이 아니라 시장 전체가 약한 모습입니다.'];
    return [`${topic} ${size}${verb}고, ${with_} 종목이 더 ${more}.`, `다만 ${against} 종목도 적지 않아 종목별로 ${live ? '엇갈리고 있습니다' : '엇갈렸습니다'}.`];
  }

  /* ── 종목 하나의 상세 정보 ───────────────────────── */
  const TA_IV = [['1m', '1분', '|1'], ['5m', '5분', '|5'], ['15m', '15분', '|15'], ['30m', '30분', '|30'], ['1h', '1시간', '|60'],
    ['2h', '2시간', '|120'], ['4h', '4시간', '|240'], ['1D', '하루', ''], ['1W', '1주', '|1W'], ['1M', '1달', '|1M']];
  const D_BASE = ['name', 'description', 'type', 'close', 'change', 'change_abs', 'open', 'high', 'low', 'volume', 'market_cap_basic',
    'currency', 'logoid', 'update_mode', 'time', 'price_52_week_high', 'price_52_week_low', 'Perf.W', 'Perf.1M', 'Perf.3M', 'Perf.YTD', 'Perf.Y',
    'price_earnings_ttm', 'price_book_fq', 'dividends_yield_current', 'relative_volume_10d_calc', 'RSI', 'SMA20', 'SMA60', 'SMA200',
    'sector', 'earnings_release_next_date', 'Value.Traded'];
  const D_COLS = D_BASE.concat(TA_IV.flatMap(([, , s]) => ['Recommend.All' + s, 'Recommend.MA' + s, 'Recommend.Other' + s]));
  async function detail(sym) {
    /* ⚠ 'global' 은 거래대금·시가총액을 달러로 환산해 준다(currency 는 KRW 라고 적혀 옴).
       금액이 필요한 국내 종목은 반드시 'korea' 에 물을 것 */
    const q = (await rows([sym], D_COLS, App.isKR(sym) && !App.kindOf(sym) ? 'korea' : 'global')).get(sym);
    if (!q) throw new Error('이 종목의 시세를 찾지 못했습니다');
    q.ta = TA_IV.map(([key, label, s]) => ({ key, label, all: q['Recommend.All' + s], ma: q['Recommend.MA' + s], osc: q['Recommend.Other' + s] }));
    return q;
  }

  /* ── 종목 검색 ───────────────────────────────────────
     ① 이미 받아 둔 국내 전 종목과 미국 이름 사전에서 즉시 찾고
     ② 서버 검색(ETF·우선주·사전에 없는 미국 종목)을 뒤에 붙인다 */
  const norm = s => String(s).toLowerCase().replace(/[\s·.\-&()]/g, '');
  function searchLocal(text) {
    const q = norm(text), hits = new Map();
    if (!q) return [];
    const add = (sym, name, extra, weight) => { if (!hits.has(sym) || hits.get(sym).w < weight) hits.set(sym, { sym, name, ...extra, w: weight }); };
    const score = s => { const n = norm(s); return n === q ? 100 : n.startsWith(q) ? 60 : n.includes(q) ? 30 : 0; };
    uni.forEach(e => (e.rows || []).forEach(x => {
      const s = Math.max(score(x.name), score(x.raw), score(App.ticker(x.sym)));
      if (s) add(x.sym, x.name, { chg: x.chg }, s + Math.min(20, Math.log10(x.cap || 1)));
    }));
    /* 이름표 전체(ETF 포함) — 시장 자료를 아직 못 받았어도 찾아진다 */
    App.KR.forEach((k, code) => { const sym = 'KRX:' + code, s = Math.max(score(k.n), score(App.name(sym)), score(code)); if (s) add(sym, App.name(sym), { chg: (quotes.get(sym) || {}).change }, s); });
    C.CHART_GROUPS.forEach(([, l]) => l.forEach(([sym, name]) => { const s = score(name); if (s) add(sym, name, { chg: (quotes.get(sym) || {}).change }, s + 25); }));
    return [...hits.values()].sort((a, b) => b.w - a.w).slice(0, 12);
  }
  const S_COLS = ['description', 'change', 'type'];
  async function searchRemote(text) {
    const t = text.trim();
    if (!t) return [];
    const kinds = { left: 'type', operation: 'in_range', right: ['stock', 'fund', 'dr'] };
    const ask = (region, left, right, sort) => scan(region, {
      filter: [{ left, operation: 'match', right }, kinds], columns: S_COLS, sort: { sortBy: sort, sortOrder: 'desc' }, range: [0, 6],
    }, 8000).then(j => j.data || []).catch(() => null);
    const jobs = [];
    const N = window.AppNames, q = norm(t);
    /* "엔비디아" → 사전에서 티커를 찾아 시세까지 조회 */
    const tk = Object.keys(N.us).filter(k => { const n = norm(N.us[k]); return n.includes(q) || norm(k) === q; })
      .sort((a, b) => (norm(N.us[b]).startsWith(q) || norm(b) === q) - (norm(N.us[a]).startsWith(q) || norm(a) === q)).slice(0, 8);
    if (tk.length) {
      jobs.push(scan('america', {
        filter: [{ left: 'name', operation: 'in_range', right: tk }, { left: 'exchange', operation: 'in_range', right: ['NASDAQ', 'NYSE', 'AMEX', 'CBOE'] }],
        columns: S_COLS, range: [0, 16],
      }, 8000).then(j => (j.data || []).sort((a, b) => tk.indexOf(App.ticker(a.s)) - tk.indexOf(App.ticker(b.s)))).catch(() => null));
    }
    if (/[가-힣]/.test(t)) {
      const raw = [t];
      N.krPrefix.forEach(([ko, en]) => { if (t.toUpperCase().startsWith(en)) raw.push(ko + t.slice(en.length)); });
      raw.forEach(x => jobs.push(ask('korea', 'description', x, 'market_cap_basic')));
    } else {
      if (/^[0-9][0-9A-Za-z]{2,5}$/.test(t)) jobs.push(ask('korea', 'name', t.toUpperCase(), 'market_cap_basic'));
      if (/^[A-Za-z.]{1,6}$/.test(t)) jobs.push(ask('america', 'name', t.toUpperCase(), 'Value.Traded'));
      if (t.length >= 3) { jobs.push(ask('america', 'description', t, 'Value.Traded')); jobs.push(ask('korea', 'description', t, 'Value.Traded')); }
    }
    const res = await Promise.all(jobs);
    if (jobs.length && res.every(r => r === null)) throw new Error('검색 서버에 연결하지 못했습니다');
    const seen = new Set(), out = [];
    res.forEach(l => (l || []).forEach(r => {
      if (seen.has(r.s)) return;
      seen.add(r.s);
      out.push({ sym: r.s, name: App.name(r.s, r.d[0]), chg: r.d[1] });
    }));
    /* 티커가 정확히 같은 종목을 맨 위로 */
    const exact = out.findIndex(x => App.ticker(x.sym).toLowerCase() === t.toLowerCase());
    if (exact > 0) out.unshift(out.splice(exact, 1)[0]);
    return out;
  }

  /* ── 한국어 뉴스 ─────────────────────────────────── */
  const unhtml = s => new DOMParser().parseFromString(String(s || ''), 'text/html').documentElement.textContent.trim();
  async function news() {
    const K = C.STORAGE.news, hit = App.store.get(K, null);
    if (hit && Array.isArray(hit.items) && Date.now() - hit.at < C.REFRESH.news * 1000) return hit;
    const parts = await Promise.all(C.NEWS.feeds.map(async ([url, src]) => {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
      try {
        const j = await (await fetch(C.NEWS.proxy + encodeURIComponent(url), { signal: ctl.signal })).json();
        return (j.items || []).map(i => ({ title: unhtml(i.title), url: String(i.link || ''), src, at: Date.parse(String(i.pubDate).replace(' ', 'T') + 'Z') }));
      } catch (e) { return null; } finally { clearTimeout(t); }
    }));
    if (parts.every(p => p === null)) { if (hit) return hit; throw new Error('뉴스를 받지 못했습니다'); }
    const seen = new Set();
    const items = parts.flatMap(p => p || [])
      .filter(i => i.title && /^https?:\/\//.test(i.url) && !isNaN(i.at) && !C.NEWS.skip.test(i.title))
      .sort((a, b) => b.at - a.at)
      .filter(i => { const k = norm(i.title).slice(0, 16); if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, C.NEWS.max);
    const v = { at: Date.now(), items };
    App.store.set(K, v);
    return v;
  }

  /* ── 다가오는 일정 ───────────────────────────────── */
  const iso = d => d.toISOString().slice(0, 10);
  const utc = ymd => new Date(ymd + 'T00:00:00Z');
  const addDays = (ymd, n) => iso(new Date(+utc(ymd) + n * 864e5));
  /* 뉴욕 현지 시각 → 한국 날짜·시각 (서머타임 자동 반영) */
  function nyToKst(ymd, hm) {
    const guess = new Date(`${ymd}T${hm}:00Z`);
    const ny = App.zoned('America/New_York', guess);
    const shown = new Date(`${ny.ymd}T${ny.hm}:00Z`);
    return App.zoned('Asia/Seoul', new Date(+guess + (guess - shown)));
  }
  /* 매달 n번째 특정 요일. 휴장이면 직전 거래일로 당긴다 */
  function nthWeekday(y, m, wd, n, hol) {
    const first = new Date(Date.UTC(y, m, 1)).getUTCDay();
    let d = iso(new Date(Date.UTC(y, m, 1 + ((wd - first + 7) % 7) + (n - 1) * 7)));
    while (hol[d] || [0, 6].includes(utc(d).getUTCDay())) d = addDays(d, -1);
    return d;
  }
  function events(days, now) {
    const K = C.CALENDAR, today = App.zoned('Asia/Seoul', now).ymd, end = addDays(today, days), out = [];
    const add = (date, time, title, why, cls) => { if (date >= today && date <= end) out.push({ date, time, title, why, cls: cls || '' }); };
    const monthBefore = ymd => { const m = +ymd.slice(5, 7) - 1; return (m || 12) + '월'; };
    K.fomc.forEach(d => { const k = nyToKst(d, '14:00'); add(k.ymd, k.hm, '미국 기준금리 결정 (FOMC)', '금리를 내리면 보통 주식에 유리합니다. 결과보다 앞으로의 계획에 더 크게 움직이기도 합니다.', 'key'); });
    K.cpi.forEach(d => { const k = nyToKst(d, '08:30'); add(k.ymd, k.hm, `미국 소비자물가 (${monthBefore(d)}분)`, '예상보다 높으면 금리를 내리기 어려워져 주가에 부담이 됩니다.', 'key'); });
    K.jobs.forEach(d => { const k = nyToKst(d, '08:30'); add(k.ymd, k.hm, `미국 고용보고서 (${monthBefore(d)}분)`, '일자리가 얼마나 늘었는지로 경기와 금리 방향을 가늠합니다.', 'key'); });
    K.bok.forEach(d => add(d, '오전', '한국은행 기준금리 결정', '국내 금리와 환율에 바로 영향을 줍니다.', 'key'));
    K.extra.forEach(x => add(x.date, '', x.title, x.why));
    [['kr', '국내'], ['us', '미국']].forEach(([k, l]) => Object.entries(K.holidays[k]).forEach(([d, n]) => add(d, '', `${l} 증시 휴장`, n, 'off')));
    for (let i = 0; i < Math.ceil(days / 28) + 1; i++) {
      const [y, m] = today.split('-').map(Number), b = new Date(Date.UTC(y, m - 1 + i, 1)), yy = b.getUTCFullYear(), mm = b.getUTCMonth();
      if (iso(b).slice(0, 7) > K.until.slice(0, 7)) break;
      const big3 = (mm + 1) % 3 === 0;
      add(nthWeekday(yy, mm, 4, 2, K.holidays.kr), '', big3 ? '국내 선물·옵션 동시 만기일' : '국내 옵션 만기일', '장 마감 무렵 주가가 갑자기 출렁일 수 있습니다.');
      add(nthWeekday(yy, mm, 5, 3, K.holidays.us), '', big3 ? '미국 선물·옵션 동시 만기일' : '미국 옵션 만기일', '거래가 몰려 변동이 커질 수 있습니다.');
    }
    App.watch.list().forEach(s => {
      const q = quotes.get(s);
      if (!q || !q.earnings_release_next_date) return;
      const d = App.zoned('Asia/Seoul', new Date(q.earnings_release_next_date * 1000)).ymd;
      add(d, '', `${App.name(s, q.description)} 실적 발표 예정`, '내 종목입니다. 날짜는 바뀔 수 있습니다.', 'mine');
    });
    /* 같은 날 두 나라가 함께 쉬면 한 줄로 */
    const off = {};
    const merged = out.filter(e => {
      if (e.cls !== 'off') return true;
      if (off[e.date]) { off[e.date].title = '국내·미국 증시 휴장'; if (off[e.date].why !== e.why) off[e.date].why += ' / ' + e.why; return false; }
      off[e.date] = e; return true;
    });
    return merged.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  }

  /* ── 자동 갱신 ───────────────────────────────────── */
  App.startLive = function () {
    const tick = async () => {
      const had = live.size > 0, ok = await loadLive(App.watch.list());
      if (!ok) live.forEach((l, s) => { if (Date.now() - l.at > 60000) live.delete(s); });
      if (ok || (had && !live.size)) { applyLive(); App.emit('quotes'); }
    };
    loadQuotes(); tick();
    setInterval(() => { if (!document.hidden) tick(); }, C.REFRESH.live * 1000);
    setInterval(() => { if (!document.hidden && !resting()) loadQuotes(); }, C.REFRESH.quotes * 1000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) tick();
      if (!document.hidden && !resting() && Date.now() - quotesAt > 10000) loadQuotes();
    });
    App.on('watch', () => {
      if (App.watch.list().some(s => !quotes.has(s))) loadQuotes(); else App.emit('quotes');
      tick();
    });
  };

  return { scan, resting, overlay, loadLive, liveHours, rows, quotes, loadQuotes, universe, peek: i => uni.get(i), status, breadth, bucket, sectors, headline,
           detail, searchLocal, searchRemote, news, events, nyToKst, nthWeekday,
           state: () => ({ at: quotesAt, err: quotesErr }) };
})();
