# 왜 이렇게 만들었나: 앱 화면 + 웹 화면(WebView), 그리고 TWA

| | 지금 방식 (앱 화면 + WebView) | TWA (크롬으로 전체 화면) |
| --- | --- | --- |
| 앱의 화면 | 홈, 긴급, 질문은 앱이 직접 그림. 인터넷이 없어도 됨 | 모두 웹 |
| '웹사이트만 담은 앱'으로 거절될 위험 | 더 작음 | 더 큼 |
| 구글 로그인 | 앱 안에서 막힘. 브라우저로 안내 | 됨 |
| 필요한 것 | 없음 | 주소 맨 위의 `/.well-known/assetlinks.json` |

**지금은 WebView 쪽을 권합니다.** 도움 전화가 언제나 열리는 것이 가장 중요하고, 가입은 꼭 필요한 기능이 아니기 때문입니다. 회원이 많아져 앱 안에서 로그인하는 일이 중요해지면 TWA로 옮깁니다. 그때 패키지 이름과 업로드 키는 그대로 씁니다.

## TWA로 옮길 때

`https://founderlkh.github.io/.well-known/assetlinks.json`이 필요합니다. 홈페이지가 `/in-k/` 아래에 있어서 `founderLKH.github.io`라는 저장소를 하나 더 만들거나, 내 주소(도메인)를 사야 합니다. 저장소를 새로 만드는 일은 운영자가 정합니다.

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.founderlkh.ink",
    "sha256_cert_fingerprints": ["[확인 필요: Play Console > 앱 서명 > 앱 서명 키 인증서의 SHA-256]"]
  }
}]
```

업로드 키가 아니라 **앱 서명 키**의 지문을 넣습니다. 틀리면 위에 주소 줄이 보입니다.
