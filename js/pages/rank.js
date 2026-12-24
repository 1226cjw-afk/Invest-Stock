/* 순위 — 등락·거래·신고가·배당 등 조건별 종목 목록
   조건·시장·거르기 기준은 전부 config.js 의 RANK 에서 만든다 */
(function () {
  const C = window.AppConfig, D = window.AppData, R = C.RANK;
  const { esc, fmt, dir, $ } = App;
  const saved = App.store.get(C.STORAGE.rank, {}) || {};
  const st = {
    mkt: R.markets[saved.mkt] ? saved.mkt : 'kr', uni: 'all',
    scr: R.screens.some(s => s.key === saved.scr) ? saved.scr : 'up',
    small: saved.small !== false, won: !!saved.won, n: R.step,
  };
  let seq = 0, last = null;
  const COLS = ['description', 'close', 'change', 'Value.Traded', 'market_cap_basic', 'logoid', 'relative_volume_10d_calc', 'dividends_yield_current', 'price_earnings_ttm'];
  const EXTRA = {
    relvol: ['평소 대비', v => (v[6] == null ? '–' : v[6].toFixed(1) + '배')],
    div: ['배당수익률', v => (v[7] == null ? '–' : v[7].toFixed(1) + '%')],
    per: ['PER', v => (v[8] == null ? '–' : v[8].toFixed(1) + '배')],
  };
  const scr = () => R.screens.find(s => s.key === st.scr);

  function query() {
    const m = R.markets[st.mkt], s = scr(), u = m.universes.find(x => x[0] === st.uni) || m.universes[0];
    const body = {
      filter: m.filter.concat(s.filter || []), columns: COLS,
      sort: { sortBy: s.sortBy, sortOrder: s.order }, range: [0, st.n],
    };
    if (st.small || s.forceSmall) body.filter = body.filter.concat({ left: 'market_cap_basic', operation: 'egreater', right: m.smallCap });
    if (u[2]) body.symbols = { groups: [{ type: 'index', values: [u[2]] }] };
    return D.scan(m.scan, body);
  }

  async function load(quiet) {
    const my = ++seq, host = $('rk-list');
    if (!quiet) host.innerHTML = App.skeleton(10);
    App.store.set(C.STORAGE.rank, { mkt: st.mkt, scr: st.scr, small: st.small, won: st.won });
    try {
      const j = await query();
      if (my !== seq) return;
      last = { rows: j.data || [], total: j.totalCount || 0, at: new Date() };
      paint();
    } catch (e) {
      if (my !== seq || (quiet && last)) return;
      App.failBox(host, e, () => load());
    }
  }

  function paint() {
    if (!last) return;
    const m = R.markets[st.mkt], s = scr(), ex = s.extra && EXTRA[s.extra], host = $('rk-list');
    const fx = D.quotes.get('FX_IDC:USDKRW'), won = st.won && m.cur === 'USD' && fx;
    const live = D.status(st.mkt).state === 'open';
    $('rk-note').textContent = `${s.help}. ${live ? `장중 시세, ${C.MARKETS[st.mkt].delay}분가량 늦을 수 있음` : '최근 장 마감 기준'}`;
    if (!last.rows.length) { host.innerHTML = '<p class="msg">조건에 맞는 종목이 없습니다. ‘빼기’를 끄거나 다른 조건을 골라 보세요.</p>'; return; }
    App.paint(host, `<table class="tb rk"><thead><tr><th class="c-i">순위</th><th>종목</th><th>현재가</th><th>등락률</th>${ex ? `<th>${ex[0]}</th>` : ''}<th>거래대금</th><th>시가총액</th><th><span class="sr-only">내 종목</span></th></tr></thead>
      <tbody>${last.rows.map((r, i) => {
        const v = r.d, nm = App.name(r.s, v[0]);
        const cv = won ? ((1 + (v[2] || 0) / 100) * (1 + (fx.change || 0) / 100) - 1) * 100 : null;   // 환율 변동까지 반영한 원화 수익률
        return `<tr data-sym="${esc(r.s)}" data-name="${esc(nm)}"><td class="c-i num">${i + 1}</td>
          <th scope="row"><button class="nm">${App.logo(v[5], nm)}<span><b>${esc(nm)}</b><small>${esc(App.ticker(r.s))}</small></span></button></th>
          <td class="num c-p">${fmt.price(v[1], m.cur)}${won ? `<small>${fmt.won(v[1] * fx.close)}</small>` : ''}</td>
          <td class="num c-d ${dir(v[2])}"><b>${fmt.pct(v[2])}</b>${won ? `<small>원화로 ${fmt.pct(cv)}</small>` : ''}</td>
          ${ex ? `<td class="num c-x" data-l="${ex[0]}">${ex[1](v)}</td>` : ''}
          <td class="num c-v" data-l="거래대금">${fmt.money(v[3], m.cur)}</td><td class="num c-c" data-l="시총">${fmt.money(v[4], m.cur)}</td>
          <td class="c-m">${App.starBtn(r.s, nm)}</td></tr>`;
      }).join('')}</tbody></table>
      ${last.total > last.rows.length && st.n < R.max ? `<button class="btn wide" data-act="more">더 보기 (${last.rows.length} / ${Math.min(R.max, last.total)})</button>` : ''}`);
  }

  function controls() {
    const m = R.markets[st.mkt];
    App.seg($('rk-mkt'), Object.entries(R.markets).map(([k, v]) => [k, v.label]), st.mkt, k => { st.mkt = k; st.uni = 'all'; st.n = R.step; controls(); load(); }, '시장');
    App.seg($('rk-uni'), m.universes, st.uni, k => { st.uni = k; st.n = R.step; load(); }, '지수');
    $('rk-scr').innerHTML = R.screens.map(s => `<button data-k="${s.key}" aria-pressed="${s.key === st.scr}">${s.label}</button>`).join('');
    const sm = $('rk-small'); sm.checked = st.small || !!scr().forceSmall; sm.disabled = !!scr().forceSmall;
    $('rk-small-l').textContent = m.smallLabel;
    $('rk-won').checked = st.won; $('rk-won').closest('label').hidden = m.cur !== 'USD';
  }

  App.registerPage({
    id: 'rank', label: '순위', icon: 'rank', order: 30,
    html: `
      <header class="ph"><h1>순위</h1><div id="rk-mkt"></div><div id="rk-uni"></div></header>
      <div class="chips" id="rk-scr" role="group" aria-label="조건"></div>
      <div class="opts"><label><input type="checkbox" id="rk-small"><span id="rk-small-l"></span></label><label><input type="checkbox" id="rk-won"><span>원화로도 보기</span></label></div>
      <p class="note" id="rk-note"></p>
      <div id="rk-list"></div>`,
    init() {
      controls();
      $('rk-scr').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { st.scr = b.dataset.k; st.n = R.step; controls(); load(); } };
      $('rk-small').onchange = e => { st.small = e.target.checked; st.n = R.step; load(); };
      $('rk-won').onchange = e => { st.won = e.target.checked; load(true); };
      $('rk-list').addEventListener('click', e => { if (e.target.closest('[data-act=more]')) { st.n = Math.min(R.max, st.n + R.step); load(true); } });
      setInterval(() => { if (App.page() === 'rank' && !document.hidden && !D.resting() && D.status(st.mkt).state === 'open') load(true); }, 60000);
      load();
    },
    show() { if (last && Date.now() - last.at > 60000) load(true); },
  });
})();
