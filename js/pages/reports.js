/* 리포트 — Claude Code 세션에서 저장한 시장 분석 보관함
   데이터: js/reports-data.js 의 window.AppReports (분석할 때마다 맨 앞에 추가) */
(function () {
  const { esc, $ } = App;
  const list = window.AppReports || [];
  const clean = s => (s || '').replace(/\s*[▲▼]+/g, '').trim();
  const tone = s => (/▲/.test(s || '') ? 'up' : /▼/.test(s || '') ? 'dn' : 'flat');
  const daysAgo = d => { const n = Math.floor((Date.now() - Date.parse(d.slice(0, 10) + 'T00:00:00+09:00')) / 864e5); return n < 1 ? '오늘' : `${n}일 전`; };

  function open(r) {
    $('rp-list').querySelectorAll('[data-r]').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === r.id));
    const src = (r.sources || []).filter(s => /^https?:\/\//.test(s.url));
    $('rp-view').innerHTML = `
      <header><h2>${esc(r.target)} <span class="${tone(r.direction)}">${esc(clean(r.direction))}</span></h2><p class="muted">${esc(r.date)} 기준, ${daysAgo(r.date)} 작성</p></header>
      <div class="md">${App.md(r.md)}</div>
      ${src.length ? `<section class="srcs"><h3>출처</h3><ul>${src.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.url)}</a></li>`).join('')}</ul></section>` : ''}`;
  }

  App.registerPage({
    id: 'reports', label: '리포트', icon: 'doc', order: 60,
    html: `<header class="ph"><h1>AI 리포트</h1><p class="note">Claude Code에서 “오늘 코스피 왜 빠졌는지 분석해줘”라고 하면 여기에 쌓입니다.</p></header>
      <div class="rp"><div class="rp-list" id="rp-list"></div><article class="rp-view" id="rp-view"></article></div>`,
    init(arg) {
      if (!list.length) { $('rp-view').innerHTML = '<p class="msg">아직 저장된 리포트가 없습니다.</p>'; return; }
      $('rp-list').innerHTML = `<ul>${list.map(r => `<li><button data-r="${esc(r.id)}"><b>${esc(r.target)} <span class="${tone(r.direction)}">${esc(clean(r.direction))}</span></b><small class="num">${esc(r.date.slice(0, 10))}</small></button></li>`).join('')}</ul>`;
      $('rp-list').onclick = e => {
        const b = e.target.closest('[data-r]');
        if (!b) return;
        open(list.find(r => r.id === b.dataset.r));
        if (innerWidth < 900) $('rp-view').scrollIntoView({ block: 'start', behavior: 'smooth' });
      };
      open(list.find(r => r.id === arg) || list[0]);
    },
  });
})();
