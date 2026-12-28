package com.founderlkh.ink

import java.net.URI

/** 주소 하나를 보고 어디서 열지 정한다. 안드로이드 기능을 쓰지 않아서 컴퓨터에서 바로 시험할 수 있다. */
object Links {
    const val HOST = "founderlkh.github.io"
    const val BASE = "https://$HOST/in-k/"
    const val JOIN = "${BASE}app/#join"

    enum class Where { INSIDE, SIGN_IN, OUTSIDE, BLOCKED }

    fun where(url: String): Where {
        val scheme = url.substringBefore(':', "").lowercase()
        if (scheme in setOf("", "javascript", "file", "content", "data", "about", "blob")) return Where.BLOCKED
        if (scheme != "http" && scheme != "https") return Where.OUTSIDE            // tel:, mailto:, sms:, intent:, tmap:, market: 등
        val uri = runCatching { URI(url.substringBefore('#').substringBefore('?')) }.getOrNull() ?: return Where.BLOCKED
        val host = uri.host?.lowercase() ?: return Where.BLOCKED
        return when {
            // 구글은 앱 안의 WebView에서 로그인하는 것을 막는다. 그래서 브라우저로 안내한다
            host == "accounts.google.com" || host.endsWith(".firebaseapp.com") -> Where.SIGN_IN
            scheme == "https" && host == HOST && (uri.path == "/in-k" || uri.path.startsWith("/in-k/")) -> Where.INSIDE
            else -> Where.OUTSIDE
        }
    }

    /** 앱 화면(/in-k/app/)은 안쪽에서 스크롤해서, 당겨서 새로 고침을 켜면 위로 올릴 때마다 새로 고쳐진다 */
    fun canPullToRefresh(url: String?) = url != null && where(url) == Where.INSIDE && !url.startsWith("${BASE}app")

    /** 가이드의 코드(Object.hasOwn)는 크롬 93부터 돌아간다. 버전을 알 수 없으면 막지 않는다 */
    const val OLDEST_WEB = 93
    fun tooOld(userAgent: String?) = Regex("Chrome/(\\d+)").find(userAgent ?: "")?.groupValues?.get(1)?.toIntOrNull()?.let { it < OLDEST_WEB } ?: false

    /** 다른 앱에서 공유한 글로 열 주소. IN-K 주소면 그대로, 아니면 그 말로 찾는다 */
    fun shared(text: String, encode: (String) -> String): String {
        val link = Regex("https?://\\S+").find(text)?.value
        if (link != null && where(link) == Where.INSIDE) return link
        val words = text.replace(Regex("https?://\\S+"), " ").replace(Regex("\\s+"), " ").trim().take(80)
        return if (words.isEmpty()) "${BASE}app/" else "${BASE}app/#find/${encode(words)}"
    }
}
