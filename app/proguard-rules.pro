# 오류가 났을 때 줄 번호를 알아볼 수 있게 남긴다
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# 이 앱은 addJavascriptInterface를 쓰지 않는다. 웹이 앱의 기능을 부를 길이 없어 가장 안전하다.
# 나중에 꼭 필요해지면 메서드에 @JavascriptInterface를 붙이고 아래 줄이 이름을 지켜 준다.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
