// IN-K 설정. 이 파일 하나만 고치면 홈페이지와 앱이 함께 바뀝니다. (저장하고 1~2분 뒤)
// 고치는 법: 큰따옴표 " " 안의 글자만 바꾸세요. 따옴표와 쉼표는 지우지 않습니다. 비워 두면 화면에 안 보입니다.
// 누구나 볼 수 있는 파일입니다. 비밀번호, 전화번호, 집 주소는 절대 적지 않습니다.
window.INK_SET = {

  // 1. 맨 위에 보이는 공지 한 줄. 20개 언어로 적었어요(빠진 언어는 영어, 영어도 없으면 한국어가 보입니다). link는 누르면 갈 주소.
  notice: { en: "New: the free 2027 Korea cheat sheet. 12 pages, works offline.",
            ko: "새로 나왔어요! 2027 한국 여행 치트 시트. 12쪽 무료 PDF, 영어예요.",
            zh: "新上线：免费的2027韩国生存速查表。12页，离线也能看。",
            tw: "新上線：免費的2027韓國生存速查表。12頁，離線也能看。",
            ja: "新登場：無料の2027年韓国チートシート。12ページ、オフラインでも読めます。",
            vi: "Mới: Cẩm nang sinh tồn Hàn Quốc 2027 miễn phí. 12 trang, xem được khi không có mạng.",
            fil: "Bago: ang libreng 2027 Korea cheat sheet. 12 pahina, gumagana kahit walang internet.",
            th: "ใหม่: คู่มือเอาตัวรอดในเกาหลี 2027 ฟรี 12 หน้า อ่านได้แม้ไม่มีอินเทอร์เน็ต",
            id: "Baru: panduan bertahan hidup di Korea 2027 gratis. 12 halaman, bisa dibaca tanpa internet.",
            ru: "Новое: бесплатная шпаргалка по Корее 2027. 12 страниц, работает без интернета.",
            uz: "Yangi: 2027 yilgi Koreya boʻyicha bepul qisqa qoʻllanma. 12 sahifa, internetsiz ham ochiladi.",
            ne: "नयाँ: निःशुल्क 2027 कोरिया सर्भाइवल गाइड। 12 पृष्ठ, इन्टरनेट बिना पनि खुल्छ।",
            km: "ថ្មី៖ ឯកសារណែនាំអំពីកូរ៉េ 2027 ឥតគិតថ្លៃ។ PDF 12 ទំព័រ ជាភាសាអង់គ្លេស មើលបានដោយគ្មានអ៊ីនធឺណិត។",
            my: "အသစ်- ကိုရီးယား 2027 အခမဲ့ လမ်းညွှန်။ အင်္ဂလိပ်ဘာသာ PDF 12 မျက်နှာ၊ အင်တာနက် မလိုပါ။",
            mn: "Шинэ: 2027 оны Солонгосын үнэгүй PDF гарын авлага. 12 хуудас, интернетгүй ч уншина.",
            ar: "جديد: دليل النجاة في كوريا 2027 المجاني. 12 صفحة، يعمل بدون إنترنت.",
            bn: "নতুন: বিনামূল্যে 2027 কোরিয়া চিট শীট। 12 পৃষ্ঠা, অফলাইনে কাজ করে।",
            si: "නව: නොමිලේ 2027 කොරියානු චීට් ෂීට්. පිටු 12, නොබැඳි ලෙස ක්‍රියා කරයි.",
            ur: "نیا: مفت 2027 کوریا چیٹ شیٹ۔ 12 صفحات، آف لائن کام کرتا ہے۔",
            es: "Nuevo: la hoja de referencia gratuita de Corea 2027. 12 páginas, funciona sin conexión.",
            link: "https://in-k.guide/cheatsheet/" },

  // 2. 페이스북 그룹 주소. 넣으면 앱의 글쓰기 양식, 환영 글, 그룹 열기 버튼이 켜집니다.
  group: "",

  // 2-1. 문의 답변 안내. 홈페이지 맨 아래 이메일 옆에 나옵니다. 비워 두면 16개 언어로 "어느 언어로 써도 돼요. 같은 언어로 24시간 안에 답해요."가 나옵니다(2026년 12월 28일 운영자가 정함). 쉬는 날처럼 잠깐 바꿀 때만 적으세요. 예: { en: "We are away until 5 January.", ko: "1월 5일까지 쉬어요." }  적지 않은 언어에는 en이 나옵니다.
  reply: { },

  // 3. SNS 주소. https:// 로 시작하게 넣습니다.
  sns: { Instagram: "", Threads: "", TikTok: "", YouTube: "", Facebook: "", Reddit: "" },

  // 4. 제휴 링크. 넣는 법: ["https로 시작하는 내 제휴 주소", "버튼에 보일 영어 글자"]
  partners: {
    esim_data: "",   // 데이터 전용 eSIM   예: ["https://…", "Data eSIMs for Korea"]
    esim_010:  "",   // 010 번호가 있는 eSIM
    arex:      "",   // 공항철도 직통열차
    card:      "",   // 와우패스·나마네 공항 수령
    tour:      "",   // DMZ, 경주, 전주 같은 하루 여행

    // 4-2. 한국 정착 첫 필수품(app/#living-essentials) 카테고리별 제휴 링크 자리예요. 2026-12-29에 사용자가 보낸 쿠팡 파트너스 링크 10개와 네이버 쇼핑커넥트 링크 6개를 실제 상품과 맞는 칸에 넣었어요. 이제 12개 칸이 모두 차 있어요.
    //   넣는 법: ["https로 시작하는 제휴 주소", "버튼에 보일 짧은 영어 글자"] 예: ["https://link.coupang.com/a/…", "Plug adapter on Coupang"] · ["https://brandconnect.naver.com/affiliates/…", "Humidifier on Naver"]
    //   한 칸에 상품이 여러 개면 [[주소, 글자], [주소, 글자]]처럼 두 겹으로 넣으세요(버튼이 여러 개 나와요). 비워 두면 앱에 버튼이 보이지 않고, 넣으면 그 항목 아래에 "제휴" 표시가 붙은 버튼이 나와요.
    //   채운 칸: ess_plug(1)·ess_strip(2)·ess_router(3)·ess_bedding(4, 2개)·ess_water(5, 2개)·ess_trash(6)·ess_laundry(7, 3개)·ess_kitchen(8)·ess_air(9)·ess_scale(10)·ess_moving(11)·ess_heater(12). 12칸 모두 채워져 버튼은 16개(쿠팡 파트너스 10개 + 네이버 쇼핑커넥트 6개)예요.
    ess_plug:    ["https://link.coupang.com/a/jSlvmSnsaG", "Plug adapter on Coupang"],   // 1. 220V 변환 플러그·멀티 어댑터 — 에너자이저 GaN 5포트 멀티 어댑터
    ess_strip:   ["https://link.coupang.com/a/jSlNj8GZ7k", "Power strip on Coupang"],   // 2. 멀티탭 — 현대일렉트릭 개별 과부하차단 콘센트 멀티탭 6구
    ess_router:  ["https://link.coupang.com/a/jSlPnIqzym", "Wi-Fi router on Coupang"],   // 3. 공유기 — 티피링크 Archer AX12 Wi-Fi 6 공유기
    ess_bedding: [["https://brandconnect.naver.com/affiliates/1033191838153408?channelProductNo=5503089642&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAAFIAnvqCGuG6MRbppY", "Comforter set on Naver"], ["https://brandconnect.naver.com/affiliates/1033191949830880?channelProductNo=12554272168&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAALsSv2ocO0_o4r62S0", "Heated mat on Naver"]],   // 4. 침구 세트·전기장판 — 헬로우슬립 사계절 항균 옥수수솜 차렵이불 SS, 한일의료기 탄소매트 전기매트 1인용 전기요 싱글 (네이버 쇼핑커넥트)
    ess_water:   [["https://link.coupang.com/a/jSlZ8QwgH6", "Bottled water on Coupang"], ["https://link.coupang.com/a/jSl1drUOIK", "Faucet filter on Coupang"]],   // 5. 정수기 필터·생수 — 보헤나 해양심층수 500ml 20개, 디위닉 수도꼭지 필터 세면대 필터수전
    ess_trash:   ["https://brandconnect.naver.com/affiliates/1033191994718496?channelProductNo=13156117638&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAAMQKmyG5CmdUTPTCHk", "Recycling bin on Naver"],   // 6. 종량제봉투·분리수거함 — 종량제 봉투거치대 분리수거함 트롤리 철제 분리수거통 (네이버 쇼핑커넥트)
    ess_laundry: [["https://link.coupang.com/a/jSl2VGwTdI", "Laundry capsules on Coupang"], ["https://link.coupang.com/a/jSl3Ld8Zz2", "Liquid detergent on Coupang"], ["https://link.coupang.com/a/jSl56tJXWe", "Fabric softener on Coupang"]],   // 7. 세탁세제·섬유유연제 — 허글리 캡슐세탁세제, 터치 액체세제, 다우니 섬유유연제
    ess_kitchen: ["https://brandconnect.naver.com/affiliates/1033192041798464?channelProductNo=12275648171&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAALbr4arI11Ep_YaDiM", "Electric kettle on Naver"],   // 8. 기본 식기·전기포트 — 테팔 써모 프로텍트 1.5L 전기포트 무선주전자 (네이버 쇼핑커넥트)
    ess_air:     ["https://brandconnect.naver.com/affiliates/1033192083409888?channelProductNo=10843229255&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAAKGToxHfxm1qtlQIk4", "Humidifier on Naver"],   // 9. 제습제·가습기 — 에어메이드 가열 살균 가습기 아쿠아마린 9002 (네이버 쇼핑커넥트)
    ess_scale:   ["https://brandconnect.naver.com/affiliates/1033192116210656?channelProductNo=8789327743&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAAIL4n9_GroXyHV_9uQ", "Luggage scale on Naver"],   // 10. 캐리어 저울 — 여행용 캐리어저울 휴대용 기내용 캐리어무게측정기 (네이버 쇼핑커넥트)
    ess_moving:  ["https://link.coupang.com/a/jSmelyH6yW", "Moving bag on Coupang"],   // 11. 이사가방·이사박스 — PAPEPIE 90L 방수 폴딩 이사박스 이사가방
    ess_heater:  ["https://link.coupang.com/a/jSlWSlm11g", "Heater on Coupang"]    // 12. 전기히터·온풍기 — 3000W PTC 전기히터/온풍기 (벽 콘센트에 직접, 외출·수면 시 끄기 안내)
  },

  // 4-1. 화면 안에 보이는 진짜 지도. 키를 넣은 회사의 지도 버튼만 홈페이지와 앱에 나옵니다. 비워 두면 안 보입니다.
  //   naver: 네이버 클라우드 Maps의 Client ID (Client Secret은 절대 넣지 않기). 등록할 주소 https://in-k.guide (예전 https://founderlkh.github.io 도 함께 등록)
  //   kakao: 카카오 디벨로퍼스의 JavaScript 키 (REST API 키와 어드민 키는 절대 넣지 않기). 등록할 주소 https://in-k.guide (예전 https://founderlkh.github.io 도 함께 등록)
  //   tmap:  SK open API의 appKey. 등록한 주소에서만 쓰게 막는 기능을 확인하지 못했으니 꼭 무료 상품으로만 만들기
  maps: { naver: "", kakao: "", tmap: "" },

  // 5. 메일 발송 서비스 주소. 있으면 가입 화면에 이메일 수신 동의 칸이 나옵니다. (Claude가 넣습니다)
  mail: "https://script.google.com/macros/s/AKfycbzJQAJAKFYjrxQGMCQE1HdQ0P7Zas8tMbuy_2J3dunA_LATfG06GujtTCEO6pjCwKVT/exec",

  // 6. 방문자 수를 세는 주소. 비어 있으면 세지 않습니다. (Claude가 넣습니다)
  visits: "https://script.google.com/macros/s/AKfycbxQA8DWT9BgVUL-u6ZV3T-r4H6R4G1JnGpMg5SwhfA5TjG7ciCFRZvIMIUOxM3yBF72/exec"
};
