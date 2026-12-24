/* 지수 — 주요 지수·환율·원자재의 지금 값과 차트 */
(function () {
  const C = window.AppConfig, D = window.AppData;
  const { esc, fmt, dir, $ } = App;
  let cur = C.CHART_GROUPS[0][1][0][0];
  const info = s => { for (const [, l] of C.CHART_GROUPS) { const x = l.find(i => i[0] === s); if (x) return x; } return null; };

  function list() {
    App.paint($('ch-list'), C.CHART_GROUPS.map(([g, l]) => `<h3>${g}</h3><ul>${l.map(([s, n, k]) => {
      const q = D.quotes.get(s);
      return `<li><button data-c="${esc(s)}" aria-pressed="${s === cur}"><span>${esc(n)}</span><span class="num">${q ? fmt.kind(q.close, k) : '–'}</span><b class="num ${dir(q && q.change)}">${fmt.pct(q && q.change)}</b></button></li>`;
    }).join('')}</ul>`).join(''));
  }
  function head() {
    const [s, n, k] = info(cur), q = D.quotes.get(s);
    $('ch-head').innerHTML = `<h2>${esc(n)}</h2>${q ? `<strong class="num">${fmt.kind(q.close, k)}</strong><b class="num ${dir(q.change)}">${fmt.signed(q.change_abs, v => fmt.kind(v, k))} (${fmt.pct(q.change)})</b>
      <span class="ch-perf">${[['1주', 'Perf.W'], ['1개월', 'Perf.1M'], ['올해', 'Perf.YTD']].map(([l, c]) => `<span>${l} <b class="num ${dir(q[c])}">${fmt.pct(q[c], 1)}</b></span>`).join('')}</span>` : ''}
      <button class="btn quiet" data-sym="${esc(s)}">자세히</button>`;
  }
  const draw = () => App.chart('ch-box', cur, { tools: innerWidth > 1100 });

  App.registerPage({
    id: 'chart', label: '지수', icon: 'chart', order: 50,
    html: `<h1 class="sr-only">지수</h1><div class="ch"><div class="ch-list" id="ch-list"></div><div class="ch-main"><div class="ch-head" id="ch-head"></div><div class="ch-box" id="ch-box"></div></div></div>`,
    init() {
      $('ch-list').addEventListener('click', e => {
        const b = e.target.closest('[data-c]');
        if (!b) return;
        cur = b.dataset.c; list(); head(); draw();
        if (innerWidth < 900) window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      App.on('quotes', () => { if (App.page() === 'chart') { list(); head(); } });
      App.on('theme', () => { if ($('ch-box').children.length) draw(); });
      draw();
    },
    show() { list(); head(); },
  });
})();
