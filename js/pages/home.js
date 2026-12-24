/* 홈 — 지금 시장이 어떤지, 내 종목은 어떤지, 뭐가 움직였는지를 한 화면에 */
(function () {
  const C = window.AppConfig, D = window.AppData;
  const { esc, fmt, dir, $ } = App;

  const pick = { kr: 0, us: 0 };       // 시장 블록에서 고른 지수
  let mover = null;                    // 많이 움직인 종목: 'kr' | 'us'
  let marketErr = {};

  /* ── 시장 블록 ───────────────────────────────────── */
  function distHtml(b, idxLabel) {
    const E = C.DIST_EDGES;
    const cols = [];
    for (let i = E.length; i >= 0; i--) cols.push({ k: -(i + 1), n: b.dnB[i] });
    cols.push({ k: 0, n: b.flat });
    for (let i = 0; i <= E.length; i++) cols.push({ k: i + 1, n: b.upB[i] });
    const max = Math.max(1, ...cols.map(c => c.n));
    const range = k => {
      const a = Math.abs(k), w = k > 0 ? '오른' : '내린';
      if (!k) return '변동 없는 종목';
      if (a === 1) return `${E[0]}% 미만 ${w} 종목`;
      if (a > E.length) return `${E[E.length - 1]}% 이상 ${w} 종목`;
      return `${E[a - 2]}~${E[a - 1]}% ${w} 종목`;
    };
    const tick = k => (k === 0 ? '0' : Math.abs(k) > E.length ? (k > 0 ? `+${E[E.length - 1]}%↑` : `−${E[E.length - 1]}%↓`) : '');
    return `<div class="dist" role="group" aria-label="${esc(idxLabel)} 종목 등락 분포">${cols.map(c => `
      <button data-act="bucket" data-k="${c.k}" data-title="${esc(range(c.k))}" aria-label="${esc(range(c.k))} ${c.n}개" title="${esc(range(c.k))} ${c.n.toLocaleString()}개" ${c.n ? '' : 'disabled'}>
        <span class="num">${c.n || ''}</span><i class="${c.k > 0 ? 'up' : c.k < 0 ? 'dn' : 'flat'}" style="height:${c.n ? Math.max(2, c.n / max * 100) : 0}%"></i><em>${tick(c.k)}</em>
      </button>`).join('')}</div>`;
  }

  function renderMarket(key) {
    const host = $('mk-' + key), m = C.MARKETS[key], cfg = m.indexes[pick[key]];
    if (!host) return;
    const st = D.status(key), live = st.state === 'open', q = D.quotes.get(cfg.sym), e = D.peek(cfg.uni) || {};
    const when = q && q.time ? App.dayText(App.zoned(m.tz, new Date(q.time * 1000)).ymd) : '';
    const stamp = live ? `장중 시세, ${m.delay}분가량 늦을 수 있음` : when ? `${when} 종가 기준` : '';
    let say = '', body = App.skeleton(3);
    if (q && e.rows) {
      const b = D.breadth(e.rows, m.limitPct), h = D.headline(cfg.topic, q.change || 0, b, live);
      say = `<p class="mk-say">${esc(h[0])}</p><p class="mk-why">${esc(h[1])}</p>`;
      const sec = D.sectors(e.rows, 'chg').filter(s => s.n >= 3).sort((x, y) => y.avg - x.avg);
      const secBtn = s => `<a href="#sector/${key}/${encodeURIComponent(s.id)}">${esc(s.name)} <b class="num ${dir(s.avg)}">${fmt.pct(s.avg, 1)}</b></a>`;
      const lim = (b.limUp ? `<span>상한가 <b class="num">${b.limUp}</b></span>` : '') + (b.limDn ? `<span>하한가 <b class="num">${b.limDn}</b></span>` : '');
      body = `${distHtml(b, cfg.label)}
        <p class="cnt"><span>내린 종목 <b class="num dn">${b.dn.toLocaleString()}</b></span><span>그대로 <b class="num">${b.flat}</b></span><span>오른 종목 <b class="num up">${b.up.toLocaleString()}</b></span></p>
        <p class="cnt sub">${b.score == null ? '' : `<span title="오른 종목 ÷ (오른 + 내린 종목) × 100">시장 온도 <b class="num">${b.score}</b> ${b.temp}</span>`}<span>거래대금 <b class="num">${fmt.money(b.value, m.cur)}</b></span>${lim}</p>
        <dl class="secs"><div><dt>강한 업종</dt><dd>${sec.slice(0, 3).map(secBtn).join('')}</dd></div><div><dt>약한 업종</dt><dd>${sec.slice(-3).reverse().map(secBtn).join('')}</dd></div></dl>`;
    } else if (e.err || (D.state().err && !q)) {
      body = `<div class="msg"><p>시장 자료를 불러오지 못했습니다. ${esc((e.err || D.state().err).message)}</p><button class="btn" data-act="retry">다시 시도</button></div>`;
    }
    host.innerHTML = `
      <header><h2>${m.label}</h2><span class="st ${st.state}">${esc(st.label)}</span><span class="when">${esc(stamp)}</span></header>
      ${say}
      <div class="mk-ix" role="group" aria-label="${m.label} 지수 고르기">${m.indexes.map((x, i) => {
        const v = D.quotes.get(x.sym);
        return `<button data-act="pick" data-i="${i}" aria-pressed="${i === pick[key]}"><span>${x.label}</span><strong class="num">${v ? fmt.kind(v.close, 'idx') : '–'}</strong><b class="num ${dir(v && v.change)}">${fmt.pct(v && v.change)}</b></button>`;
      }).join('')}</div>
      ${body}
      <button class="more" data-sym="${esc(cfg.sym)}">${cfg.label} 차트 보기</button>`;
  }
  function onMarketClick(key, e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const m = C.MARKETS[key], cfg = m.indexes[pick[key]];
    if (b.dataset.act === 'pick') { pick[key] = +b.dataset.i; D.universe(m.indexes[pick[key]].uni); renderMarket(key); const n = $('mk-' + key).querySelector(`[data-i="${pick[key]}"]`); if (n) n.focus(); }
    if (b.dataset.act === 'retry') { D.loadQuotes(); D.universe(cfg.uni, 0); renderMarket(key); }
    if (b.dataset.act === 'bucket') {
      const rows = (D.peek(cfg.uni).rows || []).filter(x => D.bucket(x.chg) === +b.dataset.k);
      App.openList(b.dataset.title, `${cfg.label} ${rows.length.toLocaleString()}개, 시가총액이 큰 순서`, rows, m.cur);
    }
  }

  /* ── 내 종목 (요약) ──────────────────────────────── */
  function renderMine() {
    const host = $('hm-mine'), list = App.watch.list();
    if (!host) return;
    if (!list.length) {
      host.innerHTML = '<div class="msg"><p>아직 담은 종목이 없습니다. 종목을 찾아 별표를 누르면 여기에 모입니다.</p><button class="btn" data-act="search">종목 찾기</button></div>';
      return;
    }
    host.innerHTML = `<table class="tb"><thead><tr><th>종목</th><th>현재가</th><th>오늘</th><th class="w-lg">1주</th><th class="w-lg">1년 범위</th><th>신호<span class="w-md"> (하루)</span></th></tr></thead><tbody>${list.map(s => {
      const q = D.quotes.get(s), nm = App.name(s, q && q.description);
      if (!q) return `<tr data-sym="${esc(s)}"><th scope="row"><span class="nm"><b>${esc(nm)}</b><small>${esc(App.ticker(s))}</small></span></th><td colspan="5" class="muted">${D.state().at || D.state().err ? '시세 없음' : '불러오는 중'}</td></tr>`;
      return `<tr data-sym="${esc(s)}" data-name="${esc(nm)}"><th scope="row"><button class="nm">${App.logo(q.logoid, nm)}<span><b>${esc(nm)}</b><small>${esc(App.ticker(s))}</small></span></button></th>
        <td class="num">${App.priceText(s, q.close, q.currency)}</td><td class="num ${dir(q.change)}"><b>${fmt.pct(q.change)}</b></td>
        <td class="num w-lg ${dir(q['Perf.W'])}">${fmt.pct(q['Perf.W'], 1)}</td><td class="w-lg">${App.rangeBar(q.price_52_week_low, q.price_52_week_high, q.close)}</td>
        <td>${App.sig(q['Recommend.All'], '하루')}</td></tr>`;
    }).join('')}</tbody></table>`;
  }

  /* ── 많이 움직인 종목 ────────────────────────────── */
  function renderMovers() {
    const host = $('hm-mv'), m = C.MARKETS[mover];
    if (!host) return;
    const packs = m.indexes.map(i => D.peek(i.uni) || {});
    if (!packs.some(p => p.rows)) {
      const err = packs.find(p => p.err);
      if (err) App.failBox(host, err.err, () => { m.indexes.forEach(i => D.universe(i.uni, 0)); host.innerHTML = App.skeleton(5); });
      else host.innerHTML = App.skeleton(5);
      return;
    }
    const seen = new Set();
    const all = packs.flatMap(p => p.rows || []).filter(x => x.cap >= m.moverMinCap && !seen.has(x.sym) && seen.add(x.sym)).sort((a, b) => b.chg - a.chg);
    const col = (t, l) => `<div><h3>${t}</h3><ul class="srs">${l.map(x => `<li><button class="sr" data-sym="${esc(x.sym)}" data-name="${esc(x.name)}"><span class="sr-n"><b>${esc(x.name)}</b></span><span class="num ${dir(x.chg)}">${fmt.pct(x.chg)}</span></button></li>`).join('')}</ul></div>`;
    host.innerHTML = col('오른 종목', all.slice(0, 6)) + col('내린 종목', all.slice(-6).reverse());
  }

  /* ── 환율·금리·해외 ──────────────────────────────── */
  function renderWorld() {
    const host = $('hm-world');
    if (!host) return;
    if (!D.state().at) { host.innerHTML = D.state().err ? `<p class="msg">시세를 불러오지 못했습니다. ${esc(D.state().err.message)}</p>` : App.skeleton(6); return; }
    host.innerHTML = C.WORLD.map(([g, l]) => `<table class="tb slim"><caption>${g}</caption><tbody>${l.map(([s, n, k]) => {
      const q = D.quotes.get(s);
      return q ? `<tr data-sym="${esc(s)}"><th scope="row"><button class="nm">${esc(n)}</button></th><td class="num">${fmt.kind(q.close, k)}</td><td class="num ${dir(q.change)}">${fmt.pct(q.change)}</td></tr>` : '';
    }).join('')}</tbody></table>`).join('');
  }

  /* ── 일정 ────────────────────────────────────────── */
  function renderEvents() {
    const host = $('hm-ev');
    if (!host) return;
    const today = App.zoned('Asia/Seoul').ymd, list = D.events(35).slice(0, 9);
    const left = d => { const n = Math.round((Date.parse(d) - Date.parse(today)) / 864e5); return n === 0 ? '오늘' : n === 1 ? '내일' : `${n}일 뒤`; };
    host.innerHTML = today > C.CALENDAR.until ? '<p class="msg">일정표가 끝났습니다. 새해 일정을 채워 달라고 Claude에게 요청하세요.</p>'
      : `<ol class="ev">${list.map(e => `<li class="${e.cls}"><time datetime="${e.date}"><b>${App.dayText(e.date)}</b><span>${left(e.date)}${e.time ? ', ' + e.time : ''}</span></time><div><b>${esc(e.title)}</b><p>${esc(e.why)}</p></div></li>`).join('')}</ol>`;
  }

  /* ── 뉴스 ────────────────────────────────────────── */
  function ago(t) {
    const m = Math.max(0, Math.round((Date.now() - t) / 60000));
    return m < 60 ? `${Math.max(1, m)}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
  }
  async function renderNews() {
    const host = $('hm-news');
    if (!host) return;
    try {
      const { items } = await D.news();
      host.innerHTML = items.length ? `<ul class="news">${items.map(n => `<li><a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a><span>${esc(n.src)}, ${ago(n.at)}</span></li>`).join('')}</ul>` : '<p class="msg">새 뉴스가 없습니다.</p>';
    } catch (e) {
      host.innerHTML = `<div class="msg"><p>${esc(e.message)}. 네이버 증권에서 바로 볼 수 있습니다.</p><a class="btn" href="https://m.stock.naver.com/news" target="_blank" rel="noopener">네이버 증권 뉴스</a></div>`;
    }
  }

  function renderReport() {
    const r = (window.AppReports || [])[0], host = $('hm-rep');
    if (!host || !r) return;
    const days = Math.floor((Date.now() - Date.parse(r.date.slice(0, 10) + 'T00:00:00+09:00')) / 864e5);
    host.innerHTML = `<a href="#reports"><span>최근 AI 리포트</span><b>${esc(r.target)} ${esc((r.direction || '').replace(/\s*[▲▼]+/g, ''))}</b><em>${days < 1 ? '오늘' : days + '일 전'} 작성</em></a>`;
    host.hidden = false;
  }

  /* 지금 열려 있는 시장을 먼저 보여준다 (둘 다 닫혀 있으면 국내 먼저) */
  function order() {
    const usFirst = D.status('us').state === 'open' && D.status('kr').state !== 'open';
    $('hm-mk').classList.toggle('us-first', usFirst);
    if (!mover) {
      mover = usFirst ? 'us' : 'kr';
      App.seg($('hm-mvseg'), [['kr', '국내'], ['us', '미국']], mover, k => { mover = k; loadUni(); renderMovers(); }, '시장');
    }
  }
  function loadUni() {
    ['kr', 'us'].forEach(k => D.universe(C.MARKETS[k].indexes[pick[k]].uni));
    if (mover) C.MARKETS[mover].indexes.forEach(i => D.universe(i.uni));
  }

  App.registerPage({
    id: 'home', label: '홈', icon: 'home', order: 10,
    html: `
      <div class="mks" id="hm-mk"><section class="mk" id="mk-kr" aria-label="국내 시장"></section><section class="mk" id="mk-us" aria-label="미국 시장"></section></div>
      <div class="g2">
        <section class="bl"><header><h2>내 종목</h2><a href="#mine">전체 보기</a></header><div id="hm-mine">${App.skeleton(5)}</div></section>
        <section class="bl"><header><h2>많이 움직인 종목</h2><div id="hm-mvseg"></div><a href="#rank">순위 전체</a></header><div class="mv" id="hm-mv"></div></section>
      </div>
      <div class="rep" id="hm-rep" hidden></div>
      <div class="g3">
        <section class="bl"><header><h2>다가오는 일정</h2><span class="muted">한국 시각</span></header><div id="hm-ev"></div></section>
        <section class="bl"><header><h2>증시 뉴스</h2></header><div id="hm-news">${App.skeleton(6)}</div></section>
        <section class="bl"><header><h2>환율, 금리, 해외</h2></header><div class="world" id="hm-world"></div></section>
      </div>`,
    init() {
      ['kr', 'us'].forEach(k => { renderMarket(k); $('mk-' + k).addEventListener('click', e => onMarketClick(k, e)); });
      $('hm-mine').addEventListener('click', e => { if (e.target.closest('[data-act=search]')) App.openSearch(); });
      order(); renderMovers(); renderWorld(); renderEvents(); renderReport(); renderNews();
      const active = () => App.page() === 'home';
      App.on('quotes', () => { order(); if (!active()) return; ['kr', 'us'].forEach(renderMarket); renderMine(); renderWorld(); renderEvents(); loadUni(); });
      App.on('universe', idx => {
        if (!active()) return;
        ['kr', 'us'].forEach(k => { if (C.MARKETS[k].indexes[pick[k]].uni === idx) renderMarket(k); });
        renderMovers();
      });
      setInterval(() => { if (active() && !document.hidden) renderNews(); }, C.REFRESH.news * 1000);
      loadUni();
    },
    show() { ['kr', 'us'].forEach(renderMarket); renderMine(); renderMovers(); renderWorld(); renderEvents(); loadUni(); },
  });
})();
