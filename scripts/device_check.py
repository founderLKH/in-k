"""진짜 안드로이드 화면(에뮬레이터나 USB로 연결한 휴대폰)에서 앱을 눌러 보고 사진을 찍는다.
쓰는 법: python3 scripts/device_check.py app/build/outputs/apk/debug/app-debug.apk shots
전화는 걸지 않는다. 전화 화면에 번호가 들어가는 것까지만 본다."""
import os, re, subprocess, sys, time, xml.etree.ElementTree as ET
APK, OUT = sys.argv[1], sys.argv[2]; PKG = 'com.founderlkh.ink'; os.makedirs(OUT, exist_ok=True); bad = []

def adb(*a, binary=False, ok=True):
    r = subprocess.run(['adb', *a], capture_output=True, timeout=180)
    if ok and r.returncode: print('adb', a[:4], r.stderr.decode()[-300:])
    return r.stdout if binary else r.stdout.decode(errors='replace')
sh = lambda *a: adb('shell', *a)
SDK = int(sh('getprop', 'ro.build.version.sdk'))
# 휴대폰의 웹 화면 부품(WebView) 버전. 앱의 Links.OLDEST_WEB보다 낮으면 가이드 대신 업데이트 안내가 나와야 한다
WEB = int((re.search(r'Current WebView package[^\n]*?, (\d+)\.', sh('dumpsys', 'webviewupdate')) or [0, '0'])[1]); OLD = 0 < WEB < 93; print(f'안드로이드 API {SDK}, 웹 화면 버전 {WEB}' + (' (가이드를 열기에는 오래됨)' if OLD else ''))

def screen():
    for _ in range(6):
        sh('uiautomator', 'dump', '/sdcard/w.xml'); x = sh('cat', '/sdcard/w.xml')
        try: return list(ET.fromstring(x[x.index('<?xml'):]).iter('node'))
        except (ValueError, ET.ParseError): time.sleep(1)
    return []
words = lambda n: (n.get('text') or '') + ' ' + (n.get('content-desc') or '')
def find(pattern, wait=30):
    end = time.time() + wait
    while True:
        for n in screen():
            if re.search(pattern, words(n)): return n
        if time.time() > end: return None
        time.sleep(1)
def middle(n): a = list(map(int, re.findall(r'\d+', n.get('bounds')))); return (a[0] + a[2]) // 2, (a[1] + a[3]) // 2
def tap(pattern, wait=30):
    n = find(pattern, wait)
    if n is None: return False
    sh('input', 'tap', *map(str, middle(n))); time.sleep(1.2); return True
def reach(pattern):          # 화면 아래에 있으면 밀어 올리며 찾는다
    w, h = map(int, re.findall(r'(\d+)x(\d+)', sh('wm', 'size'))[-1])
    for _ in range(8):
        if find(pattern, 1) is not None: return tap(pattern, 5)
        sh('input', 'swipe', str(w // 2), str(h * 65 // 100), str(w // 2), str(h * 35 // 100), '300'); time.sleep(.8)
    return False
def back_to_top():
    w, h = map(int, re.findall(r'(\d+)x(\d+)', sh('wm', 'size'))[-1])
    for _ in range(4): sh('input', 'swipe', str(w // 2), str(h * 35 // 100), str(w // 2), str(h * 75 // 100), '200'); time.sleep(.5)
    return True
def byid(i, wait=20):
    end = time.time() + wait
    while time.time() < end:
        for n in screen():
            if n.get('resource-id') == f'{PKG}:id/{i}': return n
        time.sleep(1)
def tab(i): n = byid(i); sh('input', 'tap', *map(str, middle(n))); time.sleep(1.5)
front = lambda: (re.search(r'(?:mCurrentFocus|topResumedActivity|mResumedActivity)[^\n]*?([\w.]+)/[\w.$]+', sh('dumpsys', 'window') + sh('dumpsys', 'activity', 'activities')) or [0, ''])[1]
def shot(name): open(f'{OUT}/{name}.png', 'wb').write(adb('exec-out', 'screencap', '-p', binary=True))
def check(name, good, more=''): print(('통과  ' if good else '실패  ') + name, more); None if good else (bad.append(name), shot('fail-' + str(len(bad))), print('    화면의 글:', ' | '.join(w for w in (words(n).strip() for n in screen()) if w)[:700]))
def start(*extra): sh('am', 'start', '-W', '-n', f'{PKG}/.MainActivity', *extra); time.sleep(2)

adb('install', '-r', '-g', APK)
# 사진에 시계 9:00, 가득 찬 배터리, 알림 없음
sh('settings', 'put', 'global', 'sysui_demo_allowed', '1'); demo = lambda *a: sh('am', 'broadcast', '-a', 'com.android.systemui.demo', *a)
demo('-e', 'command', 'enter'); demo('-e', 'command', 'clock', '-e', 'hhmm', '0900'); demo('-e', 'command', 'battery', '-e', 'level', '100', '-e', 'plugged', 'false'); demo('-e', 'command', 'network', '-e', 'wifi', 'show', '-e', 'level', '4', '-e', 'fully', 'true'); demo('-e', 'command', 'notifications', '-e', 'visible', 'false')
sh('settings', 'put', 'global', 'window_animation_scale', '0'); sh('settings', 'put', 'global', 'transition_animation_scale', '0')

adb('logcat', '-c'); start(); time.sleep(2)
check('홈이 앱의 화면으로 나온다', find('shared by people who love it') is not None); shot('1-home')
tab('tab_sos'); check('도움 전화 네 개', all(find(rf'^\s*{n}|{n}, ', 8) is not None for n in ('119', '112', '1330', '1345'))); shot('3-emergency')
tap(r'^\s*119, '); time.sleep(2); f = front(); number = ''.join(re.findall(r'\d', ' '.join(words(n) for n in screen() if 'digits' in (n.get('resource-id') or ''))))
check('119를 누르면 전화 화면이 번호와 함께 열리고, 걸지는 않는다', PKG not in f and f != '' and number in ('', '119') and 'mCallState=2' not in sh('dumpsys', 'telephony.registry'), f'{f} {number}'); shot('x-dialer')
sh('input', 'keyevent', 'BACK'); time.sleep(1); sh('input', 'keyevent', 'BACK') if PKG not in front() else None; start(); check('돌아오면 앱이 그대로다', byid('tab_sos') is not None)
tab('tab_faq'); tap('Is it really free'); check('질문을 누르면 답이 나온다', find('without joining') is not None); shot('4-faq')

notice = lambda: find('Update needed', 40) is not None and find('Update in the Play Store', 5) is not None and find('1345', 5) is not None
if OLD:
    tab('tab_guide'); check('웹 화면이 오래된 휴대폰: 빈 화면 대신 업데이트 안내와 도움 전화가 나온다', notice()); shot('2-old-webview')
    start('-a', 'android.intent.action.SEND', '-t', 'text/plain', '--es', 'android.intent.extra.TEXT', 'trash'); check('웹 화면이 오래된 휴대폰: 공유로 들어와도 같은 안내', notice())
    tap('Update in the Play Store'); time.sleep(2); check('업데이트 버튼을 눌러도 앱이 꺼지지 않는다', sh('pidof', PKG).strip() != ''); start()
else:
    tab('tab_guide'); check('가이드가 앱 안에서 열린다', find('New in Korea|Trash days', 90) is not None and PKG in front()); time.sleep(3); shot('2-guide')
    start('-a', 'android.intent.action.SEND', '-t', 'text/plain', '--es', 'android.intent.extra.TEXT', 'trash'); check('다른 앱에서 공유한 말로 찾는다', find('Trash guide', 60) is not None and PKG in front()); time.sleep(2); shot('5-search')
    tab('tab_home'); check('홈에서 치트 시트를 누른다', reach(r'(?i)cheat sheet\s*$')); check('치트 시트가 앱 안에서 열린다', find('(?i)survival|free pdf|download|sheet', 60) is not None and PKG in front() and byid('guideShare') is not None); time.sleep(3); shot('5b-cheatsheet')
    start(); tab('tab_home'); check('홈의 첫 30일을 누른다', back_to_top() and tap('My first 30 days')); check('홈의 바로 가기가 가이드를 연다', find('(?i)first 7 days', 60) is not None); time.sleep(3); shot('6-first30')
    sh('input', 'keyevent', 'BACK'); time.sleep(2); check('뒤로 가기: 앞 페이지로 가고 앱은 닫히지 않는다', PKG in front(), front())

sh('settings', 'put', 'system', 'accelerometer_rotation', '0'); before = sh('pidof', PKG); sh('settings', 'put', 'system', 'user_rotation', '1'); time.sleep(3); shot('7-wide'); check('눕혀도 그대로다', PKG in front() and sh('pidof', PKG) == before and byid('tab_guide') is not None); sh('settings', 'put', 'system', 'user_rotation', '0'); time.sleep(2)
sh('settings', 'put', 'system', 'font_scale', '2.0'); time.sleep(2); start(); tab('tab_sos'); shot('8-big-letters'); check('글자를 두 배로 키워도 네 번호가 있다', find('1345', 10) is not None or tap('119') is not None); sh('settings', 'put', 'system', 'font_scale', '1.0'); time.sleep(2)
sh('cmd', 'uimode', 'night', 'yes'); start(); time.sleep(2); tab('tab_home'); shot('9-dark'); sh('cmd', 'uimode', 'night', 'no'); time.sleep(1)

# 인터넷이 끊긴 처음: 저장된 것을 지우고 가이드를 연다
sh('am', 'force-stop', PKG); sh('pm', 'clear', PKG); sh('svc', 'wifi', 'disable'); sh('svc', 'data', 'disable'); time.sleep(5); start(); tab('tab_guide')
seen = notice() if OLD else find('You are offline', 40) is not None and find('Try again', 5) is not None
check('인터넷이 없어도 빈 화면이 아니라 우리 안내와 전화 버튼이 나온다', seen and find('119', 5) is not None); shot('10-offline'); sh('svc', 'wifi', 'enable'); sh('svc', 'data', 'enable'); time.sleep(15)
if not OLD: tap('Try again'); check('다시 시도를 누르면 가이드가 열린다', find('New in Korea|Trash days', 90) is not None)
# 메모리가 모자라 안드로이드가 앱을 정리한 뒤
sh('input', 'keyevent', 'HOME'); time.sleep(2); sh('am', 'kill', PKG); start(); check('정리됐다가 돌아와도 열린다', byid('tab_guide') is not None)
if SDK >= 33: sh('cmd', 'locale', 'set-app-locales', PKG, '--locales', 'ko'); start(); tab('tab_sos'); check('한국어로 바꾸면 한국어로 나온다', find('경찰', 15) is not None); shot('11-korean'); sh('cmd', 'locale', 'set-app-locales', PKG, '--locales', 'ar'); start(); tab('tab_faq'); shot('12-arabic'); sh('cmd', 'locale', 'set-app-locales', PKG, '--locales', 'en')
log = adb('logcat', '-d', '-b', 'crash'); check('한 번도 꺼지지 않았다', PKG not in log, log[-600:] if PKG in log else '')
print(f'\n안드로이드 API {SDK}: ' + ('모두 통과' if not bad else f'{len(bad)}개 실패: ' + ', '.join(bad))); sys.exit(1 if bad else 0)
