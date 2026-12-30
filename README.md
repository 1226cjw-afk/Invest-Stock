# INVST://STOCK — 투자 참고 페이지

국내·미국 증시와 내 종목을 한 화면에서 보는 개인용 웹페이지. 서버도 빌드도 없는 정적 페이지다.

- 배포본: https://1226cjw-afk.github.io/Invest-Stock/ (`main` 에 푸시하면 1~2분 뒤 자동 반영)
- 로컬: `index.html` 더블클릭. 또는 `node serve.js` → http://localhost:8804

> 모든 내용은 투자 **참고용**이다. 매매 신호도 AI 리포트도 매매 권유가 아니다.

## 화면

| 화면 | 내용 |
|---|---|
| 홈 | 국내·미국 시장을 한 문장으로 요약 + 종목 등락 분포 · 내 종목 · 많이 움직인 종목 · 일정 · 뉴스 · 환율/금리/해외 |
| 내 종목 | 관심·보유 종목의 시세, 1년 가격 위치, 기간별 매매 신호, 평가손익. 기기 간 옮기기 링크 |
| 순위 | 많이 오른/내린 · 거래대금 · 거래 급증 · 52주 신고가/신저가 · 고배당 · 저PER · 시가총액 |
| 업종 | 업종별 평균 등락 + 종목 지도(국내·미국 같은 색 기준). 업종을 누르면 그 업종만 확대 |
| 지수 | 주요 지수·환율·금리·원자재의 지금 값과 차트 |
| 리포트 | Claude Code 세션에서 저장한 시장 분석 |

어디서나: 위쪽 **종목 검색**(단축키 `/`), 종목을 누르면 **종목 창**(차트·수익률·1년 범위·매매 신호·PER 등),
별표로 내 종목에 담기, 밝은/어두운 화면 전환. 폰에서는 아래쪽 탭으로 이동하고 뒤로 가기로 창이 닫힌다.

내 종목·매수가는 **각 브라우저에만** 저장된다. 다른 기기로는 ‘내 종목 → 기기 간 옮기기’ 링크로 복사한다
(내용이 주소의 `#` 뒤에 들어가 서버로 전송되지 않는다. 매수가가 담기니 남에게 보내지 말 것).

### API 키 없이 AI 분석 쓰기
이 폴더에서 Claude Code를 열고 "오늘 코스피 왜 빠졌는지 분석해줘"처럼 물으면 웹 검색으로 리포트를 쓰고
`reports/`(원본)와 `js/reports-data.js`(화면용)에 저장한다. 규칙은 `CLAUDE.md`.

## 폴더 구조

```
index.html          뼈대와 스크립트 로드 순서
css/app.css         색·글꼴 토큰(:root) + 전체 스타일
js/config.js        ★ 심볼·목록·조건·일정·휴장일 (로직 없음)
js/names.js         종목 표시 이름 (법인명 → 부르는 이름, 미국 티커 → 한글)
js/names-kr.js      국내 종목 이름표 (tools/make-names.js 가 생성, 직접 고치지 않음)
js/reports-data.js  AI 리포트
js/core.js          App: 화면 등록·이동, 창, 저장, 숫자 표기, 장 운영 상태
js/data.js          AppData: 시세 요청과 계산(분포·업종·한 줄 요약·일정·뉴스·검색)
js/widgets.js       차트, 매매 신호, 종목 지도, 리포트 변환
js/detail.js        종목 창 · 검색 창 · 목록 창
js/strip.js         위쪽 지수 띠, 연결 끊김 안내
js/ai-client.js     Claude API 호출(지금은 쓰는 화면 없음 — 웹 확장 대비 보존)
js/pages/*.js       화면 1개 = 파일 1개
tools/check.js      계산·문구·일정 자동 점검 (node tools/check.js)
tools/stamp.js      버전 표시 갱신, 커밋 전에 매번 (node tools/stamp.js)
tools/make-names.js 국내 종목 이름표 새로 받기
tools/make-icons.js 홈 화면 아이콘 생성
```

ES module 대신 전역(`App`·`AppData`·`AppConfig`)을 쓰는 이유: 더블클릭(`file://`)으로 열면 브라우저가 module 을 막는다.

## 고치는 법

- **지수·심볼·순위 조건·업종 이름**: `js/config.js`. 한국은 `KRX:005930`, 미국은 `NASDAQ:NVDA`·`NYSE:KO` 형식.
- **종목 이름 표기**: `js/names.js`. 새 상장·사명 변경은 `node tools/make-names.js` 로 이름표를 새로 받는다.
- **일정·휴장일 (매년 12월)**: `config.js` 의 `CALENDAR` 에 다음 해 날짜를 넣고 `until` 을 바꾼다. 끝나기 45일 전부터 `tools/check.js` 가 알려준다.
- **새 화면**: `js/pages/이름.js` 를 만들고 `index.html` 에 script 한 줄.
  ```js
  (function () {
    App.registerPage({
      id: 'my', label: '내 화면', icon: 'chart', order: 70,
      html: '<header class="ph"><h1>내 화면</h1></header><div id="my-box"></div>',
      init() { App.chart('my-box', 'NASDAQ:NVDA'); },   // 처음 열 때 1회. 국내 종목은 알아서 네이버 차트로 바뀐다
      show() {},                                        // 열릴 때마다
    });
  })();
  ```
- **색**: `css/app.css` 의 `:root`(어두운 화면)와 `[data-theme=light]`. 색은 오르내림에만 쓴다.

## 데이터 출처와 한계

- 시세·순위·매매 신호: TradingView 공개 스캐너 API. 국내 20분, 미국 15분까지 늦을 수 있다.
- 국내 종목 현재가(내 종목·종목 창): 장중 10초마다 네이버 시세를 `worker/quotes.js`(Cloudflare Workers 중계, 주소는 `config.js` 의 `LIVE_URL`)로 받아 덧씌운다. 비공식 API 라 막힐 수 있고, 막히면 1분 뒤 위의 20분 늦은 시세로 돌아간다.
- 미국·해외 차트: TradingView 무료 위젯. 국내 차트: 네이버 금융 **이미지**(확대·지표 추가 불가).
- 뉴스: 연합뉴스·매일경제·한국경제 RSS 를 rss2json.com 이 중계한다(브라우저가 직접 못 받음). 중계가 멈추면 네이버 증권 링크로 대신한다.
- 다른 사람도 쓰는 서비스로 키우려면: 자체 중계 서버(국내 캔들·뉴스·AI 키 보관)가 먼저 필요하다.
