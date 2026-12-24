/* 업종 — 왼쪽은 업종별 평균 등락, 오른쪽은 종목 지도(면적 = 시가총액)
   국내·미국 모두 같은 자체 지도라 색 뜻이 같다(빨강 = 상승). 주소: #sector/kr · #sector/us/<업종> */
(function () {
  const C = window.AppConfig, D = window.AppData, S = C.SECTOR;
  const { esc, fmt, dir, icon, $ } = App;
  const st = { mkt: 'kr', idx: { kr: S.markets.kr[0][0], us: S.markets.us[0][0] }, per: 'chg', sec: null };
  let map = null;
  const per = () => S.periods.find(p => p[0] === st.per);

  function controls() {
    App.seg($('sc-mkt'), [['kr', '국내'], ['us', '미국']], st.mkt, k => App.show('sector/' + k), '시장');
    App.seg($('sc-idx'), S.markets[st.mkt], st.idx[st.mkt], k => { st.idx[st.mkt] = k; st.sec = null; render(); load(); }, '지수');
    App.seg($('sc-per'), S.periods.map(p => [p[0], p[1]]), st.per, k => { st.per = k; render(true); }, '기간');
  }
  async function load() {
    const idx = st.idx[st.mkt];
    await D.universe(idx);
  }
  function render(keep) {
    const e = D.peek(st.idx[st.mkt]) || {}, host = $('sc-map'), side = $('sc-side');
    if (!e.rows) {
      $('sc-head').innerHTML = '';
      side.innerHTML = App.skeleton(12);
      if (e.err && !e.busy) App.failBox(host, e.err, () => { D.universe(st.idx[st.mkt], 0); host.innerHTML = '<p class="msg">불러오는 중…</p>'; });
      else host.innerHTML = '<p class="msg">불러오는 중…</p>';
      return;
    }
    const [key, label, max] = per();
    const all = D.sectors(e.rows, key).sort((a, b) => b.avg - a.avg);
    const lim = Math.max(1, ...all.map(g => Math.abs(g.avg)));
    if (st.sec && !all.some(g => g.id === st.sec)) st.sec = null;
    const r1 = v => Math.round(v * 10) / 10;   // 표시 자릿수(0.1%)에서 0이면 색도 0으로
    App.paint(side, `<p class="sl-h"><span>업종</span><span>평균 등락</span><span>오른 종목</span></p><ul class="sl">${all.map(g => `<li><button data-id="${esc(g.id)}" aria-pressed="${g.id === st.sec}" title="오른 종목 ${g.up}개, 내린 종목 ${g.dn}개">
      <span class="sl-n">${esc(g.name)}</span>${App.divBar(g.avg, lim)}<b class="num ${dir(r1(g.avg))}">${fmt.pct(r1(g.avg), 1)}</b><small class="num">${g.up}/${g.n}</small></button></li>`).join('')}</ul>`);
    /* 지도: 전체는 시총 상위만, 업종 하나를 고르면 그 업종 전부 */
    const g = all.find(x => x.id === st.sec);
    const top = new Set(e.rows.slice(0, S.maxTiles).map(x => x.sym));
    const groups = g ? [g] : all.map(x => { const rows = x.rows.filter(r => top.has(r.sym)); return { ...x, rows, cap: rows.reduce((s, r) => s + r.cap, 0) }; }).filter(x => x.rows.length).sort((a, b) => b.cap - a.cap);
    $('sc-head').innerHTML = g
      ? `<button class="btn quiet" data-all>전체 업종</button><b>${esc(g.name)}</b><span class="num ${dir(g.avg)}">${fmt.pct(g.avg)}</span><span class="muted">${label} 기준 오른 종목 ${g.up}개, 내린 종목 ${g.dn}개</span>`
      : `<span class="muted">크기는 시가총액, 색은 ${label} 등락률입니다.</span>`;
    $('sc-legend').innerHTML = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((t, i) => `<i style="background:${App.heat(t * max, max)}">${i % 3 === 0 ? fmt.pct(t * max, 0) : ''}</i>`).join('');
    if (host.querySelector('.msg')) host.innerHTML = '';
    map.set(groups, key, max, keep);
  }

  App.registerPage({
    id: 'sector', label: '업종', icon: 'map', order: 40,
    html: `
      <header class="ph"><h1>업종</h1><div id="sc-mkt"></div><div id="sc-idx"></div><div id="sc-per"></div></header>
      <div class="sc">
        <div class="sc-side" id="sc-side"></div>
        <div class="sc-main">
          <div class="sc-head" id="sc-head"></div>
          <div class="sc-map" id="sc-map"></div>
          <div class="sc-foot"><div class="legend num" id="sc-legend" aria-label="색 기준"></div>
            <div class="zoom"><button class="ib" data-z="1.5" aria-label="지도 확대">${icon('plus')}</button><button class="ib" data-z="0.667" aria-label="지도 축소">${icon('minus')}</button><button class="btn quiet" data-z="0">원래 크기</button></div></div>
        </div>
      </div>`,
    init() {
      map = App.treemap($('sc-map'), {
        onPick: sym => { const x = (D.peek(st.idx[st.mkt]).rows || []).find(r => r.sym === sym); App.openSymbol(sym, x && x.name); },
      });
      $('sc-side').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) { st.sec = st.sec === b.dataset.id ? null : b.dataset.id; render(); if (innerWidth < 900) $('sc-head').scrollIntoView({ block: 'start', behavior: 'smooth' }); } });
      $('sc-head').addEventListener('click', e => { if (e.target.closest('[data-all]')) { st.sec = null; render(); } });
      document.querySelectorAll('[data-z]').forEach(b => { b.onclick = () => (+b.dataset.z ? map.zoom(+b.dataset.z) : map.reset()); });
      App.on('universe', idx => { if (App.page() === 'sector' && idx === st.idx[st.mkt]) render(true); });
      App.on('quotes', () => { if (App.page() === 'sector') load(); });
    },
    show(arg) {
      const [m, sec] = (arg || '').split('/');
      if (S.markets[m]) st.mkt = m;
      if (m) st.sec = sec || null;
      controls(); render(); load();
    },
  });
})();
