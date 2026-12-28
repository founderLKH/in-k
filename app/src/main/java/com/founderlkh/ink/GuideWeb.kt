package com.founderlkh.ink

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Message
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import com.google.android.material.dialog.MaterialAlertDialogBuilder

/** '가이드' 탭의 웹 화면. 홈페이지를 앱 안에서 열고, 밖으로 나갈 것은 밖으로 보낸다. */
class GuideWeb(
    private val activity: MainActivity,
    private val box: ViewGroup,
    private val onMove: () -> Unit,          // 주소가 바뀌었을 때 (뒤로 가기, 당겨서 새로 고침)
    private val onProgress: (Int) -> Unit    // 0~100
) {
    var view: WebView = make(); private set
    private var failed: String? = null
    val url: String? get() = failed ?: view.url
    val home: String get() = Links.BASE + activity.getString(R.string.web_lang)

    @SuppressLint("SetJavaScriptEnabled")
    private fun make() = WebView(activity).apply {
        layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        setBackgroundColor(activity.getColor(R.color.paper))
        settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true                                   // 체크 기록, 메모, 고른 언어가 휴대폰에 남는다
            @Suppress("DEPRECATION") run { databaseEnabled = true }
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(true)                            // 새 창으로 여는 링크를 onCreateWindow에서 받는다
            userAgentString = "$userAgentString INKAndroidApp/${BuildConfig.VERSION_NAME}"
        }
        CookieManager.getInstance().setAcceptThirdPartyCookies(this, false)
        webViewClient = Client()
        webChromeClient = Chrome()
        setDownloadListener { url, agent, disposition, mime, _ -> download(url, agent, disposition, mime) }
        box.addView(this)
    }

    /** 휴대폰의 웹 화면 부품이 오래되면 가이드가 빈 화면이 된다. 그때는 빈 화면 대신 업데이트하는 길과 도움 전화를 보여 준다 */
    private val tooOld get() = Links.tooOld(view.settings.userAgentString)

    fun load(address: String) {
        failed = null
        if (tooOld) notice(address, R.string.old_title, R.string.old_body, R.string.old_go, "inkupdate:now") else view.loadUrl(address)
    }
    fun retry() = if (failed != null) load(failed!!) else view.reload()
    fun save(state: Bundle) { view.saveState(state) }
    fun restore(state: Bundle) = !tooOld && view.restoreState(state) != null
    fun destroy() { box.removeView(view); view.stopLoading(); view.destroy() }     // 메모리가 새지 않게

    /** 앱 안에서 열 것, 막을 것, 밖으로 보낼 것. 밖으로 보냈으면 true */
    private fun route(address: String): Boolean = when (Links.where(address)) {
        Links.Where.INSIDE -> false
        Links.Where.SIGN_IN -> { askSignIn(); true }
        Links.Where.OUTSIDE -> { outside(address); true }
        Links.Where.BLOCKED -> true
    }

    private fun askSignIn() {
        MaterialAlertDialogBuilder(activity).setTitle(R.string.join_title).setMessage(R.string.join_body)
            .setPositiveButton(R.string.join_go) { _, _ -> outside(Links.JOIN) }.setNegativeButton(android.R.string.cancel, null).show()
    }

    fun outside(address: String) {
        val uri = Uri.parse(address)
        val intent = when (uri.scheme?.lowercase()) {
            "intent" -> return byIntent(address)
            "tel" -> Intent(Intent.ACTION_DIAL, uri)                   // 전화 화면만 연다. 거는 것은 사람이 한다
            "mailto", "sms", "smsto" -> Intent(Intent.ACTION_SENDTO, uri)
            // 브라우저를 앱 위에 겹쳐 열어 X로 바로 돌아오게 한다 (Custom Tab). 네이버지도처럼 앱이 있으면 그 앱이 열린다
            "http", "https" -> Intent(Intent.ACTION_VIEW, uri).putExtras(Bundle().apply { putBinder("android.support.customtabs.extra.SESSION", null) })
            else -> Intent(Intent.ACTION_VIEW, uri)
        }
        start(intent)
    }

    /** intent:// 주소: 앱이 없으면 적어 둔 웹 주소로, 그것도 없으면 Play 스토어로 */
    private fun byIntent(address: String) {
        val intent = runCatching { Intent.parseUri(address, Intent.URI_INTENT_SCHEME) }.getOrNull() ?: return say(R.string.no_app)
        intent.addCategory(Intent.CATEGORY_BROWSABLE); intent.component = null; intent.selector = null     // 웹이 다른 앱의 숨은 화면을 열지 못하게
        val back = intent.getStringExtra("browser_fallback_url")?.takeIf { it.startsWith("https://") }
        val store = intent.`package`?.let { "https://play.google.com/store/apps/details?id=$it" }
        if (!start(intent, quiet = true)) (back ?: store)?.let { outside(it) } ?: say(R.string.no_app)
    }

    private fun start(intent: Intent, quiet: Boolean = false): Boolean = try {
        activity.startActivity(intent); true
    } catch (e: ActivityNotFoundException) { if (!quiet) say(R.string.no_app); false } catch (e: SecurityException) { if (!quiet) say(R.string.no_app); false }

    private fun say(text: Int) = Toast.makeText(activity, text, Toast.LENGTH_LONG).show()

    private fun download(address: String, agent: String?, disposition: String?, mime: String?) {
        if (!URLUtil.isHttpsUrl(address)) return say(R.string.no_app)
        val name = URLUtil.guessFileName(address, disposition, mime)
        val ask = DownloadManager.Request(Uri.parse(address)).setTitle(name).setMimeType(mime).addRequestHeader("User-Agent", agent)
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
        // 안드로이드 10부터는 권한 없이 '다운로드' 폴더에 넣을 수 있다. 그 전 버전은 앱의 폴더에 넣는다
        if (Build.VERSION.SDK_INT >= 29) ask.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name) else ask.setDestinationInExternalFilesDir(activity, Environment.DIRECTORY_DOWNLOADS, name)
        runCatching { activity.getSystemService(DownloadManager::class.java).enqueue(ask) }.onSuccess { say(R.string.dl_start) }.onFailure { outside(address) }
    }

    fun online(): Boolean {
        val net = activity.getSystemService(ConnectivityManager::class.java)
        return net.getNetworkCapabilities(net.activeNetwork)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
    }

    /** 웹 화면 부품의 Play 스토어 페이지. 휴대폰에 따라 크롬일 수도, Android System WebView일 수도 있다 */
    private fun update() {
        val name = WebView.getCurrentWebViewPackage()?.packageName ?: "com.google.android.webview"
        if (!start(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$name")), quiet = true)) outside("https://play.google.com/store/apps/details?id=$name")
    }

    /** 가이드를 열지 못할 때의 화면: 까닭 한 줄, 버튼 하나, 도움 전화 네 개 */
    private fun notice(address: String, title: Int, body: Int, button: Int, go: String) {
        failed = address
        val words = mapOf("lang" to activity.resources.configuration.locales[0].toLanguageTag(), "dir" to if (activity.resources.configuration.layoutDirection == View.LAYOUT_DIRECTION_RTL) "rtl" else "ltr",
            "title" to title, "body" to body, "button" to button, "go" to go, "fire" to R.string.sos_fire, "police" to R.string.sos_police, "travel" to R.string.sos_travel, "visa" to R.string.sos_visa)
        var page = activity.assets.open("offline.html").bufferedReader().use { it.readText() }
        for ((k, v) in words) page = page.replace("{$k}", if (v is Int) activity.getString(v) else v.toString())
        view.loadDataWithBaseURL(address, page, "text/html", "utf-8", address)
        onMove()
    }

    private inner class Client : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val address = request.url.toString()
            if (address.startsWith("inkretry:")) { retry(); return true }
            if (address.startsWith("inkupdate:")) { update(); return true }
            return runCatching { route(address) }.getOrDefault(true)     // 이상한 주소 때문에 앱이 꺼지지 않게
        }
        override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) = onMove()
        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) { if (request.isForMainFrame) notice(request.url.toString(), R.string.off_title, R.string.off_body, R.string.retry, "inkretry:now") }

        /** 메모리가 모자라 웹 화면이 꺼져도 앱은 살리고, 보던 곳을 다시 연다 */
        override fun onRenderProcessGone(gone: WebView, detail: RenderProcessGoneDetail): Boolean {
            val last = gone.url
            box.removeView(gone); gone.destroy(); view = make(); load(last ?: home); return true
        }
    }

    private inner class Chrome : WebChromeClient() {
        override fun onProgressChanged(view: WebView, newProgress: Int) = onProgress(newProgress)

        /** 웹이 카메라, 마이크를 달라고 하면 거절한다. IN-K에는 쓰는 곳이 없다 */
        override fun onPermissionRequest(request: PermissionRequest) = request.deny()

        override fun onShowFileChooser(view: WebView, done: ValueCallback<Array<Uri>>, params: FileChooserParams) = activity.chooseFile(done, params)

        /** 새 창으로 여는 링크: 잠깐 쓸 빈 화면으로 주소만 받아서 알맞은 곳에서 연다 */
        override fun onCreateWindow(view: WebView, isDialog: Boolean, isUserGesture: Boolean, result: Message): Boolean {
            if (!isUserGesture) return false
            val temp = WebView(activity)
            temp.webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(v: WebView, request: WebResourceRequest): Boolean {
                    val address = request.url.toString(); if (address == "about:blank") return false
                    if (!route(address)) load(address); v.post { v.destroy() }; return true
                }
            }
            (result.obj as WebView.WebViewTransport).webView = temp; result.sendToTarget(); return true
        }
    }
}
