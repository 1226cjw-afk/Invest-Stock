/* ═══════════════════════════════════════════════════════════
   INVST://STOCK — 그림 부품
   차트(TradingView 위젯 / 네이버 이미지) · 매매 신호 눈금 · 업종 지도(트리맵) · 막대
═══════════════════════════════════════════════════════════ */
(function () {
  const C = window.AppConfig;
  const { esc, fmt, dir } = App;

  /* ── TradingView 위젯 ────────────────────────────────
     위젯은 상승=초록, 하락=빨강으로 고정돼 있고 색 설정을 받지 않는다(overrides 무시, 2026-12-25 실측).
     한국식(상승=빨강, 하락=파랑)과 정반대라 .tv-kr 의 CSS 색상 회전으로 맞춘다. */
  App.tv = function (el, name, config) {
    const host = typeof el === 'string' ? document.getElementById(el) : el;
    if (!host) return;
    host.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'tradingview-widget-container tv-kr';
    const inner = document.createElement('div');
    inner.className = 'tradingview-widget-container__widget';
    wrap.appendChild(inner);
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-' + name + '.js';
    s.text = JSON.stringify({ colorTheme: App.theme(), locale: 'kr', ...config });
    s.onerror = () => { host.innerHTML = '<p class="msg">차트를 불러오지 못했습니다. 인터넷 연결을 확인하세요.</p>'; };
    wrap.appendChild(s);
    host.appendChild(wrap);
  };

  /* ── 국내 차트 (네이버 금융 이미지) ──────────────────
     무료 위젯이 KRX 를 막고, 브라우저에서 부를 수 있는 국내 일봉 API 도 없다(전부 CORS 거부).
     <img> 는 CORS 대상이 아니므로 네이버 모바일 차트 이미지를 쓴다 */
  const NAVER_INDEX = { KOSPI: 'KOSPI', KOSDAQ: 'KOSDAQ', KOSPI200: 'KPI200' };
  const PERIODS = [['day', '오늘'], ['candle/day', '일봉'], ['candle/week', '주봉'], ['candle/month', '월봉']];
  App.naverCode = function (sym) {
    const t = App.ticker(sym);
    if (NAVER_INDEX[t]) return { code: NAVER_INDEX[t], path: 'index' };
    return /^[0-9A-Z]{6}$/.test(t) ? { code: t, path: 'stock' } : null;
  };
  function krxChart(host, sym, period) {
    const nc = App.naverCode(sym);
    if (!nc) { host.innerHTML = '<p class="msg">이 종목은 차트를 지원하지 않습니다.</p>'; return; }
    period = period || 'candle/day';
    host.innerHTML = `
      <div class="kc">
        <div class="seg" role="group" aria-label="차트 기간">
          ${PERIODS.map(([p, l]) => `<button data-p="${p}" aria-pressed="${p === period}">${l}</button>`).join('')}
        </div>
        <div class="kc-img"><img alt="${esc(App.name(sym, ''))} ${PERIODS.find(p => p[0] === period)[1]} 차트"
          src="https://ssl.pstatic.net/imgfinance/chart/mobile/${period}/${nc.code}_end.png?t=${Math.floor(Date.now() / 60000)}"></div>
        <a class="src" href="https://m.stock.naver.com/domestic/${nc.path}/${nc.code}/total" target="_blank" rel="noopener">차트 제공: 네이버 금융</a>
      </div>`;
    host.querySelectorAll('[data-p]').forEach(b => { b.onclick = () => krxChart(host, sym, b.dataset.p); });
    host.querySelector('img').onerror = e => { e.target.parentNode.innerHTML = '<p class="msg">차트 이미지를 불러오지 못했습니다.</p>'; };
  }

  /* 심볼에 맞는 차트를 그린다 (국내 = 네이버 이미지, 나머지 = 위젯) */
  App.chart = function (el, sym, opt = {}) {
    const host = typeof el === 'string' ? document.getElementById(el) : el;
    if (!host) return;
    if (App.isKR(sym)) { krxChart(host, sym); return; }
    const light = App.theme() === 'light';
    App.tv(host, 'advanced-chart', {
      autosize: true, symbol: C.WIDGET_ALIAS[sym] || sym, interval: 'D', timezone: 'Asia/Seoul', theme: App.theme(), style: '1',
      backgroundColor: light ? '#ffffff' : '#0f0f0f', gridColor: light ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.06)',
      withdateranges: true, hide_side_toolbar: !opt.tools, allow_symbol_change: false, calendar: false,
      support_host: 'https://www.tradingview.com',
    });
    if (C.WIDGET_NOTE[sym]) host.insertAdjacentHTML('beforeend', `<p class="chart-note">${esc(C.WIDGET_NOTE[sym])}</p>`);
  };

  /* ── 매매 신호 ───────────────────────────────────────
     TradingView 기준: ≥0.5 적극 매수 · ≥0.1 매수 · (−0.1~0.1) 중립 · ≤−0.1 매도 · ≤−0.5 적극 매도 */
  App.taLevel = function (v) {
    if (v == null) return { label: '–', cls: 'na', n: 0 };
    if (v >= 0.5) return { label: '적극 매수', cls: 'up', n: 2 };
    if (v >= 0.1) return { label: '매수', cls: 'up', n: 1 };
    if (v > -0.1) return { label: '중립', cls: 'flat', n: 0 };
    if (v > -0.5) return { label: '매도', cls: 'dn', n: -1 };
    return { label: '적극 매도', cls: 'dn', n: -2 };
  };
  /* 표 안에 넣는 작은 신호 표시 (글자 + 색) */
  App.sig = function (v, period) {
    const l = App.taLevel(v);
    return `<span class="sig s${l.n}${v == null ? ' na' : ''}" title="${esc(period)} 신호: ${l.label}">${l.label}</span>`;
  };
  /* 매도 ↔ 매수 눈금 */
  App.taScale = function (v) {
    const l = App.taLevel(v), pos = v == null ? 50 : (Math.max(-1, Math.min(1, v)) + 1) * 50;
    return `<div class="scale" role="img" aria-label="신호 ${l.label}">
      <span class="sc-t"><i class="d2"></i><i class="d1"></i><i class="z"></i><i class="u1"></i><i class="u2"></i>${v == null ? '' : `<b style="left:${pos}%"></b>`}</span>
      <span class="sc-l"><em>적극 매도</em><em>중립</em><em>적극 매수</em></span></div>`;
  };

  /* 최저~최고 사이 위치 막대 */
  App.rangeBar = function (lo, hi, v) {
    if (lo == null || hi == null || v == null || hi <= lo) return '';
    const p = Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100));
    return `<span class="range" role="img" aria-label="1년 최저와 최고 사이 ${Math.round(p)}% 위치" title="1년 최저~최고 사이 ${Math.round(p)}% 위치"><i style="left:${p}%"></i></span>`;
  };

  /* 0을 가운데 두고 좌우로 뻗는 막대 */
  App.divBar = function (v, max) {
    const w = Math.min(Math.abs(v || 0) / max, 1) * 50;
    return `<span class="div" aria-hidden="true"><i class="${dir(v)}" style="${v >= 0 ? 'left:50%' : 'right:50%'};width:${w}%"></i></span>`;
  };

  /* ── 업종 지도 (squarified treemap) ──────────────────
     확대는 CSS 배율이 아니라 더 큰 판에 다시 계산한다 → 글자가 안 깨지고 작은 종목 이름이 새로 나타난다 */
  function squarify(items, rect) {
    const out = [];
    let { x, y, w, h } = rect;
    const total = items.reduce((s, i) => s + i.value, 0);
    if (total <= 0 || w <= 0 || h <= 0) return out;
    const scaled = items.map(it => ({ it, area: it.value * w * h / total }));
    let row = [], sum = 0, mx = 0, mn = Infinity;
    const worst = (s, a, b, len) => Math.max(len * len * a / (s * s), s * s / (len * len * b));
    const flush = () => {
      if (!row.length) return;
      if (w < h) { const rh = sum / w; let rx = x; row.forEach(e => { const rw = e.area / rh; out.push({ x: rx, y, w: rw, h: rh, it: e.it }); rx += rw; }); y += rh; h -= rh; }
      else { const rw = sum / h; let ry = y; row.forEach(e => { const eh = e.area / rw; out.push({ x, y: ry, w: rw, h: eh, it: e.it }); ry += eh; }); x += rw; w -= rw; }
      row = []; sum = 0; mx = 0; mn = Infinity;
    };
    scaled.forEach(e => {
      const len = Math.max(1, Math.min(w, h));
      if (row.length && worst(sum + e.area, Math.max(mx, e.area), Math.min(mn, e.area), len) > worst(sum, mx, mn, len)) flush();
      row.push(e); sum += e.area; mx = Math.max(mx, e.area); mn = Math.min(mn, e.area);
    });
    flush();
    return out;
  }
  /* 회색(0%) → 빨강/파랑. 두 테마 모두 흰 글자가 읽히는 밝기로 고정 */
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const NEU = [82, 88, 97], UP = [207, 45, 45], DN = [29, 98, 214];
  App.heat = (v, max) => {
    const t = Math.min(Math.abs(v || 0) / max, 1);
    return `rgb(${mix(NEU, v > 0 ? UP : DN, v == null || Math.abs(v) < 0.005 ? 0 : 0.18 + 0.82 * t).join(',')})`;
  };

  App.treemap = function (host, { onPick }) {
    let data = [], key = 'chg', max = 3, view = { z: 1, x: 0, y: 0 }, raf = null, moved = false;
    const api = {
      set(groups, k, m, keepView) { data = groups; key = k; max = m; if (!keepView) view = { z: 1, x: 0, y: 0 }; draw(); },
      zoom(f) { if (zoomAt(host.clientWidth / 2, host.clientHeight / 2, f)) draw(); },
      reset() { view = { z: 1, x: 0, y: 0 }; draw(); },
      redraw: draw,
    };
    function clamp() {
      const W = host.clientWidth, H = host.clientHeight;
      view.x = Math.max(0, Math.min(view.x, W * view.z - W));
      view.y = Math.max(0, Math.min(view.y, H * view.z - H));
    }
    function draw() {
      const W = host.clientWidth, H = host.clientHeight;
      if (W < 50 || H < 50 || !data.length) return;
      clamp();
      host.classList.toggle('zoomed', view.z > 1);
      const CW = W * view.z, CH = H * view.z, HD = data.length > 1 ? 20 : 0;
      let h = `<div class="tm" style="transform:translate(${-view.x}px,${-view.y}px);width:${CW}px;height:${CH}px">`;
      squarify(data.map(g => ({ value: g.cap, g })), { x: 0, y: 0, w: CW, h: CH }).forEach(r => {
        const g = r.it.g;
        h += `<div class="tm-g" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px">`;
        const head = HD && r.w > 46 && r.h > 34;
        if (head) h += `<div class="tm-h">${esc(g.name)}${r.w > 120 ? ` <b class="${dir(g.avg)}">${fmt.pct(g.avg, 1)}</b>` : ''}</div>`;
        const top = head ? HD : 0;
        squarify(g.rows.slice().sort((a, b) => b.cap - a.cap).map(s => ({ value: s.cap, s })), { x: 0, y: top, w: r.w, h: r.h - top }).forEach(t => {
          const s = t.it.s, area = t.w * t.h, fs = Math.max(11, Math.min(26, Math.sqrt(area) / 7.5));
          const fits = t.w > 38 && t.h > 20 && area > 1500;
          h += `<button class="tm-t" tabindex="-1" data-sym="${esc(s.sym)}" title="${esc(s.name)} ${fmt.pct(s[key])}"
            style="left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px;background:${App.heat(s[key], max)}">${
            fits ? `<span style="font-size:${fs}px">${esc(s.name)}</span>${t.h > 40 && t.w > 46 ? `<small style="font-size:${Math.max(11, fs * 0.72)}px">${fmt.pct(s[key], area > 6000 ? 2 : 1)}</small>` : ''}` : ''}</button>`;
        });
        h += '</div>';
      });
      host.innerHTML = h + '</div>';
    }
    const later = () => { if (!raf) raf = requestAnimationFrame(() => { raf = null; draw(); }); };
    function zoomAt(px, py, f) {
      const z = Math.max(1, Math.min(8, view.z * f));
      if (z === view.z) return false;
      const k = z / view.z;
      view = { z, x: (view.x + px) * k - px, y: (view.y + py) * k - py };
      return true;
    }
    host.addEventListener('wheel', e => {
      const r = host.getBoundingClientRect();
      const f = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      if (view.z === 1 && f < 1) return;            // 더 줄일 게 없으면 페이지를 스크롤하게 둔다
      e.preventDefault();
      if (zoomAt(e.clientX - r.left, e.clientY - r.top, f)) later();
    }, { passive: false });
    /* 드래그 이동 + 두 손가락 확대. 확대하지 않은 상태에선 세로 스크롤을 막지 않는다(CSS touch-action) */
    const pts = new Map();
    let dist = 0, sum = 0;
    const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    host.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { sum = 0; moved = false; }
      if (pts.size === 2) dist = spread();
    });
    window.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 1 && view.z > 1) {
        sum += Math.abs(dx) + Math.abs(dy);
        if (sum > 8) { moved = true; view.x -= dx; view.y -= dy; later(); }
      } else if (pts.size === 2) {
        const d = spread(), [a, b] = [...pts.values()], r = host.getBoundingClientRect();
        moved = true;
        if (dist > 0 && zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, d / dist)) later();
        dist = d;
      }
    });
    const end = e => { pts.delete(e.pointerId); if (pts.size < 2) dist = 0; };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    host.addEventListener('click', e => {
      const t = e.target.closest('.tm-t');
      if (t && !moved) onPick(t.dataset.sym);
    });
    new ResizeObserver(() => later()).observe(host);
    return api;
  };

  /* ── 누르는 묶음 버튼(하나만 선택) ───────────────── */
  App.seg = function (host, items, cur, onPick, label) {
    host.className = 'seg'; host.setAttribute('role', 'group');
    if (label) host.setAttribute('aria-label', label);
    host.innerHTML = items.map(([k, l]) => `<button data-k="${esc(k)}" aria-pressed="${k === cur}">${esc(l)}</button>`).join('');
    host.querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        host.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
        onPick(b.dataset.k);
      };
    });
  };

  /* 불러오는 중 자리 표시 · 실패 안내(다시 시도 버튼) */
  App.skeleton = n => `<div class="skel" aria-label="불러오는 중">${'<i></i>'.repeat(n)}</div>`;
  App.failBox = function (host, err, retry) {
    host.innerHTML = `<div class="msg"><p>불러오지 못했습니다. ${esc(err && err.message)}</p><button class="btn">다시 시도</button></div>`;
    host.querySelector('button').onclick = retry;
  };

  /* ── 보고서용 마크다운 (제목·목록·표·인용·링크) ──── */
  App.md = function (src) {
    const inline = s => esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    const out = [], L = String(src).split('\n');
    let list = null;
    const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
    for (let i = 0; i < L.length; i++) {
      const l = L[i], t = l.trim();
      let m;
      if (!t) { continue; }
      if (/^\|.*\|$/.test(t) && /^\|?[\s:|-]+\|?$/.test((L[i + 1] || '').trim()) && (L[i + 1] || '').includes('-')) {
        close();
        let h = `<div class="tbl"><table><thead><tr>${cells(t).map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>`;
        for (i += 2; i < L.length && /^\|.*\|$/.test(L[i].trim()); i++) h += `<tr>${cells(L[i]).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`;
        i--; out.push(h + '</tbody></table></div>');
      } else if ((m = t.match(/^(#{1,4})\s*(.+)$/))) { close(); out.push(m[1].length <= 2 ? `<h3>${inline(m[2])}</h3>` : `<h4>${inline(m[2])}</h4>`); }
      else if (/^[-•*]\s+/.test(t) || /^\d+[.)]\s+/.test(t)) {
        const kind = /^\d/.test(t) ? 'ol' : 'ul', txt = inline(t.replace(/^([-•*]|\d+[.)])\s+/, ''));
        if (list && list !== kind && /^\s{2,}/.test(l)) { out[out.length - 1] = out[out.length - 1].replace(/<\/li>$/, `<br>– ${txt}</li>`); continue; }
        if (list !== kind) { close(); out.push(`<${kind}${kind === 'ol' ? ` start="${parseInt(t, 10)}"` : ''}>`); list = kind; }
        out.push(`<li>${txt}</li>`);
      } else if (list && /^\s{2,}/.test(l)) out[out.length - 1] = out[out.length - 1].replace(/<\/li>$/, `<br>${inline(t)}</li>`);
      else if (/^>/.test(t)) { close(); out.push(`<blockquote>${inline(t.replace(/^>\s*/, ''))}</blockquote>`); }
      else if (/^(-{3,}|\*{3,})$/.test(t)) { close(); }
      else { close(); out.push(`<p>${inline(t)}</p>`); }
    }
    close();
    return out.join('\n');
  };
})();
