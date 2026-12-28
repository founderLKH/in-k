# 업로드 키 만들기 (운영자가 직접)

키와 비밀번호는 **운영자만** 갖습니다. AI에게 알려 주거나, 대화에 붙이거나, Git에 올리지 마세요.

키는 두 개입니다. **앱 서명 키**는 Google이 맡고, **업로드 키**는 내가 갖습니다. 업로드 키를 잃어버리면 Play Console에서 새 키로 바꿔 달라고 할 수 있습니다. · [도움말](https://support.google.com/googleplay/android-developer/answer/9842756)

## 1. 만들기

컴퓨터에 자바(JDK 17)가 있어야 합니다. 프로젝트 폴더에서 실행합니다. 비밀번호는 명령에 적지 말고, 물어볼 때 입력하세요.

```
keytool -genkeypair -v -keystore upload-key.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

- 비밀번호는 다른 곳에서 쓰지 않는 긴 것으로 하고, 비밀번호 관리 앱에 저장합니다.
- 이름, 도시를 묻는 칸은 인증서에 남습니다. `IN-K`, `KR`처럼 적어도 됩니다.

## 2. 보관

- [ ] `upload-key.jks`를 두 곳에 복사 (예: 암호를 건 USB와 개인 클라우드)
- [ ] 비밀번호는 파일과 다른 곳에
- [ ] 복사한 파일이 열리는지 확인: `keytool -list -v -keystore 복사한파일.jks`
- [ ] 화면에 나온 SHA-256 지문을 적어 두기 (이 값은 비밀이 아닙니다)

## 3. 내 컴퓨터에서 만들기

`keystore.properties.example`을 `keystore.properties`로 복사해 채운 뒤:

```
./gradlew bundleRelease          # 윈도우: gradlew.bat bundleRelease
```

나온 파일: `app/build/outputs/bundle/release/app-release.aab`. 키가 없으면 까닭을 말하고 멈춥니다.
역슬래시(\\)가 든 비밀번호는 파일에 두 번 적어야 합니다.

## 4. GitHub에서 만들기 (선택)

키 파일을 글자로 바꿔 GitHub의 비밀 칸에 넣습니다.

```
macOS    base64 -i upload-key.jks | pbcopy
Linux    base64 -w0 upload-key.jks > key.base64      # 넣은 뒤 key.base64를 지우기
Windows  [Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\upload-key.jks")) | Set-Clipboard
```

이 앱만의 **비공개 저장소**에서 Settings > Secrets and variables > Actions에 네 개를 넣습니다.

| 이름 | 값 |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | 위에서 복사한 긴 글자 |
| `ANDROID_KEYSTORE_PASSWORD` | 키 파일의 비밀번호 |
| `ANDROID_KEY_ALIAS` | `upload` |
| `ANDROID_KEY_PASSWORD` | 키의 비밀번호 (보통 같음) |

Actions > '안드로이드 서명 빌드' > Run workflow. 끝나면 아래 Artifacts에서 AAB를 받습니다. 공개 저장소에서는 다른 사람도 이 파일을 받을 수 있으니 비공개 저장소에서만 쓰세요.

## 5. 올리지 않았는지 보기

```
git ls-files | grep -E "jks|keystore|base64|keystore.properties$"
```
아무것도 나오지 않아야 합니다 (`keystore.properties.example`만 괜찮습니다). 올렸다면 지우는 것으로 끝나지 않습니다. 키를 새로 만들고 Play Console에서 바꾸세요.
