/* 계산·문구·일정 점검 — `node tools/check.js` (인터넷 불필요, 1초 이내)
   화면 없이 돌릴 수 있는 규칙만 본다: 파일 문법, 이름 표기, 시장 한 줄, 분포 구간, 휴장·장중 판정,
   한국 시각 변환, 일정, 리포트 변환. 실시간 시세와 화면 모양은 브라우저로 확인할 것. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let n = 0, bad = 0;
const eq = (what, got, want) => { n++; const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { bad++; console.log(`✗ ${what}\n    나온 값 ${a}\n    기대 값 ${b}`); } };
const kst = (d, t) => { const k = D.nyToKst(d, t); return k.ymd + ' ' + k.hm; };
const yes = (what, v) => eq(what, !!v, true);

/* ── 1. index.html 이 부르는 파일이 모두 있고 문법이 맞는가 ── */
const html = read('index.html');
const scripts = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
scripts.concat([...html.matchAll(/<link rel="(?:stylesheet|icon|manifest|apple-touch-icon)" href="(?!https?:)([^"?]+)/g)].map(m => m[1]))
  .forEach(f => yes('파일 있음: ' + f, fs.existsSync(path.join(root, f))));
scripts.forEach(f => { try { new vm.Script(read(f), { filename: f }); n++; } catch (e) { bad++; console.log('✗ 문법 오류 ' + f + ': ' + e.message); } });
fs.readdirSync(path.join(root, 'js/pages')).forEach(f => yes('index.html 에 등록됨: ' + f, scripts.includes('js/pages/' + f)));

yes('버전 표시가 최신 (아니면 node tools/stamp.js)', require('./stamp.js').stamped(html) === html);

/* ── 2. 화면 없이 코어를 띄운다 ── */
const node = () => ({ addEventListener() {}, appendChild() {}, classList: { add() {}, remove() {}, toggle() {} }, dataset: {}, style: {}, querySelectorAll: () => [], querySelector: () => null, setAttribute() {} });
const mem = {};
let sent = 0;
const box = {
  console, Intl, Date, URL, setTimeout, clearTimeout, setInterval() {}, clearInterval() {}, AbortController,
  document: { ...node(), getElementById: () => null, createElement: node, documentElement: node(), body: node() },
  localStorage: { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } },
  location: { hash: '', pathname: '/', search: '', href: 'http://x/' }, history: { pushState() {}, replaceState() {} },
  addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), requestAnimationFrame() {},
  navigator: { onLine: true }, fetch: () => { sent++; return Promise.reject(vm.runInContext("new TypeError('blocked')", box)); },
};
box.window = box; box.self = box;
vm.createContext(box);
['js/config.js', 'js/names.js', 'js/names-kr.js', 'js/reports-data.js', 'js/core.js', 'js/data.js', 'js/widgets.js'].forEach(f => vm.runInContext(read(f), box, { filename: f }));
const { App, AppData: D, AppConfig: C } = box;

/* ── 3. 이름과 숫자 ── */
eq('국내 법인명 → 부르는 이름', App.name('KRX:005930', '삼성전자보통주'), '삼성전자');
eq('SK하이닉스', App.name('KRX:000660', '에스케이하이닉스보통주'), 'SK하이닉스');
eq('시세가 없어도 이름', ['005930', '000660', '005380', '035720', '069500'].map(c => App.name('KRX:' + c)), ['삼성전자', 'SK하이닉스', '현대차', '카카오', 'KODEX 200']);
eq('우선주', [App.name('KRX:005935'), App.sub('KRX:005935')], ['삼성전자우', '코스피']);
eq('작은 글씨', ['KRX:005930', 'KRX:035900', 'KRX:069500', 'NASDAQ:NVDA'].map(App.sub), ['코스피', '코스닥', 'ETF', 'NVDA']);
yes('이름표에 빈 이름·숫자 이름 없음', [...App.KR].every(([c, k]) => k.n && k.n !== c && /[PQEN]/.test(k.m)) && App.KR.size > 3000);
mem.invst_names = '{"9999X0":"새상장"}';
eq('이름표에 없으면 적어 둔 이름', [App.name('KRX:9999X0'), App.name('KRX:9998X0')], ['새상장', '9998X0']);
eq('ETN', App.sub('KRX:530107'), 'ETN');
eq('이름표만으로 검색', D.searchLocal('삼성전자')[0].sym, 'KRX:005930');
const oldDays = Math.round((Date.now() - Date.parse(box.AppNamesKR.date)) / 864e5);
if (oldDays > 180) console.log(`! 국내 이름표가 ${oldDays}일 됐습니다. node tools/make-names.js 로 새로 받을 것`);
eq('미국 한글 이름', App.name('NASDAQ:NVDA', 'NVIDIA Corporation'), '엔비디아');
eq('원', App.fmt.price(183700, 'KRW'), '183,700원');
eq('달러', App.fmt.price(142.5, 'USD'), '$142.50');
yes('조 단위', /1,163조원|1,162\.5조원/.test(App.fmt.money(1162505756469727, 'KRW')));
eq('따옴표까지 막는 esc', App.esc('<a b="c">\''), App.esc('<a b="c">\'').replace(/[<>"']/g, 'X'));

/* ── 4. 분포 구간 — 경계값 ── */
eq('구간', [0, 0.004, 0.5, -0.5, 1, 2.99, 3, 4.99, 5, 30, -5].map(D.bucket), [0, 0, 1, -1, 2, 2, 3, 3, 4, 4, -4]);
const b = D.breadth([{ chg: 30, value: 1 }, { chg: 0, value: 1 }, { chg: -1, value: 1 }, { chg: 2, value: 1 }], 29.5);
eq('종목 수', [b.up, b.flat, b.dn, b.limUp, b.limDn, b.value, b.score], [2, 1, 1, 1, 0, 4, 67]);

/* ── 5. 시장 한 줄 — 지수와 종목 수가 엇갈릴 때 말이 뒤집히지 않는가 ── */
const say = (chg, up, dn, live) => D.headline('코스피는', chg, { up, dn }, live)[0];
eq('지수만 오른 날', say(0.44, 317, 442, false), '코스피는 올랐지만, 내린 종목이 더 많았습니다.');
eq('지수만 내린 날', say(-0.5, 450, 300, false), '코스피는 내렸지만, 오른 종목이 더 많았습니다.');
eq('다 같이 오름(장중)', say(1, 700, 100, true), '코스피는 오르고 있고, 종목 대부분이 함께 오르고 있습니다.');
eq('폭락', say(-5, 50, 750, false), '코스피는 크게 내렸고, 종목 대부분이 함께 내렸습니다.');
eq('반반', say(0.5, 400, 400, false), '코스피는 올랐지만, 오른 종목과 내린 종목은 비슷했습니다.');
eq('제자리', say(0.05, 400, 400, false), '코스피는 거의 제자리로 끝났습니다.');

/* ── 6. 장중·휴장 판정 (한국 시각으로 적음) ── */
const st = (k, t) => { const s = App.marketStatus(k, null, new Date(t + ':00+09:00')); return s.state + ' ' + s.label; };
eq('국내 성탄절', st('kr', '2026-12-25T10:00'), 'closed 성탄절 휴장');
eq('국내 연말', st('kr', '2026-12-31T10:00'), 'closed 연말 휴장');
eq('국내 평일', st('kr', '2026-12-28T10:00'), 'open 장중');
eq('국내 마감', st('kr', '2026-12-28T15:31'), 'closed 장 마감');
eq('국내 토요일', st('kr', '2026-12-26T10:00'), 'closed 주말 휴장');
eq('새해 첫날 10시 개장 전', st('kr', '2027-01-04T09:30'), 'closed 개장 전');
eq('새해 첫날 10시 개장', st('kr', '2027-01-04T10:00'), 'open 장중');
eq('미국 겨울 23:30 개장', st('us', '2026-12-28T23:30'), 'open 장중');
eq('미국 단축 거래 새벽 3시 마감', st('us', '2026-12-25T03:01'), 'closed 장 마감');
eq('미국 여름 22:30 개장', st('us', '2027-07-01T22:30'), 'open 장중');

/* ── 7. 일정 ── */
eq('서머타임 아닐 때 08:30 → 22:30', kst('2027-01-13', '08:30'), '2027-01-13 22:30');
eq('서머타임 때 08:30 → 21:30', kst('2027-07-14', '08:30'), '2027-07-14 21:30');
eq('FOMC 는 한국에선 다음 날 새벽', kst('2027-01-27', '14:00'), '2027-01-28 04:00');
const ev = D.events(35, new Date('2026-12-25T09:00:00+09:00'));
yes('같은 날 두 나라 휴장은 한 줄', ev.filter(e => e.date === '2026-12-25').length === 1);
yes('날짜순', ev.every((e, i) => !i || ev[i - 1].date <= e.date));
yes('일정 날짜가 끝나는 날 이전', Object.values(C.CALENDAR.holidays.kr).length > 10 && C.CALENDAR.fomc.every(d => d <= C.CALENDAR.until));
[...C.CALENDAR.cpi, ...C.CALENDAR.jobs, ...C.CALENDAR.fomc, ...C.CALENDAR.bok].forEach(d => {
  const wd = new Date(d + 'T00:00:00Z').getUTCDay(); yes('발표일이 평일: ' + d, wd > 0 && wd < 6);
});
C.CALENDAR.bok.forEach(d => yes('금통위가 휴장일과 안 겹침: ' + d, !C.CALENDAR.holidays.kr[d]));
Object.values(C.CALENDAR.holidays).forEach(h => Object.keys(h).forEach(d => { const wd = new Date(d + 'T00:00:00Z').getUTCDay(); yes('휴장일이 평일: ' + d, wd > 0 && wd < 6); }));
const left = Math.round((Date.parse(C.CALENDAR.until) - Date.now()) / 864e5);
if (left < 45) console.log(`! 일정표가 ${left}일 뒤 끝납니다. config.js 의 CALENDAR 에 다음 해 일정을 채울 것`);

/* ── 8. 리포트 ── */
yes('리포트 형식', box.AppReports.every(r => r.id && /^\d{4}-\d\d-\d\d/.test(r.date) && r.target && r.md && Array.isArray(r.sources)));
const md = App.md('## 제목\n- **굵게** <script>x</script>\n\n| 가 | 나 |\n|---|---|\n| 1 | 2 |\n\n[링크](javascript:alert(1)) [정상](https://a.b)');
yes('표 변환', /<table>/.test(md) && /<td>1<\/td>/.test(md));
yes('태그 주입 막기', !/<script>/.test(md) && !/href="javascript/.test(md) && /href="https:\/\/a\.b"/.test(md));

/* ── 실시간 덧씌우기 ── */
eq('실시간 시간대', ['2026-12-30T08:59', '2026-12-30T09:00', '2026-12-30T15:54', '2026-12-30T15:55', '2026-12-31T10:00', '2027-01-02T10:00', '2027-01-04T09:30', '2027-01-04T10:00']
  .map(t => D.liveHours(new Date(t + ':00+09:00'))), [false, true, true, false, false, false, false, true]);
eq('실시간 값이 없으면 그대로', D.overlay('KRX:005930', { close: 1 }), { close: 1 });

/* ── 9. 시세 서버가 막혔을 때 계속 두드리지 않는가 ── */
(async () => {
  const e = await D.universe('KRX:KOSPI');
  yes('막힘 안내가 인터넷 탓이 아님', /시세 서버/.test(e.err.message));
  await D.universe('KRX:KOSPI'); await D.universe('SP:SPX');
  eq('쉬는 동안 자동 요청 없음', sent, 1);
  await D.universe('KRX:KOSPI', 0);
  eq('다시 시도는 바로 보냄', sent, 2);

  console.log(bad ? `\n${n}개 중 ${bad}개 실패` : `${n}개 모두 통과`);
  process.exit(bad ? 1 : 0);
})();
