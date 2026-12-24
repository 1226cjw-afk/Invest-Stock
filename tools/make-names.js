/* 국내 종목 이름표 만들기 — `node tools/make-names.js` (인터넷 필요, 10초 안팎)
   한국거래소 상장사 목록(KIND)과 네이버 ETF·ETN 목록을 받아 js/names-kr.js 를 새로 쓴다.
   회사가 이름을 바꾸거나 새로 상장하면 다시 돌릴 것. 180일이 지나면 tools/check.js 가 알려준다.
   브라우저에서는 두 곳 모두 부를 수 없어(CORS) 미리 받아 파일로 둔다. */
const fs = require('fs'), path = require('path');
const out = path.join(__dirname, '..', 'js', 'names-kr.js');
const get = async url => {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(url + ' 응답 ' + r.status);
  return new TextDecoder('euc-kr').decode(await r.arrayBuffer());
};
const plain = s => s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

(async () => {
  const [kind, etf, etn] = await Promise.all([
    get('https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13'),
    get('https://finance.naver.com/api/sise/etfItemList.nhn'),
    get('https://finance.naver.com/api/sise/etnItemList.nhn'),
  ]);
  const list = new Map(), skipped = {};
  const MARKET = { 유가: 'P', 유가증권: 'P', 코스피: 'P', 코스닥: 'Q' };      // 코넥스는 시세 서버에 없어 뺀다
  (kind.match(/<tr[\s\S]*?<\/tr>/g) || []).forEach(tr => {
    const td = (tr.match(/<td[\s\S]*?<\/td>/g) || []).map(plain);
    if (td.length < 3 || !/^[0-9A-Z]{6}$/.test(td[2])) return;
    const m = MARKET[td[1]];
    if (m) list.set(td[2], m + td[2] + td[0]); else skipped[td[1]] = (skipped[td[1]] || 0) + 1;
  });
  const corp = list.size;
  const add = (m, items) => items.forEach(x => { if (/^[0-9A-Z]{6}$/.test(x.itemcode)) list.set(x.itemcode, m + x.itemcode + plain(x.itemname)); });
  add('E', JSON.parse(etf).result.etfItemList);
  add('N', JSON.parse(etn).result.etnItemList);
  /* 목록이 비정상으로 짧으면 덮어쓰지 않는다 */
  if (corp < 2000 || list.size - corp < 500) throw new Error(`받은 목록이 너무 짧습니다 (상장사 ${corp}, ETF·ETN ${list.size - corp})`);
  const body = [...list.keys()].sort().map(k => list.get(k)).join('\n').replace(/[\\`]|\$\{/g, m => '\\' + m);
  const date = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  fs.writeFileSync(out, `/* 국내 종목 이름표 — tools/make-names.js 가 만든 파일. 직접 고치지 말 것(이름을 바꾸려면 names.js 의 krExact)
   한 줄 = 시장(P 코스피, Q 코스닥, E ETF, N ETN) + 종목코드 6자리 + 이름. 출처: 한국거래소 KIND, 네이버 금융 */
window.AppNamesKR = { date: '${date}', list: \`${body}\` };
`);
  console.log(`상장사 ${corp}개, ETF·ETN ${list.size - corp}개 → ${out} (${Math.round(fs.statSync(out).size / 1024)}KB) 뺀 시장:`, skipped);
})().catch(e => { console.error('실패:', e.message, '— 기존 파일은 그대로 둡니다'); process.exit(1); });
