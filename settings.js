// IN-K 설정. 이 파일 하나만 고치면 홈페이지와 앱이 함께 바뀝니다. (저장하고 1~2분 뒤)
// 고치는 법: 큰따옴표 " " 안의 글자만 바꾸세요. 따옴표와 쉼표는 지우지 않습니다. 비워 두면 화면에 안 보입니다.
// 누구나 볼 수 있는 파일입니다. 비밀번호, 전화번호, 집 주소는 절대 적지 않습니다.
window.INK_SET = {

  // 1. 맨 위에 보이는 공지 한 줄. en은 영어(적지 않은 언어에도 보임), ko는 한국어, km은 캄보디아어, my는 미얀마어, link는 누르면 갈 주소. 공지를 바꾸면 네 언어를 함께 바꾸거나, km과 my를 지우면 영어가 보입니다.
  notice: { en: "New: the free 2027 Korea cheat sheet. 12 pages, works offline.", ko: "새로 나왔어요! 2027 한국 여행 치트 시트. 12쪽 무료 PDF, 영어예요.",
            km: "ថ្មី៖ ឯកសារណែនាំអំពីកូរ៉េ 2027 ឥតគិតថ្លៃ។ PDF 12 ទំព័រ ជាភាសាអង់គ្លេស មើលបានដោយគ្មានអ៊ីនធឺណិត។",
            my: "အသစ်- ကိုရီးယား 2027 အခမဲ့ လမ်းညွှန်။ အင်္ဂလိပ်ဘာသာ PDF 12 မျက်နှာ၊ အင်တာနက် မလိုပါ။", link: "https://founderlkh.github.io/in-k/cheatsheet/" },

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

    // 4-2. 한국 정착 첫 필수품(app/#living-essentials) 카테고리별 제휴 링크 자리예요. 지금은 모두 비어 있어요.
    //   쿠팡 파트너스 가입·승인 뒤 link.coupang.com 단축 주소와 버튼 글자를 넣으세요. 예: ["https://link.coupang.com/a/…", "Plug adapters"]
    //   비워 두면 앱에 버튼이 보이지 않고, 넣으면 그 항목 아래에 "제휴" 표시가 붙은 버튼이 나와요.
    //   비어 있는 동안에는 안내 첫 줄이 "아직 제휴 링크가 연결되지 않았어요"라고만 적어요.
    ess_plug:    "",   // 1. 220V 변환 플러그·멀티 어댑터
    ess_strip:   "",   // 2. 멀티탭
    ess_router:  "",   // 3. 공유기
    ess_bedding: "",   // 4. 침구 세트·전기장판
    ess_water:   "",   // 5. 정수기 필터·생수
    ess_trash:   "",   // 6. 종량제봉투·분리수거함
    ess_laundry: "",   // 7. 세탁세제·섬유유연제
    ess_kitchen: "",   // 8. 기본 식기·전기포트
    ess_air:     "",   // 9. 제습제·가습기
    ess_scale:   ""    // 10. 캐리어 저울
  },

  // 4-1. 화면 안에 보이는 진짜 지도. 키를 넣은 회사의 지도 버튼만 홈페이지와 앱에 나옵니다. 비워 두면 안 보입니다.
  //   naver: 네이버 클라우드 Maps의 Client ID (Client Secret은 절대 넣지 않기). 등록할 주소 https://founderlkh.github.io
  //   kakao: 카카오 디벨로퍼스의 JavaScript 키 (REST API 키와 어드민 키는 절대 넣지 않기). 등록할 주소 https://founderlkh.github.io
  //   tmap:  SK open API의 appKey. 등록한 주소에서만 쓰게 막는 기능을 확인하지 못했으니 꼭 무료 상품으로만 만들기
  maps: { naver: "", kakao: "", tmap: "" },

  // 5. 메일 발송 서비스 주소. 있으면 가입 화면에 이메일 수신 동의 칸이 나옵니다. (Claude가 넣습니다)
  mail: "https://script.google.com/macros/s/AKfycbzJQAJAKFYjrxQGMCQE1HdQ0P7Zas8tMbuy_2J3dunA_LATfG06GujtTCEO6pjCwKVT/exec",

  // 6. 방문자 수를 세는 주소. 비어 있으면 세지 않습니다. (Claude가 넣습니다)
  visits: "https://script.google.com/macros/s/AKfycbxQA8DWT9BgVUL-u6ZV3T-r4H6R4G1JnGpMg5SwhfA5TjG7ciCFRZvIMIUOxM3yBF72/exec"
};
