/* 국내 종목 현재가 중계 — Cloudflare Workers (이름: invest-stock-quotes)
   브라우저는 네이버 시세를 직접 못 받는다(CORS 거부). 이 서버가 대신 받아 필요한 값만 넘긴다.
   GET /?codes=005930,000660  →  {"005930":{close,change,change_abs,open,high,low,volume,value,time,delay}}
   비밀값 없음. 종목 코드 외의 입력은 받지 않는다(아무 주소나 대신 열어 주는 서버가 되지 않게). */
const ORIGINS = ['https://1226cjw-afk.github.io', 'http://localhost:8804', 'null'];   // 'null' = 파일을 더블클릭해 연 경우
const MAX = 50, CACHE_SEC = 5;

const num = v => { const n = Number(String(v ?? '').replace(/,/g, '')); return v == null || v === '' || !Number.isFinite(n) ? null : n; };

export function convert(j) {
  const out = {};
  for (const d of (j && j.datas) || []) {
    const close = num(d.closePriceRaw);
    if (!d.itemCode || !(close > 0)) continue;
    out[d.itemCode] = {
      close, change: num(d.fluctuationsRatioRaw), change_abs: num(d.compareToPreviousClosePriceRaw),
      open: num(d.openPriceRaw), high: num(d.highPriceRaw), low: num(d.lowPriceRaw),
      volume: num(d.accumulatedTradingVolumeRaw), value: num(d.accumulatedTradingValueRaw),
      time: d.localTradedAt || null, delay: num(d.stockExchangeType && d.stockExchangeType.delayTime),
    };
  }
  return out;
}

export default {
  async fetch(req) {
    const origin = req.headers.get('Origin');
    const head = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', vary: 'Origin' };
    const send = (status, body) => new Response(JSON.stringify(body), { status, headers: head });
    if (!ORIGINS.includes(origin)) return send(403, { error: 'origin' });
    head['access-control-allow-origin'] = origin;
    if (req.method !== 'GET') return send(405, { error: 'method' });
    const codes = [...new Set((new URL(req.url).searchParams.get('codes') || '').split(','))].filter(c => /^[0-9A-Z]{6}$/.test(c)).sort();
    if (!codes.length || codes.length > MAX) return send(400, { error: 'codes' });
    try {
      const r = await fetch('https://polling.finance.naver.com/api/realtime/domestic/stock/' + codes.join(','),
        { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': CACHE_SEC, '300-599': 0 } }, signal: AbortSignal.timeout(6000) });
      if (!r.ok) return send(502, { error: 'upstream ' + r.status });
      return send(200, convert(await r.json()));
    } catch (e) { return send(502, { error: 'upstream' }); }
  },
};
