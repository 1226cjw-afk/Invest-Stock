/* 내 종목 — 관심·보유 종목의 시세, 기간별 매매 신호, 평가손익
   저장은 이 브라우저(localStorage)에만 된다. 다른 기기로는 '옮기기' 링크로 복사한다. */
(function () {
  const C = window.AppConfig, D = window.AppData;
  const { esc, fmt, dir, icon, $ } = App;
  let sort = 'mine';
  const SORTS = [['mine', '담은 순서'], ['up', '많이 오른 순'], ['down', '많이 내린 순'], ['near', '1년 최저에 가까운 순']];

  const pos52 = q => (q && q.price_52_week_high > q.price_52_week_low ? (q.close - q.price_52_week_low) / (q.price_52_week_high - q.price_52_week_low) : 9);
  function sorted() {
    const l = App.watch.list(), g = s => D.quotes.get(s);
    if (sort === 'mine') return l;
    const v = { up: s => -((g(s) || {}).change ?? -999), down: s => (g(s) || {}).change ?? 999, near: s => pos52(g(s)) }[sort];
    return l.slice().sort((a, b) => v(a) - v(b));
  }

  /* 보유 종목 합계 — 달러 종목은 지금 환율로 원화 환산 */
  function totals(hold) {
    const fx = D.quotes.get('FX_IDC:USDKRW');
    let cost = 0, val = 0, day = 0, n = 0, miss = 0;
    App.watch.list().forEach(s => {
      const h = hold[s], q = D.quotes.get(s);
      if (!h) return;
      const cur = q && App.curOf(s, q.currency), rate = cur === 'KRW' ? 1 : cur === 'USD' && fx ? fx.close : null;
      if (!q || q.close == null || !rate) { miss++; return; }
      n++; cost += h.qty * h.avg * rate; val += h.qty * q.close * rate; day += h.qty * (q.change_abs || 0) * rate;
    });
    return { n, miss, cost, val, gain: val - cost, pct: cost ? (val / cost - 1) * 100 : 0, day, dayPct: val - day ? day / (val - day) * 100 : 0 };
  }

  function render() {
    const host = $('my-list');
    if (!host) return;
    const list = sorted(), hold = App.watch.holdings(), T = totals(hold);
    $('my-sum').innerHTML = T.n ? `
      <div><span>평가금액</span><strong class="num">${fmt.won(T.val)}</strong></div>
      <div><span>평가손익</span><strong class="num ${dir(T.gain)}">${fmt.signed(T.gain, fmt.won)}</strong><b class="num ${dir(T.pct)}">${fmt.pct(T.pct)}</b></div>
      <div><span>오늘 변동</span><strong class="num ${dir(T.day)}">${fmt.signed(T.day, fmt.won)}</strong><b class="num ${dir(T.dayPct)}">${fmt.pct(T.dayPct)}</b></div>
      <p class="say">달러 종목은 매수가까지 지금 환율로 바꿔 계산하므로 환차익은 들어 있지 않습니다. 세금과 수수료도 빠져 있습니다.${T.miss ? ` 시세를 못 받은 ${T.miss}개는 제외했습니다.` : ''}</p>` : '';
    $('my-sum').hidden = !T.n;
    $('my-n').textContent = list.length ? `${list.length}개` : '';
    if (!list.length) {
      host.innerHTML = '<div class="msg"><p>아직 담은 종목이 없습니다. 종목을 찾아 별표를 누르면 여기에 모입니다.</p><button class="btn" data-act="search">종목 찾기</button></div>';
      return;
    }
    App.paint(host, `<table class="tb my"><thead><tr><th>종목</th><th>현재가</th><th>오늘</th><th>1주</th><th>1개월</th><th>1년 범위</th>
      <th>신호: 1시간</th><th>하루</th><th>1주</th><th>1달</th><th>내 손익</th><th><span class="sr-only">관리</span></th></tr></thead><tbody>${list.map(s => row(s, hold[s])).join('')}</tbody></table>`);
  }
  function row(s, h) {
    const q = D.quotes.get(s) || {}, nm = App.name(s, q.description), cur = App.curOf(s, q.currency);
    const known = q.close != null;
    let pl = `<button class="lnk" data-act="hold" data-s="${esc(s)}">매수가 입력</button>`;
    if (h) {
      const g = known ? (q.close / h.avg - 1) * 100 : null;
      pl = `<button class="lnk pl" data-act="hold" data-s="${esc(s)}" title="매수가 고치기"><b class="num ${dir(g)}">${fmt.pct(g, 1)}</b><small class="num">${known ? fmt.signed((q.close - h.avg) * h.qty, v => fmt.price(v, cur)) : '–'}</small></button>`;
    }
    const sg = (k, l) => `<td class="c-sg" data-l="${l}">${App.sig(q[k], l)}</td>`;
    return `<tr data-sym="${esc(s)}" data-name="${esc(nm)}">
      <th scope="row"><button class="nm">${App.logo(q.logoid, nm)}<span><b>${esc(nm)}</b><small>${esc(App.ticker(s))}</small></span></button></th>
      <td class="num c-p">${known ? App.priceText(s, q.close, q.currency) : D.state().at || D.state().err ? '시세 없음' : '…'}</td>
      <td class="num c-d ${dir(q.change)}"><b>${fmt.pct(q.change)}</b></td>
      <td class="num c-w ${dir(q['Perf.W'])}">${fmt.pct(q['Perf.W'], 1)}</td>
      <td class="num c-w ${dir(q['Perf.1M'])}">${fmt.pct(q['Perf.1M'], 1)}</td>
      <td class="c-r">${App.rangeBar(q.price_52_week_low, q.price_52_week_high, q.close)}</td>
      ${sg('Recommend.All|60', '1시간')}${sg('Recommend.All', '하루')}${sg('Recommend.All|1W', '1주')}${sg('Recommend.All|1M', '1달')}
      <td class="c-pl">${pl}</td>
      <td class="c-m">${sort === 'mine' ? `<button class="ib sm" data-act="up" data-s="${esc(s)}" aria-label="${esc(nm)} 위로">${icon('up')}</button><button class="ib sm" data-act="down" data-s="${esc(s)}" aria-label="${esc(nm)} 아래로">${icon('down')}</button>` : ''}${App.starBtn(s, nm)}</td>
    </tr>`;
  }

  /* ── 매수가 입력 ─────────────────────────────────── */
  function editHold(s) {
    const q = D.quotes.get(s) || {}, nm = App.name(s, q.description), h = App.watch.holdings()[s], won = App.curOf(s, q.currency) === 'KRW';
    const el = App.openDialog({
      cls: 'dlg-form', label: nm + ' 매수 정보',
      html: `<form novalidate><header class="dl-h"><div><h2>${esc(nm)}</h2><p>이 브라우저에만 저장되고 어디에도 전송되지 않습니다.</p></div><button type="button" class="ib" data-close aria-label="닫기">${icon('close')}</button></header>
        <label>평균 매수가 (${won ? '원' : '달러'})<input name="avg" inputmode="decimal" autocomplete="off" value="${h ? h.avg : ''}" placeholder="${won ? '예: 72000' : '예: 135.5'}"></label>
        <label>보유 수량 (주)<input name="qty" inputmode="decimal" autocomplete="off" value="${h ? h.qty : ''}" placeholder="예: 10"></label>
        <p class="err" role="alert" hidden></p>
        <footer>${h ? '<button type="button" class="btn quiet" data-del>매수 정보 지우기</button>' : ''}<button class="btn main">저장</button></footer></form>`,
    });
    const f = el.querySelector('form');
    f.avg.focus();
    f.onsubmit = e => {
      e.preventDefault();
      const n = v => Number(String(v).replace(/[,\s원$]/g, '')), avg = n(f.avg.value), qty = n(f.qty.value);
      if (!(avg > 0) || !(qty > 0) || !isFinite(avg * qty)) {
        const p = el.querySelector('.err'); p.textContent = '매수가와 수량을 0보다 큰 숫자로 입력하세요.'; p.hidden = false; (avg > 0 ? f.qty : f.avg).focus(); return;
      }
      App.watch.hold(s, { avg, qty }); App.closeDialog();
    };
    const del = el.querySelector('[data-del]');
    if (del) del.onclick = () => { App.watch.hold(s, null); App.closeDialog(); };
  }

  /* ── 다른 기기로 옮기기 ──────────────────────────────
     내용은 주소의 # 뒤에 담는다 → 서버로 전송되지 않는 부분이라 링크를 받은 브라우저만 읽는다 */
  const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const dec = t => JSON.parse(decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/')))));
  function readCode(text) {
    const m = String(text).match(/import=([\w-]+)/) || String(text).trim().match(/^([\w-]{8,})$/);
    if (!m) return null;
    try {
      const o = dec(m[1]);
      const w = (Array.isArray(o.w) ? o.w : []).filter(s => typeof s === 'string' && App.watch.valid(s)).slice(0, 200), h = {};
      w.forEach(s => { const x = o.h && o.h[s]; if (Array.isArray(x) && x[0] > 0 && x[1] > 0) h[s] = { qty: +x[0], avg: +x[1] }; });
      return w.length ? { w, h } : null;
    } catch (e) { return null; }
  }
  function transfer() {
    const hold = App.watch.holdings(), w = App.watch.list(), h = {};
    w.forEach(s => { if (hold[s]) h[s] = [hold[s].qty, hold[s].avg]; });
    const base = location.protocol === 'file:' ? 'https://1226cjw-afk.github.io/Invest-Stock/' : location.origin + location.pathname;
    const link = `${base}#import=${enc({ w, h })}`;
    const el = App.openDialog({
      cls: 'dlg-form', label: '다른 기기로 옮기기',
      html: `<header class="dl-h"><div><h2>다른 기기로 옮기기</h2><p>내 종목은 기기마다 따로 저장됩니다. 링크를 복사해 카카오톡 ‘나와의 채팅’으로 보낸 뒤 폰에서 여세요.</p></div><button class="ib" data-close aria-label="닫기">${icon('close')}</button></header>
        <label>내보내기 링크 (${w.length}개)<input readonly value="${esc(link)}"></label>
        ${Object.keys(h).length ? '<p class="say">링크에 매수가와 수량이 들어 있으니 다른 사람에게 보내지 마세요.</p>' : ''}
        <button class="btn main" data-copy>링크 복사</button>
        <label>다른 기기에서 복사한 링크 가져오기<input data-in placeholder="링크를 붙여넣으세요" autocomplete="off"></label>
        <p class="err" role="alert" hidden></p>
        <button class="btn" data-take>가져오기</button>`,
    });
    const out = el.querySelector('input[readonly]');
    out.onfocus = () => out.select();
    el.querySelector('[data-copy]').onclick = async () => {
      try { await navigator.clipboard.writeText(link); App.toast('링크를 복사했습니다'); }
      catch (e) { out.focus(); out.select(); App.toast('선택된 링크를 직접 복사하세요'); }
    };
    el.querySelector('[data-take]').onclick = () => {
      const v = readCode(el.querySelector('[data-in]').value), p = el.querySelector('.err');
      if (!v) { p.textContent = '내 종목 링크가 아닙니다. 복사한 링크 전체를 붙여넣으세요.'; p.hidden = false; return; }
      apply(v, true); App.closeDialog();
    };
  }
  function apply(v, merge) {
    const w = merge ? [...new Set(App.watch.list().concat(v.w))] : v.w;
    const h = merge ? { ...App.watch.holdings(), ...v.h } : v.h;
    App.store.set(C.STORAGE.holdings, h);
    App.watch.save(w);
    App.toast(`${v.w.length}개 종목을 가져왔습니다`);
  }
  /* 링크로 열렸을 때 — 원래 있던 종목은 지우지 않고 물어본 뒤 합친다 */
  App.checkImport = function () {
    if (!/^#import=/.test(location.hash)) return;
    const v = readCode(location.hash);
    try { history.replaceState(null, '', location.pathname + '#mine'); } catch (e) { location.hash = 'mine'; }
    App.route();
    if (!v) { App.toast('링크가 잘렸거나 올바르지 않습니다'); return; }
    const el = App.openDialog({
      cls: 'dlg-form', label: '내 종목 가져오기',
      html: `<header class="dl-h"><div><h2>${v.w.length}개 종목을 가져올까요?</h2><p>${esc(v.w.slice(0, 6).map(s => App.name(s, '')).join(', '))}${v.w.length > 6 ? ' 등' : ''}</p></div><button class="ib" data-close aria-label="닫기">${icon('close')}</button></header>
        <footer><button class="btn quiet" data-m="0">이 목록으로 바꾸기</button><button class="btn main" data-m="1">지금 목록에 더하기</button></footer>`,
    });
    el.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { apply(v, b.dataset.m === '1'); App.closeDialog(); }; });
  };

  App.registerPage({
    id: 'mine', label: '내 종목', icon: 'star', order: 20,
    html: `
      <header class="ph"><h1>내 종목 <span class="num muted" id="my-n"></span></h1>
        <select id="my-sort" aria-label="정렬">${SORTS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
        <button class="btn quiet" id="my-move">기기 간 옮기기</button><button class="btn main" id="my-add">종목 추가</button></header>
      <div class="sum" id="my-sum" hidden></div>
      <div id="my-list">${App.skeleton(6)}</div>`,
    init() {
      $('my-sort').onchange = e => { sort = e.target.value; render(); };
      $('my-add').onclick = () => App.openSearch();
      $('my-move').onclick = transfer;
      $('my-list').addEventListener('click', e => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        if (b.dataset.act === 'search') App.openSearch();
        if (b.dataset.act === 'hold') editHold(b.dataset.s);
        if (b.dataset.act === 'up') App.watch.move(b.dataset.s, -1);
        if (b.dataset.act === 'down') App.watch.move(b.dataset.s, 1);
      });
      App.on('quotes', () => { if (App.page() === 'mine') render(); });
    },
    show: render,
  });
})();
