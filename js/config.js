/* ═══════════════════════════════════════════════════════════
   INVST://STOCK — 설정 파일
   심볼·목록·일정·기본값은 전부 여기서만 수정하면 됩니다. (로직 無)
   종목 이름 사전은 names.js 에 따로 있습니다.
═══════════════════════════════════════════════════════════ */
window.AppConfig = {

  /* localStorage 키 (watchlist 는 예전 버전과 같은 키·형식 — 저장해 둔 관심종목이 그대로 이어진다) */
  STORAGE: {
    apiKey:    'invst_api_key',
    watchlist: 'invst_watchlist',   // ["NASDAQ:NVDA", ...]
    holdings:  'invst_holdings',    // {"KRX:005930": {qty, avg}}
    theme:     'invst_theme',       // "dark" | "light"
    news:      'invst_news',        // 뉴스 캐시
    rank:      'invst_rank',        // 순위 탭 마지막 선택
    names:     'invst_names',       // 이름표에 아직 없는 내 종목의 이름 {"0158J0": "제논"}
  },

  /* 자동 갱신 간격(초) — 화면이 보일 때만 돈다 */
  REFRESH: {
    quotes: 30,          // 지수 띠 + 내 종목
    universe: 120,       // 시장 전체(종목 분포·업종·많이 움직인 종목) — 장중
    universeClosed: 1800,// 장이 닫혀 있을 때
    news: 600,
    live: 10,            // 국내 종목 현재가(중계 서버) — 장중에만
  },

  /* 국내 종목 실시간 시세 중계 서버(worker/quotes.js) 주소. 비워 두면 TradingView 의 20분 늦은 시세만 쓴다 */
  LIVE_URL: 'https://invest-stock-quotes.1226cjw.workers.dev/',

  /* 화면 위 지수 띠. 모두 스캐너 global 시장에서 한 번에 받는다.
     kind: idx(지수·포인트) · fx(환율) · rate(금리 %) · usd(달러 가격) */
  STRIP: [
    { sym: 'KRX:KOSPI',       label: '코스피',     kind: 'idx' },
    { sym: 'KRX:KOSDAQ',      label: '코스닥',     kind: 'idx' },
    { sym: 'SP:SPX',          label: 'S&P 500',    kind: 'idx' },
    { sym: 'NASDAQ:IXIC',     label: '나스닥',     kind: 'idx' },
    { sym: 'FX_IDC:USDKRW',   label: '달러/원',    kind: 'fx' },
    { sym: 'TVC:US10Y',       label: '미 10년 금리', kind: 'rate' },
    { sym: 'TVC:VIX',         label: '공포지수',   kind: 'idx' },
    { sym: 'DJ:DJI',          label: '다우존스',   kind: 'idx' },
    { sym: 'TVC:USOIL',       label: '국제유가',   kind: 'usd' },
    { sym: 'TVC:GOLD',        label: '금',         kind: 'usd' },
    { sym: 'BINANCE:BTCUSDT', label: '비트코인',   kind: 'usd' },
  ],

  /* 홈의 두 시장 블록. indexes 의 topic 은 문장에 쓰는 조사까지 붙인 이름 */
  MARKETS: {
    kr: {
      label: '국내', cur: 'KRW', tz: 'Asia/Seoul', open: 540, close: 930, statusSym: 'KRX:KOSPI', delay: 20,
      indexes: [
        { sym: 'KRX:KOSPI',  uni: 'KRX:KOSPI',  label: '코스피', topic: '코스피는' },
        { sym: 'KRX:KOSDAQ', uni: 'KRX:KOSDAQ', label: '코스닥', topic: '코스닥은' },
      ],
      limitPct: 29,          // 상·하한가 근사 — 호가 단위 탓에 정확히 ±30%가 찍히지 않음
      moverMinCap: 1e11,     // '많이 움직인 종목'에서 뺄 소형주 기준 (1,000억 원)
    },
    us: {
      label: '미국', cur: 'USD', tz: 'America/New_York', open: 570, close: 960, statusSym: 'SP:SPX', delay: 15,
      pre: 240, after: 1200,
      indexes: [
        { sym: 'SP:SPX',     uni: 'SP:SPX',     label: 'S&P 500',   topic: 'S&P 500은' },
        { sym: 'NASDAQ:NDX', uni: 'NASDAQ:NDX', label: '나스닥 100', topic: '나스닥 100은' },
      ],
      moverMinCap: 0,
    },
  },

  /* 종목 분포 막대의 구간 경계(%) — 가운데(0%)는 따로 센다 */
  DIST_EDGES: [1, 3, 5],

  /* 시장 온도 = 오른 종목 ÷ (오른+내린) × 100 */
  TEMP: [[75, '과열'], [60, '강세'], [40, '중립'], [25, '약세'], [0, '공포']],

  /* 홈의 '환율·금리·해외' 표 */
  WORLD: [
    ['환율·금리', [
      ['FX_IDC:USDKRW', '달러/원', 'fx'], ['TVC:DXY', '달러 가치(DXY)', 'idx'],
      ['TVC:US10Y', '미국 10년 금리', 'rate'], ['TVC:VIX', '공포지수(VIX)', 'idx'],
    ]],
    ['원자재·코인', [
      ['TVC:USOIL', '국제유가(WTI)', 'usd'], ['TVC:GOLD', '금', 'usd'], ['BINANCE:BTCUSDT', '비트코인', 'usd'],
    ]],
    ['아시아·유럽', [
      ['TVC:NI225', '일본 닛케이', 'idx'], ['TVC:HSI', '홍콩 항셍', 'idx'], ['XETR:DAX', '독일 DAX', 'idx'], ['TVC:UKX', '영국 FTSE', 'idx'],
    ]],
  ],

  /* 지수 탭 목록 — [심볼, 이름, 종류] */
  CHART_GROUPS: [
    ['국내', [
      ['KRX:KOSPI', '코스피', 'idx'], ['KRX:KOSDAQ', '코스닥', 'idx'], ['KRX:KOSPI200', '코스피 200', 'idx'],
    ]],
    ['미국', [
      ['SP:SPX', 'S&P 500', 'idx'], ['NASDAQ:NDX', '나스닥 100', 'idx'], ['DJ:DJI', '다우존스', 'idx'],
      ['TVC:RUT', '러셀 2000', 'idx'], ['TVC:VIX', '공포지수(VIX)', 'idx'],
    ]],
    ['환율·금리', [
      ['FX_IDC:USDKRW', '달러/원', 'fx'], ['TVC:DXY', '달러 가치(DXY)', 'idx'], ['TVC:US10Y', '미국 10년 금리', 'rate'],
    ]],
    ['원자재·코인', [
      ['TVC:USOIL', '국제유가(WTI)', 'usd'], ['TVC:GOLD', '금', 'usd'], ['BINANCE:BTCUSDT', '비트코인', 'usd'],
    ]],
    ['아시아·유럽', [
      ['TVC:NI225', '일본 닛케이', 'idx'], ['TVC:HSI', '홍콩 항셍', 'idx'], ['XETR:DAX', '독일 DAX', 'idx'], ['TVC:UKX', '영국 FTSE', 'idx'],
    ]],
  ],

  /* ⚠ TradingView 무료 차트 위젯이 막는 심볼 → 위젯에서 열리는 대체 심볼 (2026-10-08 실측)
     시세(스캐너)는 원래 심볼로 정상 조회되므로 차트를 그릴 때만 바꾼다.
     KRX:* 는 대체가 없어 네이버 이미지 차트로 그린다 (widgets.js 의 krxChart) */
  WIDGET_ALIAS: {
    'SP:SPX': 'FOREXCOM:SPXUSD', 'NASDAQ:NDX': 'FOREXCOM:NSXUSD', 'NASDAQ:IXIC': 'FOREXCOM:NSXUSD',
    'DJ:DJI': 'FOREXCOM:DJI', 'TVC:RUT': 'FOREXCOM:US2000', 'TVC:VIX': 'CAPITALCOM:VIX',
    'TVC:US10Y': 'FRED:DGS10', 'TVC:DXY': 'CAPITALCOM:DXY', 'TVC:NI225': 'FOREXCOM:JP225',
    'TVC:HSI': 'FOREXCOM:HKXHKD', 'TVC:UKX': 'FOREXCOM:UKXGBP',
  },
  /* 대체 심볼이 원래 지수와 조금 다를 때 차트 아래에 보여줄 안내 */
  WIDGET_NOTE: {
    'NASDAQ:IXIC': '차트는 나스닥 100 지수로 대신 보여줍니다.',
    'TVC:VIX': '차트는 VIX 선물 가격이라 위 숫자와 조금 다를 수 있습니다.',
    'TVC:US10Y': '차트는 하루 한 번 갱신되는 공식 금리입니다.',
  },

  /* 업종 지도 */
  SECTOR: {
    markets: {
      kr: [['KRX:KOSPI', '코스피'], ['KRX:KOSPI200', '코스피 200'], ['KRX:KOSDAQ', '코스닥'], ['KRX:KOSDAQ150', '코스닥 150']],
      us: [['SP:SPX', 'S&P 500'], ['NASDAQ:NDX', '나스닥 100'], ['DJ:DJI', '다우존스']],
    },
    maxTiles: 180,        // 지도에 그릴 시총 상위 종목 수 (업종 평균은 전체 종목으로 계산)
    /* [키, 라벨, 색이 가장 진해지는 등락률(%)] */
    periods: [['chg', '오늘', 3], ['w', '1주', 7], ['m', '1개월', 15], ['ytd', '올해', 50]],
    ko: {
      'Electronic Technology': '반도체·전자', 'Technology Services': '소프트웨어·인터넷', 'Finance': '금융',
      'Health Technology': '제약·바이오', 'Health Services': '의료 서비스', 'Consumer Durables': '자동차·내구재',
      'Consumer Non-Durables': '식품·생활용품', 'Consumer Services': '미디어·레저', 'Producer Manufacturing': '기계·장비',
      'Process Industries': '화학·소재', 'Industrial Services': '건설·엔지니어링', 'Commercial Services': '기업 서비스',
      'Distribution Services': '도매·유통', 'Retail Trade': '소매', 'Transportation': '운송', 'Utilities': '전기·가스',
      'Energy Minerals': '석유·에너지', 'Non-Energy Minerals': '철강·광물', 'Communications': '통신', 'Miscellaneous': '기타',
    },
  },

  /* 순위 탭 (스캐너 API) */
  RANK: {
    step: 30, max: 120,
    markets: {
      kr: {
        label: '국내', scan: 'korea', cur: 'KRW', smallCap: 1e11, smallLabel: '시총 1,000억 원 미만 빼기',
        universes: [['all', '전체', null], ['kospi', '코스피', 'KRX:KOSPI'], ['kosdaq', '코스닥', 'KRX:KOSDAQ']],
        filter: [
          { left: 'type', operation: 'equal', right: 'stock' },
          { left: 'subtype', operation: 'in_range', right: ['common'] },
          { left: 'volume', operation: 'greater', right: 10000 },
        ],
      },
      us: {
        label: '미국', scan: 'america', cur: 'USD', smallCap: 1e9, smallLabel: '시총 10억 달러 미만 빼기',
        universes: [['all', '전체', null], ['spx', 'S&P 500', 'SP:SPX'], ['ndx', '나스닥 100', 'NASDAQ:NDX']],
        filter: [
          { left: 'type', operation: 'equal', right: 'stock' },
          { left: 'subtype', operation: 'in_range', right: ['common'] },
          { left: 'exchange', operation: 'in_range', right: ['NASDAQ', 'NYSE', 'AMEX'] },
          { left: 'close', operation: 'greater', right: 2 },
          { left: 'volume', operation: 'greater', right: 100000 },
        ],
      },
    },
    /* extra: 표의 마지막 열에 보여줄 값 · forceSmall: 소형주 제외를 항상 적용 */
    screens: [
      { key: 'up',     label: '많이 오른',   sortBy: 'change', order: 'desc', help: '오늘 등락률이 높은 순서' },
      { key: 'down',   label: '많이 내린',   sortBy: 'change', order: 'asc',  help: '오늘 등락률이 낮은 순서' },
      { key: 'value',  label: '거래대금',    sortBy: 'Value.Traded', order: 'desc', help: '오늘 돈이 가장 많이 오간 순서' },
      { key: 'relvol', label: '거래 급증',   sortBy: 'relative_volume_10d_calc', order: 'desc', extra: 'relvol', forceSmall: true, help: '평소(최근 10일 평균)보다 거래가 몇 배 늘었는지' },
      { key: 'high',   label: '52주 신고가', sortBy: 'market_cap_basic', order: 'desc', help: '오늘 최근 1년 중 가장 높은 가격을 찍은 종목',
        filter: [{ left: 'price_52_week_high', operation: 'eless', right: 'high' }] },
      { key: 'low',    label: '52주 신저가', sortBy: 'market_cap_basic', order: 'desc', help: '오늘 최근 1년 중 가장 낮은 가격을 찍은 종목',
        filter: [{ left: 'price_52_week_low', operation: 'egreater', right: 'low' }] },
      { key: 'div',    label: '고배당',      sortBy: 'dividends_yield_current', order: 'desc', extra: 'div', forceSmall: true, help: '배당수익률 3~15% 종목. 주가가 급락해 높아 보이는 경우도 있습니다',
        filter: [{ left: 'dividends_yield_current', operation: 'in_range', right: [3, 15] }] },
      { key: 'per',    label: '저PER',       sortBy: 'market_cap_basic', order: 'desc', extra: 'per', help: 'PER(주가÷주당순이익) 1~10배 종목을 시총 순으로',
        filter: [{ left: 'price_earnings_ttm', operation: 'in_range', right: [1, 10] }] },
      { key: 'cap',    label: '시가총액',    sortBy: 'market_cap_basic', order: 'desc', help: '회사 덩치(주가×주식 수)가 큰 순서' },
    ],
  },

  /* 한국어 증시 뉴스. 언론사 RSS 는 브라우저에서 직접 못 받아(CORS) rss2json 을 거친다.
     보내는 것은 아래 공개 주소뿐 — 개인 정보는 나가지 않는다 */
  NEWS: {
    proxy: 'https://api.rss2json.com/v1/api.json?rss_url=',
    feeds: [
      ['https://www.yna.co.kr/rss/market.xml', '연합뉴스'],
      ['https://www.mk.co.kr/rss/50200011/', '매일경제'],
      ['https://www.hankyung.com/feed/finance', '한국경제'],
    ],
    skip: /^\[(인사|부고|표|게시판|동정|그래픽)\]/,   // 투자와 무관한 단신
    max: 12,
  },

  /* ── 일정 ────────────────────────────────────────────
     매년 12월에 다음 해 날짜를 채울 것. 화면은 옵션만기일과 내 종목 실적일을 스스로 계산해 합친다.
     확인 2026-12-25:
       fomc  연준 2026-11-12 수정 발표 (12월 회의 없음, 10/26~27 은 금리 결정 없는 회의라 제외)
       cpi·jobs  미국 노동통계국 발표 일정표
       bok   SBS Biz 2026-10-29 보도 (한국은행 의결) — 한국은행 누리집에서 직접 확인하지는 못함
       휴장(미국) NYSE 공식 · 휴장(국내) 관공서 공휴일 기준, 2026년 말·2027-01-04 개장 시각은 거래소 공지 보도 */
  CALENDAR: {
    until: '2027-12-31',
    fomc: ['2027-01-27', '2027-03-17', '2027-04-28', '2027-06-09', '2027-07-28', '2027-09-15', '2027-11-17'],
    cpi:  ['2027-01-13', '2027-02-11', '2027-03-10', '2027-04-13', '2027-05-12', '2027-06-10', '2027-07-14', '2027-08-11', '2027-09-14', '2027-10-14', '2027-11-10', '2027-12-10'],
    jobs: ['2027-01-08', '2027-02-05', '2027-03-05', '2027-04-02', '2027-05-07', '2027-06-04', '2027-07-02', '2027-08-06', '2027-09-03', '2027-10-08', '2027-11-05', '2027-12-03'],
    bok:  ['2027-01-14', '2027-02-25', '2027-04-09', '2027-05-27', '2027-07-15', '2027-08-26', '2027-10-15', '2027-11-25'],
    holidays: {
      kr: {
        '2026-12-25': '성탄절', '2026-12-31': '연말 휴장', '2027-01-01': '신정', '2027-02-08': '설 연휴', '2027-02-09': '설 대체휴일',
        '2027-03-01': '삼일절', '2027-05-03': '노동절 대체휴일', '2027-05-05': '어린이날', '2027-05-13': '부처님오신날',
        '2027-07-19': '제헌절 대체휴일', '2027-08-16': '광복절 대체휴일', '2027-09-14': '추석 연휴', '2027-09-15': '추석',
        '2027-09-16': '추석 연휴', '2027-10-04': '개천절 대체휴일', '2027-10-11': '한글날 대체휴일', '2027-12-27': '성탄절 대체휴일',
        '2027-12-31': '연말 휴장',
      },
      us: {
        '2026-12-25': '성탄절', '2027-01-01': '신정', '2027-01-18': '마틴 루서 킹의 날', '2027-02-15': '대통령의 날',
        '2027-03-26': '성금요일', '2027-05-31': '메모리얼데이', '2027-06-18': '노예해방일', '2027-07-05': '독립기념일 대체',
        '2027-09-06': '노동절', '2027-11-25': '추수감사절', '2027-12-24': '성탄절 대체',
      },
    },
    /* 평소와 다른 개장·폐장 시각 (현지 시각, 분 단위) */
    hours: {
      kr: { '2027-01-04': { open: 600 } },
      us: { '2026-12-24': { close: 780 }, '2027-11-26': { close: 780 } },
    },
    extra: [
      { date: '2026-12-28', title: '12월 배당주 매수 마지막 날', why: '이날까지 사야 12월 기준 배당을 받는 회사가 많습니다. 29일에는 배당만큼 주가가 낮게 시작할 수 있습니다.' },
      { date: '2026-12-30', title: '올해 국내 증시 마지막 거래일', why: '31일은 휴장하고, 새해 첫 거래는 1월 4일 오전 10시에 시작합니다.' },
    ],
  },

  /* AI 분석 대상 프리셋 */
  AI_TARGETS: [
    'S&P 500', '나스닥', '다우존스', '코스피', '코스닥',
    '미국 반도체 섹터', '미국 빅테크', '국내 반도체 섹터',
    '국내 2차전지 섹터', '국내 바이오 섹터',
    '원달러 환율', '미국 국채 금리', '유가(WTI)', '비트코인',
  ],

  /* Claude API 설정 — 웹 서비스로 확장 시 endpoint만 자체 프록시 서버로 교체 */
  AI: {
    endpoint: 'https://api.anthropic.com/v1/messages',
    model: 'claude-opus-5-5',
    maxTokens: 16000,
    maxWebSearches: 8,
    maxContinuations: 4,   // pause_turn(서버측 검색 루프 일시정지) 이어받기 횟수
  },

  /* 처음 여는 사람에게 보여줄 내 종목 */
  DEFAULT_WATCHLIST: ['NASDAQ:NVDA', 'NASDAQ:AAPL', 'NASDAQ:TSLA', 'KRX:005930', 'KRX:000660'],
};
