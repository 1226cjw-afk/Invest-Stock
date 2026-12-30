# INVST://STOCK — 투자 참고 페이지

> **사용자에게 보이는 글은 전부 한국어로** — 최종 보고뿐 아니라 도구 호출 사이 한 줄 설명·질문·표까지. 코드 식별자·경로·명령어만 그대로 둔다. (폰·웹 클라우드 세션엔 PC의 공통 지침이 전달되지 않아 여기에 적는다)

로컬 주식투자 참조 페이지. `index.html` 더블클릭으로 실행(file:// 기준이므로 **ES module 금지**, 전역 네임스페이스 `App`/`AppData`/`AppConfig`/`AiClient` 유지). 구조·확장 가이드는 `README.md` 참조.

## 구조 요약 (2026-12-25 전면 개편)

화면 6개: 홈 `#home` · 내 종목 `#mine` · 순위 `#rank` · 업종 `#sector/kr|us[/업종]` · 지수 `#chart` · 리포트 `#reports`.
예전 주소(`#dash·#us·#kr·#hot·#sig`)도 이어진다(`core.js` 의 `ALIAS`).

- `js/config.js` — 심볼·순위 조건·업종 이름·**일정과 휴장일(CALENDAR)** 전부 여기 (로직 없음).
- `js/names.js` — 표시 이름. 스캐너는 법인명(`에스케이하이닉스보통주`)을 주므로 반드시 `App.name(sym, raw)` 를 거칠 것.
- `js/names-kr.js` — 국내 이름표(상장사+ETF). **`node tools/make-names.js` 가 만드는 파일, 직접 고치지 말 것.** 시세를 못 받아도 이름이 나오게 한다.
  목록 화면에는 국내 종목의 숫자 코드를 보이지 않는다(사용자 요청 2026-12-25) — 이름 아래 작은 글씨는 `App.sub(sym)`(코스피/코스닥/ETF), 코드는 종목 창에만.
- `js/core.js` (`App`) — 화면 등록·이동, 창(`App.openDialog`, 뒤로 가기로 닫힘), `App.watch`(내 종목·매수가), 이벤트
  (`App.on('quotes'|'universe'|'watch'|'theme')`), 숫자 표기 `App.fmt`, 장 상태 `App.marketStatus`, 다시 그리기 `App.paint`(초점·스크롤 유지).
- `js/data.js` (`AppData`) — 요청과 계산. `quotes`(Map), `universe(지수)`(구성종목 통째), `breadth`·`sectors`·`headline`(시장 한 줄)·`events`·`news`·검색.
- `js/widgets.js` — `App.chart(el, sym)`(국내=네이버 이미지, 그 외=위젯), `App.treemap`, `App.sig`, `App.md`.
- `js/detail.js` — `App.openSymbol(sym, name)` · `App.openSearch()` · `App.openList()`. 아무 요소에나 `data-sym` 을 붙이면 누를 때 종목 창이 열린다.
- `js/pages/*.js` — **새 화면 = 파일 1개(`App.registerPage({id,label,icon,order,html,init,show})`) + index.html 에 script 1줄.**
- `js/ai-client.js` — Claude API 호출 격리. 현재 쓰는 화면 없음 — 웹 확장 대비 보존, **삭제 금지**.

### 디자인 원칙 — 어기면 화면의 뜻이 깨진다
- **색은 오르내림에만 쓴다.** 빨강 = 상승, 파랑 = 하락(한국 관례). 선택·강조·버튼은 무채색 명암으로만.
- 말은 쉬운 한국어로. 용어(PER 등)에는 `data-help` 설명을 붙인다. 종목 이름은 법인명이 아니라 부르는 이름으로.
- 글꼴: 본문 IBM Plex Sans KR, 숫자 Barlow Semi Condensed(`.num`). 한글이 없는 고정폭 글꼴은 쓰지 말 것 — 한글이 깨져 보인다.
- 폰에서 표를 옆으로 밀게 하지 말 것. `.rk`·`.my` 처럼 한 종목을 두세 줄로 접는다.

## ★ 시장 분석 요청 시 필수 워크플로

사용자는 API 키가 없어서 페이지의 AI 분석 버튼 대신 **Claude Code 세션에서 직접 분석을 요청**한다.
"~왜 올랐어/빠졌어", "~분석해줘" 류의 시장·종목 질문을 받으면 **반드시 아래 순서대로**:

1. **WebSearch로 조사** 후 아래 형식의 한국어 리포트 작성 (수치는 검색으로 확인된 것만, 미확인은 "미확인" 표기):
   ```
   ## 📌 핵심 요약
   ## 📊 무슨 일이 있었나
   ## 🔍 원인 분석
   ## 🎯 영향받는 종목·섹터
   ## 🧭 향후 관전 포인트
   ※ 본 분석은 투자 참고용이며 매매 권유가 아닙니다.
   ```
2. **`reports/YYYY-MM-DD_<대상>.md`로 저장** (아카이브용. 파일명의 대상은 짧게, 공백은 `_`).
3. **`js/reports-data.js`의 `window.AppReports` 배열 맨 앞에 항목 추가** (페이지 "AI 리포트" 탭이 이 파일을 읽음):
   ```js
   {
     id: "YYYYMMDD-HHmm",
     date: "YYYY-MM-DD HH:mm",
     target: "코스피",            // 분석 대상
     direction: "급락 ▼",         // 급등 ▲ / 급락 ▼ / 혼조 등 (없으면 "")
     md: "## 📌 핵심 요약\n...",   // 리포트 전문 — JSON 문자열로 이스케이프(개행=\n, 따옴표 주의)
     sources: [{ url: "...", title: "..." }]
   },
   ```
   이 파일은 유효한 JS여야 페이지가 열린다. 수정 후 `node tools/stamp.js && node tools/check.js` 로 버전 표시를 갱신하고 문법이 깨지지 않았는지 확인할 것.
4. 리포트 전문을 채팅에도 그대로 출력.
5. **git 커밋 + 푸시** — 리모트: https://github.com/1226cjw-afk/Invest-Stock (public).
   커밋 메시지 예: `리포트: 2026-07-08 코스피 급락 분석`. 코드 수정 시에도 작업 단위로 커밋·푸시.
   푸시하면 GitHub Pages(https://1226cjw-afk.github.io/Invest-Stock/)에 1~2분 내 자동 배포됨 (2026-07-11 개시).
   빌드 확인: `gh api repos/1226cjw-afk/Invest-Stock/pages/builds/latest --jq .status`

## 환경 주의

- 한글 파일은 Read 도구로 읽을 것 (PowerShell `Get-Content`는 인코딩 깨짐).
- API 키·비밀값을 코드/리포트에 절대 저장하지 말 것 (키는 브라우저 localStorage에만).
- **커밋 전에 `node tools/stamp.js && node tools/check.js`.** stamp 는 css·js 주소에 버전 표시(`?v=`)를 붙인다 — 빼먹으면 배포 후 10분간
  옛 파일과 새 파일이 섞여 화면이 비거나 옛 내용이 보인다(2026-12-25 실제 발생). 열려 있던 화면은 `<meta name="build">` 를 비교해 스스로 새로고침한다.
- `check.js` 는 문법·파일 등록·문구·휴장 판정·일정·리포트 형식을 1초 안에 본다. 그다음 브라우저 확인.
- 일정표는 2027-12-31 에 끝난다. 끝나기 45일 전부터 `check.js` 가 알려준다. 날짜는 공식 페이지(BLS·Fed·한국은행·거래소)로 확인하고 넣을 것.
- `index.html` 의 script 순서를 지킬 것: config → names → names-kr → reports-data → core → data → widgets → detail → strip → ai-client → pages → `App.boot()`.
- 로컬 서버는 `node serve.js`(:8804, Python 없음). 종목 창 바로 열기: `?sym=KRX:005930`.
- 내 종목 키 `invst_watchlist` 는 개편 전과 같은 형식이다. 바꾸면 사용자가 담아 둔 종목이 사라진다.
- TradingView 위젯 iframe **내부**의 문구·오역은 못 고친다. 색만 CSS `filter: hue-rotate(205deg)`(`.tv-kr`)로 초록/빨강 → 빨강/파랑으로 돌렸다.
  `overrides` 로 색을 바꾸면 무료 위젯에선 차트가 비어 버린다(2026-12-25 확인). 위젯 배경은 무채색이어야 돌려도 물들지 않는다.

## 데이터 소스 함정 (2026-07-08 확정)

- **국내 종목 현재가는 중계 서버로 실시간이다 (2026-12-30).** `worker/quotes.js` → Cloudflare Worker `invest-stock-quotes`, 주소는 `config.js` 의 `LIVE_URL`(비우면 꺼짐).
  네이버 시세(`polling.finance.naver.com`, 지연 0초)는 다른 사이트의 `Origin` 이 붙은 요청을 403 으로 거부해 브라우저가 직접 못 받는다.
  내 종목·종목 창만 쓴다(`AppData.loadLive`·`overlay`). 순위·업종·미국은 스캐너의 지연 시세 그대로다. 비공식 API 라 막힐 수 있고, 막히면 1분 뒤 스캐너 값으로 돌아간다.
  `worker/quotes.js` 를 고치면 푸시만으로는 반영되지 않는다 — Cloudflare 에 따로 올려야 한다.
- **`global` 시장은 국내·미국·환율·금리·원자재·코인을 한 번에 받는다** (2026-12-25 확인, `TVC:US10Y`·`TVC:DXY`·`TVC:RUT` 포함).
  ⚠ 단 **`Value.Traded`·`market_cap_basic` 은 달러로 환산돼 온다** — `currency` 는 KRW 라고 적혀 와서 삼성전자 시총이
  8,649억원으로 보였다. 국내 종목의 금액은 `korea` 에 물을 것(`AppData.detail` 이 그렇게 한다).
- **스캐너를 짧은 시간에 많이 부르면 그 IP 가 한동안 403 으로 막힌다**(2026-12-25: 화면 검사를 여러 번 동시에 돌리다 발생. 브라우저에선
  CORS 때문에 그냥 '연결 실패'로 보인다). 앱은 실패하면 30초~5분씩 쉰다(`AppData.resting`). 화면 검사는 `window.fetch` 를 가짜로 바꿔 돌리고,
  실데이터 확인은 마지막에 한두 번만 할 것.
- **뉴스 RSS 는 브라우저가 직접 못 받는다**(CORS). `api.rss2json.com` 이 중계한다 — `pubDate` 는 UTC. TradingView 뉴스·경제 캘린더 API 도 막힌다.
- 스캐너 이름 검색은 `KODEX` 는 되고 `코덱스` 는 안 된다. 미국 종목은 한글 이름을 모르므로 `names.js` 에서 먼저 찾는다.

- **scanner.tradingview.com fetch에 `content-type` 헤더 금지** — CORS 허용 헤더 목록에 없어
  preflight에서 거부됨(Failed to fetch). 문자열 body만 보내는 단순 요청으로 호출할 것.
- 스캐너는 단일 종목 시세(`symbols:{tickers:[…]}`)와 한글 이름 검색(`filter: description match`
  + `options.lang:'ko'`)도 지원 (2026-07-11 확인) — `AppData.rows`·`AppData.searchRemote` 가 쓴다.
- **거래대금 컬럼명은 `Value.Traded`** — `value_traded`·`turnover`·`total_value_traded`는 항상 `null`이
  오고 그 컬럼으로 정렬하면 **에러 없이 뒤죽박죽 결과**가 온다 (2026-08-03 확인).
- **지수 구성종목 한정은 `symbols:{groups:[{type:'index',values:['KRX:KOSPI']}]}`로만 동작.**
  `filter`에 `left:'index'`를 넣으면 조용히 0건이 온다. `symbols.groups`와 `filter`는 함께 써도 됨.
- `range:[0,1]`로 보내면 `totalCount`에 조건 충족 종목 수가 온다(시장 폭 카운트에 사용 가능).
  다만 방향별로 요청이 나뉘므로, 구성종목을 통째로 받아 세는 편이 싸다 — `AppData.universe` 참조
  (코스피 808종목 42KB · 코스닥 1727종목 89KB · SPX 28KB · NDX 6KB, 각 ~450ms).
- **TradingView 무료 위젯은 KRX 전부 + 일부 TVC 심볼을 막는다 (2026-10-08 확인)** — 위젯 안에
  "TradingView에서만 사용할 수 있습니다"가 뜬다. 콘솔 에러도 네트워크 실패도 없어서 **스크린샷으로만 보인다**.
  막힘: `KRX:*`(종목·지수 전부) · `TVC:VIX/US10Y/DXY/RUT/NI225/HSI/UKX/SPX` · `SP:SPX` · `CBOE:*`.
  대체 확인: `CAPITALCOM:VIX`·`FRED:DGS10`·`CAPITALCOM:DXY`·`FOREXCOM:US2000/JP225/HKXHKD/UKXGBP`.
  위젯에 심볼을 추가할 땐 `test/`에 single-quote 위젯 격자 페이지를 만들어 스크린샷으로 먼저 확인할 것.
  스캐너 API는 이 제한과 무관. 차트용 대체 심볼은 `config.js` 의 `WIDGET_ALIAS`.
- **국내 일봉 이력은 브라우저에서 못 받는다** — 야후(`query1.finance.yahoo.com`)·네이버 API 모두
  CORS 헤더가 없다(2026-10-08 확인). 그래서 `<img>`로 받는 네이버 차트 이미지
  `ssl.pstatic.net/imgfinance/chart/mobile/{day|candle/day|candle/week|candle/month}/{코드}_end.png`를 쓴다
  (종목은 6자리 코드, 지수는 `KOSPI`·`KOSDAQ`·`KPI200`). 진짜 캔들 데이터가 필요하면 Workers 프록시가 필요.
- **TradingView embed 히트맵은 한국 데이터셋(KOSPI 등) 미지원** — 조용히 SPX500으로 폴백.
  업종 지도는 국내·미국 모두 자체 지도(`App.treemap`)다. 위젯으로 되돌리지 말 것(미국 위젯은 색도 초록=상승이라 뜻이 뒤집힌다).
- 브라우저용 API 검증 시 curl POST 성공만 믿지 말 것 — preflight(OPTIONS +
  `Access-Control-Request-Headers`)를 별도 확인해야 브라우저 동작과 일치.
- **렌더 검증 순서: ① 로컬 `node serve.js`에 CDP로 붙어 실데이터 확인 → ② 커밋·푸시 →
  ③ 배포본에서 재확인.** 배포본(https://1226cjw-afk.github.io/Invest-Stock/)은
  `?sym=KRX:005930` 같은 쿼리로 바로 열어 볼 수 있다.
  ⚠ "headless Edge가 localhost 외부 XHR을 차단한다"(2026-07-11 메모)는 `--screenshot` 단발 실행
  한정이며, `--remote-debugging-port`로 띄우면 통과한다 (2026-08-03 정정 — 아래 CDP 항목).
  따라서 fetch 스텁 테스트 페이지는 더 이상 필요 없다 (`test/`는 gitignore됨).
- **모바일 폭 검증 함정 (2026-07-29 확인)**: Windows headless Edge는 `--window-size=390,844`를 줘도
  뷰포트가 **483px 아래로 안 내려간다**(`--headless=old`도 동일). 스크린샷만 390px로 잘려 나와서
  멀쩡한 레이아웃이 "오른쪽이 잘린 것"처럼 보인다 — 이걸 버그로 오인하지 말 것.
  넘침 판정은 눈이 아니라 `document.body.scrollWidth` vs `documentElement.clientWidth`로 할 것.
- **CDP를 쓰면 위 함정이 통째로 사라진다 (2026-08-03 확인, 권장 방법)**: `--remote-debugging-port`로
  띄우고 `Emulation.setDeviceMetricsOverride{width:390,height:844,mobile:true}`를 보내면
  `clientWidth`가 실제로 390이 된다(iframe 우회 불필요). Node 24의 전역 `WebSocket`으로 바로 붙을 수 있음.
  이 방식이면 `--dump-dom` 대신 `Runtime.evaluate`로 아무 값이나 측정하고, 클릭·탭 전환까지 스크립트로 검증 가능.
  덤으로 **remote-debugging으로 띄운 Edge는 localhost 페이지의 외부 XHR도 통과시킨다** —
  `node serve.js`(:8804)에 붙이면 배포 전에 실데이터 렌더를 로컬에서 확인할 수 있다.
- `--virtual-time-budget`은 웹소켓으로 실시간 연결을 유지하는 사이트에서 **영원히 끝나지 않는다**
  (가상 시간이 진행되지 않음). 그런 페이지는 실제 `setTimeout` 대기로 렌더를 기다릴 것.
- CDP 로 여러 탭을 동시에 띄우면 **뒤에 가려진 탭의 폰 크기 TradingView 차트가 빈 채로** 찍힌다(2026-12-25). 버그로 오인하지 말고
  그 탭만 띄워 `Page.bringToFront` 후 다시 볼 것.

## PC ↔ 폰(클라우드) 동기화

PC 와 폰에서 번갈아 작업한다. **`main` 이 유일한 최신본**이다. `.claude/hooks/git-sync.js` 가 훅으로 돈다.

- 세션 시작·프롬프트마다 `origin/main` 을 자동으로 받는다(로컬 변경을 덮어쓰지 않는다).
- 완료한 작업: PC 에선 확인 → 커밋 → `git push origin main`. 클라우드 세션은 플랫폼이 정한 `claude/*` 브랜치에서 일하고, 커밋만 하면 응답 종료 시 훅이 `main` 에 올린다. 이 push 가 곧 GitHub Pages 자동 배포다.
- 미완성 작업: 응답을 끝낼 때 `node .claude/hooks/git-sync.js park "하던 일 / 다음 할 일"`. `wip-*` 브랜치에만 저장되고 `main` 은 그대로다. 새 파일은 이번 작업에 필요한 것만 뒤에 나열한다. ⚠️ public 리포이므로 메모·파일에 비밀값과 개인 데이터를 넣지 않는다.
- 사용자가 기기를 옮긴다고 하면 대화에서 결정한 내용까지 메모에 담아 `park` 한다.
- 이어받기: 세션 시작 때 미완성 작업이 안내되면 사용자에게 알린다. 이어서 하자고 하면 `resume <브랜치>`, 버리라고 하면 `drop <브랜치>`.
- PR 을 만들지 않는다. force push 하지 않는다. 미완성 상태로 커밋하지 않는다 — 클라우드에선 커밋이 응답 종료 시 곧바로 `main` 에 올라간다.
- 클라우드 세션에는 `.env.local`·`.mcp.json`·Supabase MCP 가 없고 네트워크도 허용 목록만 통과한다. DB 작업과 실데이터 확인은 PC 에서 한다.
