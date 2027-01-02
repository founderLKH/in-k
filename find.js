// IN-K's quick search: one small index for the guides, the tools and the app's guides.
// It needs no server and no network: the list below is the whole index. The homepage, /guides/ and /tools/ load this file.
// Each row: kind (g = guide, t = tool, a = guide in the app), address, title, one line, words people may type (any language).
(() => {
  'use strict';
  const me = document.currentScript || document.querySelector('script[src*="find.js"]');
  const base = new URL('.', me && me.src ? me.src : location.href).href;

  // One small style for the search boxes and their results, in the colours the pages already use
  if (!document.getElementById('inkfind-css')) {
    const st = document.createElement('style'); st.id = 'inkfind-css';
    st.textContent = '.inkfind{font:inherit;color:inherit;text-align:start}' +
      '.inkfind-bar{position:relative;margin:0}' +
      '.inkfind-bar svg{position:absolute;inset-inline-start:14px;top:15px;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;pointer-events:none}' +
      '.inkfind-in{display:block;width:100%;height:52px;margin:0;border:1.5px solid var(--ink);border-radius:6px;background:var(--field,var(--card,#fff));color:var(--ink);font:inherit;font-size:17px;padding-block:0;padding-inline:44px 48px}' +
      '.inkfind-in::placeholder{color:var(--soft);opacity:1}' +
      '.inkfind-in::-webkit-search-cancel-button{-webkit-appearance:none;display:none}' +
      '.inkfind-clr{position:absolute;inset-inline-end:4px;top:4px;width:44px;height:44px;margin:0;padding:0;border:0;border-radius:4px;background:none;color:var(--soft);font:inherit;font-size:26px;line-height:1;cursor:pointer}' +
      '.inkfind-clr[hidden]{display:none}' +
      '.inkfind-stat{margin:10px 2px 0;font-size:14px;line-height:1.4;color:var(--soft)}' +
      '.inkfind-none{margin:10px 2px 0;font-size:15px;line-height:1.45}' +
      '.inkfind-out[hidden],.inkfind-res[hidden]{display:none}' +
      '.inkfind-res{list-style:none;margin:6px 0 0;padding:0}' +
      '.inkfind-res li{border-bottom:1px solid var(--line)}' +
      '.inkfind-res a{display:block;padding:12px 2px;text-decoration:none;color:inherit}' +
      '.inkfind-res small{display:block;font-size:13px;font-weight:700;line-height:1.3;color:var(--red)}' +
      '.inkfind-res b{display:block;font-weight:600;line-height:1.35}' +
      '.inkfind-res span{display:block;font-size:15px;line-height:1.45;color:var(--soft)}' +
      '.inkfind-res .inkfind-app a{color:var(--red);font-weight:600}' +
      '.inkfind-panel{width:min(100%,460px);max-width:100%;overflow-wrap:anywhere}';
    document.head.appendChild(st);
  }

  const RAW = [
    ['g', 'guides/arrival-card/', 'Korea e-Arrival Card Guide (2027)', 'Site status, the paper card, K-ETA and visa basics.', 'e-arrival earrival arrival card arrivalcard entry papers k-eta keta eta visa immigration passport travel entry e-arrivalcard.go.kr land 입국신고서 전자입국신고 입국심사 비자 여권 签证 入境 入境卡 电子入境卡 护照 入国 ビザ 入境カード'],
    ['g', 'guides/bank-account-without-arc/', 'Opening a Bank Account in Korea Without an ARC', 'Before and after the residence card, what to bring, sending money.', 'bank account bank-account arc residence card alien registration foreigner id passport open account transfer remittance wire sending money hana woori shinhan kb kookmin toss 은행 계좌 통장 개설 송금 환전 외국인등록증 银行 账户 开户 汇款 转账 登陆证 外国人登录证 銀行 口座 送金 cuenta banco'],
    ['g', 'guides/apps-without-arc/', 'Korea Apps Without ARC (2027): Phone, ID & Card Matrix', 'Which apps work with only a passport, and which need an ARC, a 010 phone or a Korean card.', 'apps app arc without arc passport phone number 010 korean card id verification pass coupang baemin kakao naver taxi delivery banking which apps work 핸드폰 번호 본인인증 카드 어플 앱 쿠팡 배민 카톡 应用 手机号 认证 银行卡 外卖 打车 软件 アプリ 認証'],
    ['g', 'guides/trash-recycling-korea/', 'Korea Trash and Recycling Guide', 'Official bags, food waste, recycling, bulky items, 230 towns.', 'trash garbage rubbish recycling recycle bag bags jongnyangje food waste bulky furniture sofa mattress electronics bins pickup day schedule waste 분리수거 종량제 종량제봉투 음식물 쓰레기 재활용 가구 대형폐기물 버리는날 요일 垃圾 分类 回收 垃圾袋 厨余 大件 家具 ゴミ 分別 回収 rác sampah basura мусор قمامة'],
    ['g', 'guides/regional-visa-2027/', 'Korea Regional Visa (광역형 비자), 2027', 'What is confirmed about the 광역형 비자 in force from 1 January 2027.', 'regional visa 광역형 비자 지방 비자 2027 f-2-r f2r e-7 d-2 population decline area study work province city residence korea visa 签证 地方 地区 ビザ 地域'],
    ['g', 'guides/transit-cards-korea/', 'Korea Transit Cards Guide: T-money, iPhone Top-Up, Climate Card and AREX', 'T-money, Climate Card, WOWPASS, K-Pass, AREX and which cards top up T-money on an iPhone.', 't-money tmoney t money transit card bus subway metro train climate card 기후동행카드 wowpass k-pass kpass arex airport train iphone apple wallet top up recharge cash fare 교통카드 티머니 버스 지하철 환승 충전 交通卡 公交 地铁 充值 苹果 苹果钱包 カード チャージ'],
    ['g', 'guides/learn-korean-with-ai/', 'Learn Korean with AI (Free): 7 Copy-Paste Tutor Prompts', 'Free prompts for Claude, ChatGPT or Gemini: everyday words, grammar, speaking and daily practice.', 'learn korean language study ai prompt prompts chatgpt claude gemini tutor hangul grammar speaking practice phrases 한국어 배우기 한국어 공부 언어 프롬프트 튜터 회화 문법 学韩语 韩语 学习 语言 提示词 韓国語 勉強'],
    ['g', 'guides/embassies-korea/', 'Foreign Embassies and Consulates in Korea (2027)', '127 embassies and consulates with address, phone, website and map links, from MOFA.', 'embassy embassies consulate consulates ambassador foreign mission mofa list abroad passport help 대사관 영사관 대사 大使馆 领事馆 使领馆 大使館 領事館 سفارة embajada посольство'],
    ['g', 'guides/how-to-read-korean-bills/', 'How to Read Korean Utility Bills: Electricity, Gas, Water and Maintenance Fees', 'Electricity, city gas, water and maintenance fee bills line by line, with a 1·2·3 payment checklist.', 'bills bill utility electricity power gas city gas water maintenance fee management fee kepco kogas reading pay autopay boiler heating 고지서 전기세 전기요금 가스비 도시가스 수도세 수도요금 관리비 납부 자동이체 동절기 보일러 账单 电费 燃气 水费 物业费 管理费 缴纳 料金 電気 ガス 水道 管理費 factura'],

    ['t', 'tools/arc-deadline/', 'Korea ARC Registration Deadline Calculator', 'Enter the day you arrived: your 90-day foreigner registration deadline, days left and when to book HiKorea.', 'arc deadline calculator 90 days foreigner registration alien registration residence card hikorea booking date when to register day count d-day 외국인등록 기간 계산 외국인등록증 90일 마감 디데이 예약 外国人登录 期限 计算 90天 計算'],
    ['t', 'tools/tax-refund/', 'Korea Tax Refund Calculator', 'Estimate your Korea tax refund: the 15,000 won minimum, limits and the Global Tax Free refund table.', 'tax refund vat calculator receipt shopping tax free taxfree gtf global tax free minimum 15000 won 환급 세금환급 부가세 면세 택스리펀 계산기 退税 免税 计算 消費税 還付'],
    ['t', 'tools/korea-holidays/', 'Korea 2027 Public Holiday and Business Day Check', 'Pick a date: a 2027 Korean public holiday or weekend, whether banks and offices open, the next business day.', 'holiday holidays public holiday business day bank open closed seollal chuseok lunar new year christmas substitute holiday calendar 2027 공휴일 휴일 설날 추석 대체공휴일 연휴 은행 영업일 节假日 公休日 假期 春节 中秋 银行 营业日 祝日 休み 銀行'],
    ['t', 'free/', 'Korea Subway and Train Map (.kml)', 'A free KML file of 1,152 subway and train stations; import it into Google My Maps or Google Earth.', 'kml map subway train station google my maps google earth 1152 stations railway rail download offline 지하철 노선도 지도 역 地铁 地图 线路 站 路线 地図'],
    ['t', 'cheatsheet/', 'Korea Survival Cheat Sheet (PDF)', '12 phone pages: airport, taxi and pharmacy cards, food allergy cards and emergency numbers. Works offline.', 'cheat sheet cheatsheet pdf download phone pages phrasebook phrases korean phrases taxi card pharmacy card allergy card emergency numbers offline 치트시트 요약 문장 카드 生存 手册 下载 短语 卡片 チートシート'],

    ['a', 'app/#travel-entry', 'Before you fly: entry papers', 'Visa, K-ETA and arrival card', 'entry papers e-arrival k-eta visa arrival card immigration 입국 비자 입국신고서 入境 签证 入国', 'u_entry'],
    ['a', 'app/#living-arc', 'First 3 months: residence card', 'HiKorea, documents, address', 'arc residence card alien registration hikorea immigration address 외국인등록증 외국인등록 하이코리아 체류지 外国人登录证 登录证 出入境 地址 外国人登録証', 'u_arc'],
    ['a', 'app/#living-med', 'Clinics and pharmacies', 'English help, words for the pharmacist', 'hospital clinic doctor pharmacy medicine pharmacist dentist dental emergency room sick fever cold pain prescription 병원 의원 약국 약 의사 치과 응급실 감기 열 두통 처방 医院 诊所 药店 药 医生 牙医 急诊 发烧 感冒 病院 クリニック 薬局 薬', 'g_living_med'],
    ['a', 'app/#need-care', 'Sick at night or on a holiday', 'Open clinics and pharmacies, interpreter', 'night pharmacy holiday sunday late night emergency room e-gen interpreter 야간 약국 휴일 일요일 응급실 소아과 달빛통역 夜间 药店 急诊 假日 深夜', 'u_care'],
    ['a', 'app/#living-buttons', 'Korean buttons: boiler, trash bags, kiosk', 'The Korean words you see at home and in shops', 'boiler ondol heating hot water floor heating panel kiosk keypad buttons trash bag food waste card cash takeout 보일러 난방 온돌 온수 실외기 키오스크 버튼 종량제봉투 음식물 카드결제 포장 锅炉 地暖 暖气 热水 自助点餐 按钮 垃圾袋 打包 ボイラー 暖房', 'g_living_buttons'],
    ['a', 'app/#living-utility', 'Bills: power, gas, water, internet', 'KEPCO, city gas, water, internet, moving out', 'bill bills electricity gas water internet kepco autopay maintenance utility moving 고지서 전기 가스 수도 인터넷 관리비 자동이체 이사 电费 燃气 水费 网费 账单 自动扣款 電気 ガス 水道', 'g_living_utility'],
    ['a', 'app/#living-money', 'Bank and sending money', 'Accounts, fees, safe services', 'bank account transfer remittance send money abroad exchange atm foreign card 은행 계좌 송금 환전 해외송금 银行 账户 汇款 换钱 转账 銀行 口座 送金', 'g_living_money'],
    ['a', 'app/#travel-sim', 'SIM, eSIM and Wi-Fi', 'Which one to buy, and where', 'sim usim esim wifi wi-fi data internet phone number roaming prepaid 010 airport 유심 이심 데이터 와이파이 로밍 手机卡 流量 上网 漫游 无线网 电话卡 カード データ', 'g_travel_sim'],
    ['a', 'app/#travel-card', 'Transit cards', 'Which card fits my trip, and how to top up', 't-money tmoney transit card bus subway climate card wowpass k-pass arex iphone top up recharge 교통카드 티머니 지하철 버스 충전 交通卡 地铁 公交 充值', 'g_travel_card'],
    ['a', 'app/#trash', 'Trash guide', 'Three steps, and the days for 230 towns', 'trash garbage recycling bags food waste bulky 230 towns 쓰레기 분리수거 종량제 음식물 대형폐기물 버리는 날 垃圾 分类 回收 垃圾袋 ゴミ', 'u_vtrash'],
    ['a', 'app/#living-tax', 'Tax and health insurance', 'Year-end settlement, NHIS bill', 'tax nhis health insurance national insurance year-end settlement 월급 연말정산 건강보험 건보 보험료 세금 税 保险 年终结算 健康保险 税金', 'u_tax'],
    ['a', 'app/#numbers', 'Phone numbers', '119, 112, 1330, 1345 and more', 'phone numbers emergency police ambulance fire 119 112 1330 1345 1366 109 helpline call 번호 전화 응급 경찰 소방 电话 号码 紧急 报警 急救 電話番号 救急', 'u_vnums'],
    ['a', 'app/#need-lost', 'Lost something', 'Bag, phone, passport, cards', 'lost found wallet bag phone passport card missing lost112 police report 분실 유실물 지갑 가방 여권 카드 잃어버렸 丢失 遗失 失物 钱包 护照 丢', 'u_lost'],
    ['a', 'app/#living-work', 'Work and visas', 'E-2, D-2, D-10, E-7', 'work visa job employment e-2 e-7 d-10 d-2 part time 알바 취업 비자 일자리 직업 工作 就业 打工 签证', 'u_work'],
    ['a', 'app/#study-visa', 'Student visa: D-2 or D-4', 'Which one, papers, proof of money', 'student visa d-2 d-4 study university college language school topik 유학 학생비자 어학당 대학교 留学 学生签证 语学堂 大学', 'u_visa'],
    ['a', 'app/#living-home', 'Finding a home', 'Deposit, lease, one-room', 'home rent room apartment one-room studio deposit jeonse wolse lease landlord 부동산 원룸 월세 전세 보증금 계약 집 租房 房子 押金 全租 月租', 'u_home'],
    ['a', 'app/#living-drive', 'Driving in Korea', 'Licence, rental car, international permit', 'drive driving licence license car rental international driving permit idp 운전 면허 운전면허 렌터카 국제운전면허 驾照 开车 租车 国际驾照 運転 免許', 'u_drive'],
    ['a', 'app/#living-kids', 'Children: school and vaccines', 'School, daycare, vaccination', 'child children kid baby school elementary kindergarten daycare vaccine vaccination 아이 아기 학교 초등학교 유치원 어린이집 예방접종 孩子 儿童 学校 疫苗 入学', 'g_living_kids'],
    ['a', 'app/#living-scam', 'Scams and illegal jobs', 'Calls, bank accounts, cash jobs, deposits', 'scam fraud phishing voice phishing money mule illegal job 사기 보이스피싱 불법 알바 대포통장 诈骗 电话诈骗 非法兼职 账户', 'g_living_scam'],
    ['a', 'app/#travel-cash', 'Changing money', 'Banks, exchange shops, kiosks, ATMs', 'money exchange currency atm withdraw cash won dollar 환전 현금 인출 환율 달러 위안 엔화 换钱 兑换 取款 汇率 现金 ATM', 'g_travel_cash'],
    ['a', 'app/#travel-taxi', 'Calling a taxi', 'No Korean number, foreign card', 'taxi cab ride uber kakao taxi 택시 카카오택시 우버 出租车 打车 计程车 タクシー', 'g_travel_taxi'],
    ['a', 'app/#travel-talk', 'Translate and message', 'Papago, KakaoTalk, SMS', 'translate translator papago kakao talk kakaotalk message sms app 번역 통역 카톡 카카오톡 문자 翻译 聊天 短信 翻译器 翻訳 通訳', 'g_travel_talk'],
    ['a', 'app/#living-start', 'My first 7 days, first 30 days', 'A checklist that remembers your ticks', 'checklist first week first month 30 days 7 days to do list start settle 첫 주 첫 달 체크리스트 할 일 清单 第一周 第一个月 安顿', 'go30'],
    ['a', 'app/#living-essentials', 'First home essentials: what to buy', 'Twelve things for your first weeks at home', 'essentials first home buy shopping plug adapter converter multi tap power strip router wifi bedding electric blanket water filter dehumidifier heater moving box 이사가방 멀티탭 공유기 침구 전기장판 정수기 제습제 온풍기 必需品 转换插头 插线板 路由器 床上用品 搬家 生活用品', 'g_living_essentials'],
    ['a', 'app/#living-pass', 'Identity check fails (PASS, Kakao)', 'Usually the spelling of your name', 'pass identity verification phone number name 본인인증 실패 휴대폰 인증 이름 实名认证 身份验证 认证失败', 'g_living_pass'],
    ['a', 'app/#living-leave', 'Leaving Korea for good', 'Pension refund, close accounts, return the ARC', 'leaving korea go home departure pension refund lump sum severance return close account 출국 귀국 국민연금 반환일시금 외국인등록증 반납 离开 回国 养老金 退款 注销账户', 'g_living_leave'],
    ['a', 'app/#living-pals', 'Friends and belonging', 'Meetups, hobbies, language exchange', 'friends meetup hobby hiking language exchange lonely 친구 모임 취미 등산 동호회 朋友 聚会 爱好 交友', 'g_living_pals'],
    ['a', 'app/#need-disaster', 'Emergency alerts and earthquakes', 'Typhoon, flood, heat wave, shelters', 'disaster earthquake typhoon storm flood heat wave cold wave emergency alert shelter evacuate 재난 지진 태풍 폭우 홍수 폭염 한파 대피소 地震 台风 洪水 高温 寒潮 灾难 避难 避难所', 'g_need_disaster'],
    ['a', 'app/#need-safe', 'Someone hurts or threatens you', 'Violence, stalking, a safe place, 1366', 'violence abuse domestic violence stalking rape threat threatened shelter 1366 가정폭력 성폭력 스토킹 폭력 협박 쉼터 暴力 家暴 骚扰 威胁 避难所', 'g_need_safe'],
    ['a', 'app/#need-job', 'Problems at work', 'Unpaid wages, injury, harassment, labour office', 'unpaid wages salary not paid boss minimum wage contract injury accident harassment passport taken 임금체불 월급 최저임금 산재 근로계약서 노동청 괴롭힘 欠薪 工资 工伤 拖欠 老板 劳动合同', 'u_job'],
    ['a', 'app/#need-house', 'Problems with your home', 'Deposit, landlord, mold, leaks, repairs', 'deposit not returned landlord refund mold leak heating boiler broken dispute repair 보증금 집주인 누수 곰팡이 보일러 수리 분쟁 押金 房东 漏水 发霉 修理', 'u_house'],
    ['a', 'app/#travel-rules', 'Things not to do in Korea', 'Rules that surprise visitors', 'rules law illegal fine penalty banned forbidden drugs cannabis weed marijuana smoking drunk driving scooter drone photo filming 벌금 금지 마약 대마 흡연 음주운전 드론 몰카 规定 禁止 罚款 毒品 大麻 吸烟 酒驾 无人机', 'g_travel_rules'],
    ['a', 'app/#words', 'Everyday Korean: words and translator', 'Korean phrases to show, with sound', 'korean words phrase phrases translator translate pronunciation show 한국어 회화 문장 번역기 발음 韩语 句子 翻译 短语 韓国語'],
    ['a', 'app/#airport', 'Incheon Airport: bus, train, taxi', 'Terminals, fares, AREX', 'incheon airport arex bus taxi train terminal t1 t2 limousine 공항 공항버스 공항철도 인천공항 机场 仁川 机场巴士 机场铁路 空港', 'u_vair'],
    ['a', 'app/#rail', 'Subway and train timetables', 'First and last trains, KTX, SRT', 'subway train timetable last train first train ktx srt station metro 지하철 기차 시간표 막차 첫차 노선 地铁 火车 时刻表 末班车 首班车', 'u_vrail'],
    ['a', 'app/#bus', 'Buses between cities', 'Intercity and express bus times', 'bus intercity express terminal timetable kobus bustago 고속버스 시외버스 터미널 시간표 大巴 长途汽车 客运站', 'u_vbus'],
    ['a', 'app/#map', 'Map of Korea', 'Places to see, nearby shops, map apps', 'map naver kakao tmap nearby places korea 지도 네이버 카카오 근처 地图 导航 附近', 'mapt'],
    ['a', 'app/#eat', 'Where to eat', 'Restaurants by city, dishes', 'restaurant food eat lunch dinner michelin 식당 맛집 점심 저녁 餐厅 美食 推荐 米其林', 'u_veat'],
    ['a', 'app/#cards', 'Show cards in Korean', 'Pharmacy, taxi, convenience store, allergies', 'show cards korean phrase pharmacy taxi convenience store allergy card 보여주기 카드 약국 택시 편의점 알레르기 卡片 韩语 药店 出租车 便利店 过敏'],
    ['a', 'app/#today', 'Weather today in Korea', 'Today, tomorrow, and air quality', 'weather today temperature rain snow forecast 미세먼지 날씨 오늘 기온 비 눈 天气 今天 气温 下雨 下雪']
  ];

  // small letters, and Arabic letters written in their several shapes become one shape
  const flat = s => String(s || '').toLowerCase().replace(/[\u064b-\u0652\u0640\u200e\u2066-\u2069]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  const LIST = RAW.map(([kind, url, title, sub, words, tk]) => ({ kind, url, title, sub, words, tk: tk || '', low: { t: flat(title), s: flat(sub), w: ' ' + flat(words) + ' ' } }));
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // A Latin word matches from the start of a word ("visa" finds "visas", "money" finds "T-money"); other scripts match anywhere
  const at = (text, x) => /^[\x00-\x7f]+$/.test(x) ? new RegExp('(^|[^a-z0-9])' + esc(x)).test(text) : text.includes(x);
  function one(e, x) {
    const t = e.low.t, s = e.low.s, w = e.low.w;
    if (at(t, x)) return t.startsWith(x) ? 9 : 7;
    if (at(s, x)) return 4;
    if (at(w, x)) return w.includes(' ' + x) ? 3 : 2;
    return 0;
  }

  // Find guides, tools and app guides. A word of 3+ Latin letters also tries its singular (visas → visa).
  function search(q, max = 8) {
    const raw = flat(q).trim(); if (!raw) return [];
    const ws = raw.split(/[\s,.?!·、，。？！:;'"“”‘’()]+/).filter(Boolean).slice(0, 6); if (!ws.length) return [];
    const forms = w => { const f = [w]; if (/^[a-z]{3,}s$/.test(w)) f.push(w.slice(0, -1)); if (/^[a-z]{4,}ies$/.test(w)) f.push(w.slice(0, -3) + 'y'); return f; };
    const rate = all => LIST.map(e => {
      let sum = 0, hit = 0;
      for (const w of ws) { const best = Math.max(...forms(w).map(x => one(e, x))); if (best) { hit++; sum += best; } }
      if (all ? hit < ws.length : !hit) return null;
      return [sum + (e.kind === 'a' ? 1 : 5) - (hit === ws.length ? 0 : 2), e];
    }).filter(Boolean);
    let rows = rate(true); if (!rows.length && ws.length > 1) rows = rate(false);
    rows.sort((a, b) => b[0] - a[0]);
    const out = []; let app = 0;      // at most 4 app guides, so the guides and tools are not pushed out
    for (const [, e] of rows) { if (e.kind === 'a' && ++app > 4) continue; out.push(e); if (out.length >= max) break; }
    return out;
  }

  // Addresses in the index are written from the site's root: "guides/trash-recycling-korea/" or "app/#living-med"
  const url = u => base + u;
  const LABEL = { g: 'Guide', t: 'Tool', a: 'App guide' };
  const count = n => n === 1 ? '1 result' : n + ' results';
  const appRow = q => {               // the way into the app's own search, which reads all 20 languages
    const li = document.createElement('li'); li.className = 'inkfind-app';
    const a = document.createElement('a'); a.href = url('app/#find/' + encodeURIComponent(q));
    const k = document.createElement('small'); k.textContent = 'IN-K app';
    const b = document.createElement('b'); b.textContent = 'Search the app for “' + q + '”';
    a.append(k, b); li.append(a); return li;
  };
  const rowList = (rows, q) => {
    const list = document.createElement('ul'); list.className = 'inkfind-res';
    for (const e of rows) {
      const li = document.createElement('li'), a = document.createElement('a'); a.href = url(e.url);
      const k = document.createElement('small'); k.textContent = LABEL[e.kind];
      const b = document.createElement('b'); b.textContent = e.title;
      const s = document.createElement('span'); s.textContent = e.sub;
      a.append(k, b, s); li.append(a); list.append(li);
    }
    if (q) list.append(appRow(q));
    return list;
  };

  function build(box) {          // a search box in any page with <div data-find></div>
    box.classList.add('inkfind');
    const hide = (box.dataset.hide || '').split(',').map(x => x.trim()).filter(Boolean).map(x => document.querySelector(x)).filter(Boolean);
    const form = document.createElement('form'); form.className = 'inkfind-bar'; form.setAttribute('role', 'search');
    form.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
    const input = document.createElement('input'); input.className = 'inkfind-in'; input.type = 'search'; input.name = 'q'; input.maxLength = 60; input.autocomplete = 'off'; input.setAttribute('enterkeyhint', 'search');
    input.placeholder = box.dataset.ph || 'Search: T-money, trash, visa, hospital…';
    input.setAttribute('aria-label', box.dataset.label || 'Search the IN-K guides and tools');
    const clr = document.createElement('button'); clr.type = 'button'; clr.className = 'inkfind-clr'; clr.hidden = true; clr.setAttribute('aria-label', 'Clear the search'); clr.textContent = '×';
    form.append(input, clr);
    const stat = document.createElement('p'); stat.className = 'inkfind-stat'; stat.setAttribute('role', 'status'); stat.setAttribute('aria-live', 'polite'); stat.hidden = true;
    const out = document.createElement('div'); out.className = 'inkfind-out'; out.hidden = true;
    box.replaceChildren(form, stat, out);
    const draw = () => {
      const v = input.value.trim(), on = v.length > 1 || /[^\x00-\x7f]/.test(v), rows = on ? search(v, 7) : [];
      clr.hidden = !input.value;
      for (const h of hide) h.hidden = on;
      out.hidden = stat.hidden = !on; out.replaceChildren(); stat.textContent = '';
      if (!on) return;
      stat.className = rows.length ? 'inkfind-stat' : 'inkfind-none';
      stat.textContent = rows.length ? count(rows.length) + ' for “' + v + '”' : 'No guide or tool here matches “' + v + '”. Try another word, or search the app.';
      out.append(rowList(rows, v));
    };
    input.addEventListener('input', draw);
    clr.addEventListener('click', () => { input.value = ''; draw(); input.focus(); });
    input.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); if (input.value) { input.value = ''; draw(); } else input.blur(); }
    });
    form.addEventListener('submit', e => { e.preventDefault(); const v = input.value.trim(); if (v) location.href = url('app/#find/' + encodeURIComponent(v)); });
    box.inkFindDraw = draw;
  }

  function mount() { for (const box of document.querySelectorAll('[data-find]')) if (!box.inkFindDraw) build(box); }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', mount); else mount();

  window.INK_FIND = { base, list: LIST, search, url, count, rowList, build, mount };
})();
