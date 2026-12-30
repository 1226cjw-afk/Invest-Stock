/* ═══════════════════════════════════════════════════════════
   INVST://STOCK — 종목 창 · 종목 검색 · 목록 창
   어느 화면에서든 App.openSymbol(심볼, 이름) / App.openSearch() 로 연다
═══════════════════════════════════════════════════════════ */
(function () {
  const C = window.AppConfig, D = window.AppData;
  const { esc, fmt, dir, icon } = App;

  const delayText = mode => {
    const m = String(mode || '').match(/delayed_streaming_(\d+)/);
    return m ? `${Math.round(m[1] / 60)}분 늦은 시세` : (mode === 'streaming' ? '실시간 시세' : '');
  };
  const EX = { KRX: '한국거래소', NASDAQ: '나스닥', NYSE: '뉴욕증권거래소', AMEX: '뉴욕 아멕스', CBOE: '시카고 Cboe' };

  /* ── 종목 창 ─────────────────────────────────────── */
  App.openSymbol = function (sym, nameHint, opt = {}) {
    let nm = App.name(sym, '') === App.ticker(sym) ? (nameHint || App.ticker(sym)) : App.name(sym, '');
    const isIdx = !!App.kindOf(sym);
    const ex = EX[sym.split(':')[0]];
    const sub = isIdx ? '' : App.isKR(sym) ? `${App.sub(sym)} ${App.ticker(sym)}` : `${App.ticker(sym)}${ex ? ' ' + ex : ''}`;   // 코드는 여기(종목 창)에서만 보인다
    let url;
    try { const u = new URL(location.href); u.searchParams.set('sym', sym); url = u.href.replace(/%3A/g, ':'); } catch (e) { /* 주소 없이 연다 */ }
    const el = App.openDialog({
      cls: 'dlg-sym', label: nm, url, noPush: opt.noPush, onClose: () => clearInterval(timer),
      html: `
        <header class="ds-h">
          <div class="ds-id" id="ds-id"><span class="ds-nm"><b>${esc(nm)}</b><small>${esc(sub)}</small></span></div>
          <div class="ds-star">${App.starBtn(sym, nm)}</div>
          <button class="ib" data-close aria-label="닫기">${icon('close')}</button>
        </header>
        <div class="ds-b">
          <div class="ds-main">
            <div class="ds-price" id="ds-price">${App.skeleton(1)}</div>
            <div class="ds-chart" id="ds-chart"></div>
            <nav class="ds-links" id="ds-links" aria-label="더 알아보기"></nav>
          </div>
          <div class="ds-side" id="ds-side">${App.skeleton(6)}</div>
        </div>`,
    });
    const q$ = s => el.querySelector(s);
    App.chart(q$('#ds-chart'), sym);

    let iv = '1D', last = null, shown = null;
    async function load(first) {
      try {
        const q = await D.detail(sym);
        if (!el.isConnected) return;
        last = q;
        nm = App.name(sym, q.description);
        paint(D.overlay(sym, q), first);
        if (first) live();
      } catch (e) {
        if (!el.isConnected || !first) return;
        q$('#ds-price').innerHTML = '';
        App.failBox(q$('#ds-side'), e, () => { q$('#ds-side').innerHTML = App.skeleton(6); load(true); });
      }
    }
    /* 국내 종목 현재가만 다시 받아 얹는다. 중계가 끊겼으면 원래 값과 '20분 늦은 시세' 표시로 돌아간다 */
    async function live() {
      const ok = await D.loadLive([sym]);
      if (!last || !el.isConnected) return;
      const q = D.overlay(sym, last);
      if (ok || (shown && shown.update_mode !== q.update_mode)) paint(q, false);
    }
    function paint(q, first) {
      shown = q;
      const cur = App.curOf(sym, q.currency), P = v => App.priceText(sym, v, cur), d = dir(q.change);
      if (first) {
        el.setAttribute('aria-label', nm);
        q$('#ds-id').innerHTML = `${App.logo(q.logoid, nm)}<span class="ds-nm"><b>${esc(nm)}</b><small>${esc(sub)}</small></span>`;
        q$('.ds-star').innerHTML = App.starBtn(sym, nm);
        links(q);
      }
      const fx = D.quotes.get('FX_IDC:USDKRW');
      const won = !isIdx && cur === 'USD' && fx && q.close != null ? `<span class="ds-won">약 ${fmt.won(q.close * fx.close)}</span>` : '';
      q$('#ds-price').innerHTML = `
        <strong class="num">${P(q.close)}</strong>
        <span class="chg num ${d}">${fmt.signed(q.change_abs, v => P(v))} (${fmt.pct(q.change)})</span>${won}
        <span class="ds-delay">${esc(delayText(q.update_mode))}</span>`;
      side(q, cur, P);
    }
    function side(q, cur, P) {
      const t = q.ta.find(x => x.key === iv) || {}, L = App.taLevel(t.all);
      const hasTa = q.ta.some(x => x.all != null);
      const row = (k, v, help) => (v == null || v === '–' ? '' : `<div><dt>${help ? `<button data-help="${esc(help)}" title="${esc(help)}">${k}</button>` : k}</dt><dd class="num">${v}</dd></div>`);
      const perf = [['1주', q['Perf.W']], ['1개월', q['Perf.1M']], ['3개월', q['Perf.3M']], ['올해', q['Perf.YTD']], ['1년', q['Perf.Y']]];
      const hi = q.price_52_week_high, lo = q.price_52_week_low;
      const off = hi && q.close != null ? (q.close / hi - 1) * 100 : null;
      const ma = [['20일', q.SMA20], ['60일', q.SMA60], ['200일', q.SMA200]].filter(x => x[1] != null);
      const rsi = q.RSI == null ? '' : `${q.RSI.toFixed(0)} <em>${q.RSI >= 70 ? '많이 올라 과열' : q.RSI <= 30 ? '많이 내려 침체' : '보통'}</em>`;
      const rv = q.relative_volume_10d_calc;
      const ern = q.earnings_release_next_date ? App.dayText(App.zoned('Asia/Seoul', new Date(q.earnings_release_next_date * 1000)).ymd) : null;
      const pos = el.querySelector('#ds-side').scrollTop;
      q$('#ds-side').innerHTML = `
        <section>
          <h3>기간별 수익률</h3>
          <div class="perf">${perf.map(([l, v]) => `<div><span>${l}</span><b class="num ${dir(v)}">${fmt.pct(v, 1)}</b></div>`).join('')}</div>
        </section>
        ${hi && lo ? `<section>
          <h3>최근 1년 가격 범위</h3>
          <div class="r52">${App.rangeBar(lo, hi, q.close)}<div class="r52-l num"><span>최저 ${P(lo)}</span><span>최고 ${P(hi)}</span></div></div>
          <p class="say">${off > -0.05 ? '지금 1년 중 가장 높은 가격입니다.' : `1년 최고가보다 ${group1(-off)}% 낮습니다.`}</p>
        </section>` : ''}
        ${hasTa ? `<section>
          <h3>매매 신호</h3>
          <p class="ta-now"><b class="${L.cls}">${L.label}</b> <span>이동평균 ${App.taLevel(t.ma).label}, 보조지표 ${App.taLevel(t.osc).label}</span></p>
          ${App.taScale(t.all)}
          <div class="ta-iv" role="group" aria-label="신호 기준 기간">${q.ta.map(x => `<button data-iv="${x.key}" aria-pressed="${x.key === iv}"><span>${x.label}</span>${App.sig(x.all, x.label)}</button>`).join('')}</div>
          <p class="say">차트 지표를 기계적으로 합산한 값입니다. 매매 권유가 아닙니다.</p>
        </section>` : ''}
        <section>
          <h3>${isIdx ? '오늘 움직임' : '종목 정보'}</h3>
          <dl class="facts">
            ${row('시가', q.open == null ? null : P(q.open))}
            ${row('오늘 최고', q.high == null ? null : P(q.high))}
            ${row('오늘 최저', q.low == null ? null : P(q.low))}
            ${isIdx ? '' : row('거래량', q.volume ? `${fmt.count(q.volume)}${rv ? ` <em>평소의 ${rv.toFixed(1)}배</em>` : ''}` : null)}
            ${isIdx ? '' : row('거래대금', q['Value.Traded'] ? fmt.money(q['Value.Traded'], cur) : null)}
            ${isIdx ? '' : row('시가총액', q.market_cap_basic ? fmt.money(q.market_cap_basic, cur) : null, '회사 전체의 가격 (주가 × 주식 수)')}
            ${row('PER', q.price_earnings_ttm ? `${group1(q.price_earnings_ttm)}배` : null, '주가가 1년 순이익의 몇 배인지. 낮을수록 이익 대비 쌉니다')}
            ${row('PBR', q.price_book_fq ? `${group1(q.price_book_fq)}배` : null, '주가가 회사 순자산의 몇 배인지')}
            ${row('배당수익률', q.dividends_yield_current ? group1(q.dividends_yield_current) + '%' : null, '지금 가격에 샀을 때 1년 배당이 몇 %인지')}
            ${row('과열도(RSI)', rsi || null, '70 이상이면 단기 과열, 30 이하면 단기 침체로 봅니다')}
            ${row('다음 실적 발표', ern)}
            ${isIdx ? '' : row('업종', q.sector ? esc(C.SECTOR.ko[q.sector] || q.sector) : null)}
          </dl>
          ${ma.length ? `<ul class="ma">${ma.map(([l, v]) => { const g = (q.close / v - 1) * 100; return `<li>${l} 평균보다 <b class="${dir(g)}">${group1(Math.abs(g))}% ${g >= 0 ? '위' : '아래'}</b></li>`; }).join('')}</ul>` : ''}
        </section>`;
      q$('#ds-side').scrollTop = pos;
      q$('#ds-side').querySelectorAll('[data-help]').forEach(b => { b.onclick = () => App.toast(b.dataset.help, { label: '확인', fn() {} }); });
      q$('#ds-side').querySelectorAll('[data-iv]').forEach(b => { b.onclick = () => { iv = b.dataset.iv; side(shown, cur, P); const n = q$(`[data-iv="${iv}"]`); if (n) n.focus(); }; });
    }
    function links(q) {
      const nv = App.isKR(sym) ? App.naverCode(sym) : null;
      const out = [[`https://search.naver.com/search.naver?where=news&query=${encodeURIComponent(nm.replace(/\s*\(.*?\)/g, '') + (isIdx ? '' : ' 주가'))}`, '한국어 뉴스 찾기']];
      if (nv && nv.path === 'stock') out.push([`https://m.stock.naver.com/domestic/stock/${nv.code}/total`, '네이버 증권'], [`https://m.stock.naver.com/domestic/stock/${nv.code}/notice`, '공시']);
      else if (!nv && !isIdx) out.push([`https://www.tradingview.com/symbols/${encodeURIComponent(sym.replace(':', '-'))}/`, 'TradingView (영어)']);
      q$('#ds-links').innerHTML = out.map(([u, l]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${l}${icon('out')}</a>`).join('');
    }
    load(true);
    /* 현재가는 10초마다(장중 국내 종목), 나머지 지표는 30초마다 */
    let n = 0;
    const timer = setInterval(() => {
      if (document.hidden) return;
      if (++n % Math.round(C.REFRESH.quotes / C.REFRESH.live) === 0) { if (!D.resting()) load(false); }
      live();
    }, C.REFRESH.live * 1000);
  };
  const group1 = v => v.toLocaleString('ko-KR', { maximumFractionDigits: 1 });
  App.openSymbolModal = App.openSymbol;     // 예전 이름

  /* 화면 어디서든 data-sym 이 붙은 것을 누르면 종목 창 */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-sym]');
    if (!t || t.closest('.tm') || e.target.closest('[data-star],[data-act]')) return;
    e.preventDefault();
    App.openSymbol(t.dataset.sym, t.dataset.name || '');
  });

  /* ── 종목 한 줄 (목록 창·검색 결과 공용) ─────────── */
  App.symRow = (x, extra) => `
    <li><button class="sr" data-sym="${esc(x.sym)}" data-name="${esc(x.name)}">
      <span class="sr-n"><b>${esc(x.name)}</b><small>${esc(App.sub(x.sym))}</small></span>
      ${extra ? `<span class="sr-x num">${extra}</span>` : ''}
      <span class="num ${dir(x.chg)}">${fmt.pct(x.chg)}</span></button>${App.starBtn(x.sym, x.name)}</li>`;

  /* 분포 막대를 눌렀을 때처럼 "이 종목들"을 보여주는 창 */
  App.openList = function (title, note, list, cur) {
    const max = 100;
    App.openDialog({
      cls: 'dlg-list', label: title,
      html: `<header class="dl-h"><div><h2>${esc(title)}</h2><p>${esc(note)}</p></div><button class="ib" data-close aria-label="닫기">${icon('close')}</button></header>
        <ul class="srs">${list.slice(0, max).map(x => App.symRow(x, App.fmt.price(x.close, cur))).join('') || '<li class="msg">해당하는 종목이 없습니다.</li>'}</ul>
        ${list.length > max ? `<p class="say">시가총액이 큰 ${max}개만 보여줍니다. 전체 ${list.length.toLocaleString()}개.</p>` : ''}`,
    });
  };

  /* ── 검색 창 ─────────────────────────────────────── */
  App.openSearch = function () {
    const el = App.openDialog({
      cls: 'dlg-search', label: '종목 검색',
      html: `
        <div class="sb">${icon('search')}<input id="s-in" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false"
          placeholder="종목 이름이나 코드" aria-label="종목 이름이나 코드" aria-controls="s-out"><button class="ib" data-close aria-label="닫기">${icon('close')}</button></div>
        <div id="s-out"></div>`,
    });
    const inp = el.querySelector('#s-in'), out = el.querySelector('#s-out');
    let seq = 0, timer = null;
    const quiet = () => {
      const mine = App.watch.list().map(s => { const q = D.quotes.get(s); return { sym: s, name: App.name(s, q && q.description), chg: q && q.change }; });
      out.innerHTML = (mine.length ? `<h3>내 종목</h3><ul class="srs">${mine.map(x => App.symRow(x)).join('')}</ul>` : '')
        + '<p class="say">국내는 이름이나 코드(삼성전자, 005930), 미국은 한글 이름이나 티커(엔비디아, NVDA), ETF는 상품명(KODEX, SOXL)으로 찾습니다.</p>';
    };
    const paint = (list, state) => {
      out.innerHTML = (list.length ? `<ul class="srs">${list.map(x => App.symRow(x)).join('')}</ul>` : '') + (state || '');
    };
    inp.addEventListener('input', () => {
      const text = inp.value.trim(), my = ++seq;
      clearTimeout(timer);
      if (!text) { quiet(); return; }
      const local = D.searchLocal(text);
      paint(local, '<p class="say">더 찾는 중…</p>');
      timer = setTimeout(async () => {
        let remote = [], err = null;
        try { remote = await D.searchRemote(text); } catch (e) { err = e; }
        if (my !== seq || !el.isConnected) return;
        /* 티커가 정확히 맞은 결과가 있으면 그것부터, 아니면 즉시 찾은 결과부터 */
        const exact = remote.length && App.ticker(remote[0].sym).toLowerCase() === text.toLowerCase();
        const seen = new Set(), all = (exact ? remote.concat(local) : local.concat(remote)).filter(x => !seen.has(x.sym) && seen.add(x.sym)).slice(0, 20);
        paint(all, err ? `<p class="say">${esc(err.message)}</p>` : all.length ? '' : `<p class="msg">‘${esc(text)}’ 종목을 찾지 못했습니다. 미국 종목은 티커(예: KO)로 찾으면 정확합니다.</p>`);
      }, 260);
    });
    /* ↑↓ 로 고르고 Enter 로 연다 */
    el.addEventListener('keydown', e => {
      const items = [...out.querySelectorAll('.sr')], i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); items[Math.min(i + 1, items.length - 1)].focus(); }
      else if (e.key === 'ArrowUp' && i >= 0) { e.preventDefault(); (i ? items[i - 1] : inp).focus(); }
      else if (e.key === 'Enter' && e.target === inp && items.length && !e.isComposing) { e.preventDefault(); items[0].click(); }
    });
    quiet();
    inp.focus();
    /* 국내 전 종목 이름을 미리 받아 두면 첫 글자부터 바로 찾아진다 */
    Object.values(C.MARKETS).forEach(m => m.indexes.forEach(x => D.universe(x.uni)));
  };
})();
