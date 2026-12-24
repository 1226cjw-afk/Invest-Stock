/* 화면 위 지수 띠 · 검색 버튼 · 연결 끊김 안내 — 모든 화면에서 보인다 */
(function () {
  const C = window.AppConfig, D = window.AppData;
  const { esc, fmt, dir, $ } = App;

  function render() {
    App.paint($('strip'), C.STRIP.map(x => {
      const q = D.quotes.get(x.sym);
      return `<button data-sym="${esc(x.sym)}" data-name="${esc(x.label)}"><span>${esc(x.label)}</span><strong class="num">${q ? fmt.kind(q.close, x.kind) : '–'}</strong><b class="num ${dir(q && q.change)}">${q ? fmt.pct(q.change) : ''}</b></button>`;
    }).join(''));
    const { at, err } = D.state(), box = $('netfail');
    box.hidden = !err;
    if (err) {
      box.innerHTML = `<span>${at ? '시세 갱신이 멈췄습니다. 마지막으로 받은 값을 보여주고 있습니다.' : '시세를 받지 못했습니다.'} ${esc(err.message)}</span><button class="btn">다시 시도</button>`;
      box.querySelector('button').onclick = () => D.loadQuotes();
    }
  }
  App.on('quotes', render);
  render();
  $('find').onclick = () => App.openSearch();
})();
