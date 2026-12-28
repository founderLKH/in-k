package com.founderlkh.ink

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import com.founderlkh.ink.databinding.ActivityMainBinding
import com.founderlkh.ink.databinding.ItemCallBinding
import com.founderlkh.ink.databinding.ItemFaqBinding
import com.founderlkh.ink.databinding.ItemLinkBinding
import java.io.File

/** 탭 네 개: 홈, 긴급, 질문은 앱의 화면(네이티브)이고, 가이드만 홈페이지를 연다. */
class MainActivity : AppCompatActivity() {

    private lateinit var ui: ActivityMainBinding
    private lateinit var guide: GuideWeb
    private var guideStarted = false                       // 가이드 탭을 처음 열 때 불러온다. 그래서 앱이 빨리 뜬다

    // 뒤로 가기: 가이드에서 앞 페이지가 있으면 앞 페이지로, 없으면 안드로이드가 앱을 닫는다
    private val back = object : OnBackPressedCallback(false) { override fun handleOnBackPressed() { guide.view.goBack() } }

    // ---- 파일 고르기 (지금 홈페이지에는 파일을 올리는 칸이 없다. 생기면 바로 된다) ----
    private var waiting: ValueCallback<Array<Uri>>? = null
    private var photo: Uri? = null
    private fun answer(files: List<Uri>) { waiting?.onReceiveValue(files.toTypedArray().ifEmpty { null }); waiting = null }     // 취소해도 꼭 답해야 다음에 또 열린다
    private val pickOne = registerForActivityResult(ActivityResultContracts.GetContent()) { answer(listOfNotNull(it)) }
    private val pickMany = registerForActivityResult(ActivityResultContracts.GetMultipleContents()) { answer(it) }
    private val camera = registerForActivityResult(ActivityResultContracts.TakePicture()) { ok -> answer(if (ok) listOfNotNull(photo) else emptyList()) }

    fun chooseFile(done: ValueCallback<Array<Uri>>, params: WebChromeClient.FileChooserParams): Boolean {
        answer(emptyList()); waiting = done
        val type = params.acceptTypes.firstOrNull { it.contains('/') } ?: "*/*"
        return runCatching {
            when {
                params.isCaptureEnabled && type.startsWith("image/") -> {
                    val file = File(cacheDir, "camera").apply { mkdirs() }.let { File(it, "photo.jpg") }
                    photo = FileProvider.getUriForFile(this, "$packageName.files", file); camera.launch(photo!!)
                }
                params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE -> pickMany.launch(type)
                else -> pickOne.launch(type)
            }
        }.onFailure { waiting = null }.isSuccess
    }

    // ---- 시작 ----
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        ui = ActivityMainBinding.inflate(layoutInflater)
        setContentView(ui.root)

        // 화면 끝까지 그리되(edge-to-edge) 상태바, 카메라 구멍, 키보드에 글이 가리지 않게 한다
        ViewCompat.setOnApplyWindowInsetsListener(ui.root) { v, all ->
            val bars = all.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()); val keys = all.getInsets(WindowInsetsCompat.Type.ime())
            v.updatePadding(left = bars.left, top = bars.top, right = bars.right, bottom = maxOf(bars.bottom, keys.bottom)); ui.tabs.isVisible = keys.bottom == 0
            WindowInsetsCompat.CONSUMED
        }

        guide = GuideWeb(this, ui.webBox, ::moved) { done -> ui.progress.setProgressCompat(done, true); ui.progress.isVisible = done < 100; if (done == 100) ui.swipe.isRefreshing = false }
        onBackPressedDispatcher.addCallback(this, back)
        drawHome(); drawSos(); drawFaq()

        ui.swipe.setOnChildScrollUpCallback { _, _ -> guide.view.scrollY > 0 }
        ui.swipe.setOnRefreshListener { guide.retry() }
        ui.guideHome.setOnClickListener { guide.load(guide.home) }
        ui.guideRefresh.setOnClickListener { guide.retry() }
        ui.guideShare.setOnClickListener { share() }
        ui.guideBrowser.setOnClickListener { guide.outside(guide.url ?: guide.home) }
        ui.tabs.setOnItemSelectedListener { show(it.itemId); true }

        savedInstanceState?.getBundle("web")?.let { guideStarted = guide.restore(it) }
        if (savedInstanceState == null) receive(intent)
        show(ui.tabs.selectedItemId)
    }

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); receive(intent) }

    /** 다른 앱의 '공유'에서 IN-K를 고르면 그 말로 가이드를 찾는다 */
    private fun receive(intent: Intent) {
        if (intent.action == Intent.ACTION_SEND) intent.getStringExtra(Intent.EXTRA_TEXT)?.let { open(Links.shared(it, Uri::encode)) }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        if (guideStarted) outState.putBundle("web", Bundle().also { guide.save(it) })
    }

    override fun onDestroy() { answer(emptyList()); guide.destroy(); super.onDestroy() }

    // ---- 탭 ----
    private fun show(tab: Int) {
        ui.home.isVisible = tab == R.id.tab_home; ui.guide.isVisible = tab == R.id.tab_guide; ui.sos.isVisible = tab == R.id.tab_sos; ui.faq.isVisible = tab == R.id.tab_faq
        if (tab == R.id.tab_guide && !guideStarted) { guideStarted = true; guide.load(guide.home) }
        moved()
    }

    private fun moved() {
        back.isEnabled = ui.guide.isVisible && guide.view.canGoBack()
        ui.swipe.isEnabled = Links.canPullToRefresh(guide.url)
    }

    /** 가이드 탭에서 이 주소를 연다 */
    private fun open(address: String) { guideStarted = true; guide.load(address); ui.tabs.selectedItemId = R.id.tab_guide }

    private fun share() {
        val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, guide.url ?: guide.home)
        startActivity(Intent.createChooser(send, getString(R.string.share)))
    }

    // ---- 앱의 화면 세 개 ----
    private fun drawHome() {
        for ((words, page) in listOf(R.string.first30 to "app/#living-start", R.string.trip to "app/#travel", R.string.study to "app/#study", R.string.living to "app/#living", R.string.need to "app/#need", R.string.sheet to "cheatsheet/")) link(ui.homeLinks, getString(words)) { open(Links.BASE + page) }
        for (promise in listOf(R.string.p1, R.string.p2, R.string.p3, R.string.p4)) ui.homePromises.addView((layoutInflater.inflate(R.layout.item_promise, ui.homePromises, false) as TextView).apply { setText(promise) })
        // 정부 서비스가 아니라는 것과 정보의 출처를 앱 안에서도 밝힌다
        for ((name, site) in SOURCES) link(ui.homeSources, name) { guide.outside(site) }
        link(ui.homeSources, getString(R.string.privacy)) { open(Links.BASE + "privacy.html") }
        link(ui.homeSources, getString(R.string.del_me)) { open(Links.BASE + "privacy.html#delete") }     // Play 정책: 계정을 지우는 길을 앱 안에서도 찾을 수 있게
        for (title in listOf(ui.homeTitle, ui.homeLinksTitle, ui.homeSheetTitle, ui.homePromiseTitle, ui.homeWhyTitle, ui.homeSourcesTitle, ui.sosTitle, ui.faqTitle)) ViewCompat.setAccessibilityHeading(title, true)
        ui.homeSheet.setOnClickListener { open(Links.BASE + "cheatsheet/") }
    }

    private fun link(box: android.widget.LinearLayout, words: String, go: () -> Unit) = ItemLinkBinding.inflate(layoutInflater, box, true).root.run { text = words; setOnClickListener { go() } }

    private fun drawSos() {
        for ((number, words) in listOf("119" to R.string.sos_fire, "112" to R.string.sos_police, "1330" to R.string.sos_travel, "1345" to R.string.sos_visa)) {
            val row = ItemCallBinding.inflate(layoutInflater, ui.sosList, true)
            row.number.text = number; row.words.setText(words); row.root.contentDescription = "$number, ${getString(words)}"
            row.root.setOnClickListener { guide.outside("tel:$number") }
        }
    }

    private fun drawFaq() {
        val all = listOf(R.string.q1 to R.string.a1, R.string.q2 to R.string.a2, R.string.q3 to R.string.a3, R.string.q4 to R.string.a4, R.string.q5 to R.string.a5, R.string.q6 to R.string.a6, R.string.q7 to R.string.a7, R.string.q8 to R.string.a8)
        for ((q, a) in all) {
            val row = ItemFaqBinding.inflate(layoutInflater, ui.faqList, true); row.question.setText(q); row.answer.setText(a)
            row.question.accessibilityDelegate = object : View.AccessibilityDelegate() {
                override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfo) {
                    super.onInitializeAccessibilityNodeInfo(host, info); info.className = "android.widget.Button"
                    info.addAction(if (row.answer.isVisible) AccessibilityNodeInfo.AccessibilityAction.ACTION_COLLAPSE else AccessibilityNodeInfo.AccessibilityAction.ACTION_EXPAND)
                }
                override fun performAccessibilityAction(host: View, action: Int, args: Bundle?) = if (action == AccessibilityNodeInfo.ACTION_EXPAND || action == AccessibilityNodeInfo.ACTION_COLLAPSE) host.performClick() else super.performAccessibilityAction(host, action, args)
            }
            row.question.setOnClickListener { row.answer.isVisible = !row.answer.isVisible; row.question.isActivated = row.answer.isVisible }
        }
        ui.faqMail.setOnClickListener { guide.outside("mailto:" + getString(R.string.mail)) }
    }

    private companion object {
        val SOURCES = listOf("HiKorea" to "https://www.hikorea.go.kr", "Korea Visa Portal" to "https://www.visa.go.kr", "K-ETA" to "https://www.k-eta.go.kr", "e-Arrival Card" to "https://www.e-arrivalcard.go.kr", "NHIS" to "https://www.nhis.or.kr", "National Tax Service" to "https://www.nts.go.kr",
            "Ministry of Employment and Labor" to "https://www.moel.go.kr", "Study in Korea" to "https://www.studyinkorea.go.kr", "Easy to Find, Practical Law" to "https://www.easylaw.go.kr", "Korea Meteorological Administration" to "https://www.weather.go.kr")
    }
}
