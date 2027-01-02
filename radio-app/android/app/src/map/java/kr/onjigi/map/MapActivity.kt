package kr.onjigi.map

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.location.Location
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.util.Base64
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.*
import android.widget.*
import androidx.core.content.FileProvider
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import kotlinx.coroutines.*
import kr.onjigi.radio.MainActivity
import kr.onjigi.radio.R
import kr.onjigi.radio.RadioService
import org.json.JSONObject
import java.io.File

/** 온지기 2번: 지도와 모든 기능은 온지기 화면 그대로, 위치와 무전은 앱이 맡는다 */
class MapActivity : Activity() {
    private val scope = MainScope()
    private lateinit var web: WebView
    private var page: JavaScriptReplyProxy? = null
    private val HOME by lazy { getString(R.string.home) }
    private val START by lazy { getString(R.string.start) }
    private var wantGeo = false
    private var radio = false
    private var files: ValueCallback<Array<Uri>>? = null
    private var shot: Uri? = null
    private var media: PermissionRequest? = null

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        web = WebView(this).apply {
            settings.apply {
                javaScriptEnabled = true; domStorageEnabled = true; mediaPlaybackRequiresUserGesture = false
                allowFileAccess = false; allowContentAccess = false; mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                userAgentString = "$userAgentString ONjigiApp/1"
            }
            setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
            webViewClient = client; webChromeClient = chrome
            setDownloadListener { url, _, _, _, _ -> save(url) }
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addWebMessageListener(web, "OnjigiApp", setOf(HOME)) { _, m, _, main, reply -> if (main) m.data?.let { heard(it, reply) } }
            WebViewCompat.addDocumentStartJavaScript(web, assets.open("bridge.js").bufferedReader().readText(), setOf(HOME))
        } else AlertDialog.Builder(this).setMessage("휴대폰의 웹뷰가 오래됐어요. 플레이 스토어에서 “Android System WebView”를 업데이트해 주세요.").setPositiveButton("확인", null).show()

        // 아래 한 줄: 무전. 켜기 전에는 [무전 켜기], 켠 뒤에는 PTT와 무전 화면
        val open = key("무전 켜기", SOFT, NAVY).apply { setOnClickListener { startActivity(Intent(this@MapActivity, MainActivity::class.java)) } }
        val ptt = key("PTT", BLUE, Color.WHITE).apply {
            setOnTouchListener { v, e ->
                when (e.actionMasked) {
                    MotionEvent.ACTION_DOWN -> { v.isPressed = true; RadioService.press() }
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> { v.isPressed = false; RadioService.release() }
                }
                true
            }
        }
        val chat = key("채팅", SOFT, NAVY).apply { setOnClickListener { startActivity(Intent(this@MapActivity, MainActivity::class.java).setAction(MainActivity.OPEN_CHAT)) } }
        val bar = LinearLayout(this).apply {
            setPadding(dp(8), dp(6), dp(8), dp(6)); setBackgroundColor(NAVY)
            addView(open, LinearLayout.LayoutParams(0, dp(48), 1f)); addView(ptt, LinearLayout.LayoutParams(0, dp(48), 1.6f).apply { marginStart = dp(8) }); addView(chat, LinearLayout.LayoutParams(0, dp(48), 1f).apply { marginStart = dp(8) })
        }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; fitsSystemWindows = true; setBackgroundColor(NAVY)
            addView(web, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f)); addView(bar)
        })
        scope.launch { RadioService.state.collect { s ->
            ptt.visibility = if (s.running) View.VISIBLE else View.GONE
            chat.visibility = ptt.visibility
            open.text = when { !s.running -> "무전 켜기"; !s.linked -> "연결 중"; s.kept > 0 -> "못 들음 ${s.kept}"; else -> "무전 ${s.channel}번" }
            chat.text = if (s.unread > 0) "채팅 ${s.unread}" else "채팅"
            for ((k, hot) in listOf(open to (s.kept > 0), chat to (s.unread > 0))) { k.setTextColor(if (hot) Color.WHITE else NAVY); (k.background as GradientDrawable).setColor(if (hot) TALK else SOFT) }
            // 새 무전이 켜져 있는 동안에는 화면 안의 옛 PTT 줄을 감춘다. 꺼져 있으면 옛 무전을 그대로 쓴다
            if (s.running != radio) { radio = s.running; tell("radio", radio) }
            ptt.text = when { s.talking -> "말하는 중"; s.speaker != null -> "${s.speaker}"; else -> "PTT" }
            (ptt.background as GradientDrawable).setColor(if (s.talking) TALK else if (s.linked) BLUE else 0xFF6B7699.toInt())
        } }
        GeoService.sink = { l -> if (l == null) tell("fail", 2) else fix(l) }
        if (b != null) web.restoreState(b)
        if (web.url == null) web.loadUrl("$HOME$START")
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun key(t: String, color: Int, ink: Int) = Button(this).apply {
        text = t; textSize = 17f; setTextColor(ink); typeface = Typeface.DEFAULT_BOLD; isAllCaps = false; stateListAnimator = null; maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END
        minHeight = 0; minimumHeight = 0; setPadding(dp(8), 0, dp(8), 0); background = GradientDrawable().apply { setColor(color); cornerRadius = dp(12).toFloat() }
    }
    private fun toast(t: String) = Toast.makeText(this, t, Toast.LENGTH_LONG).show()

    // ── 위치 ──
    private fun tell(k: String, v: Any) { page?.postMessage(JSONObject().put(k, v).toString()) }
    private fun fix(l: Location) = tell("fix", JSONObject().apply {
        put("lat", l.latitude); put("lng", l.longitude); put("acc", l.accuracy.toDouble()); put("at", l.time)
        if (l.hasAltitude()) put("alt", l.altitude)
        if (l.hasVerticalAccuracy()) put("altAcc", l.verticalAccuracyMeters.toDouble())
        if (l.hasBearing()) put("head", l.bearing.toDouble())
        if (l.hasSpeed()) put("speed", l.speed.toDouble())
    })

    private fun heard(t: String, reply: JavaScriptReplyProxy) {
        val m = runCatching { JSONObject(t) }.getOrNull() ?: return
        page = reply
        when (m.optString("do")) {
            "hello" -> { wantGeo = false; stopGeo(); tell("radio", radio) }
            "geo" -> { wantGeo = m.optBoolean("on"); if (wantGeo) startGeo() else stopGeo() }
            "save" -> keep(m.optString("name"), m.optString("type"), m.optString("data"))
            "saveFail" -> toast("파일을 저장하지 못했어요")
        }
    }
    private fun stopGeo() { stopService(Intent(this, GeoService::class.java)) }
    private fun startGeo() {
        if (GeoService.allowed(this)) { runCatching { startForegroundService(Intent(this, GeoService::class.java)) }.onFailure { tell("fail", 2) }; return }
        // 허용 창이 뜨기 전에 왜 쓰는지 먼저 알린다
        AlertDialog.Builder(this).setTitle("근무 중 위치를 써요")
            .setMessage("ON-지기는 근무하는 동안 내 위치를 상황실 지도에 보여 주려고 위치를 모아요. 근무 중에는 화면을 끄거나 다른 앱을 써도 계속 모아요.\n\n휴식이나 퇴근을 누르면 멈춰요. 위치를 보내는 동안에는 알림이 떠 있어요.")
            .setPositiveButton("동의하고 계속") { _, _ -> requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION) + if (Build.VERSION.SDK_INT >= 33) arrayOf(Manifest.permission.POST_NOTIFICATIONS) else emptyArray(), GEO) }
            .setNegativeButton("쓰지 않기") { _, _ -> tell("fail", 1) }.setOnCancelListener { tell("fail", 1) }.show()
    }

    override fun onRequestPermissionsResult(q: Int, p: Array<out String>, r: IntArray) {
        super.onRequestPermissionsResult(q, p, r)
        when (q) {
            GEO -> if (GeoService.allowed(this)) { if (wantGeo) startGeo() } else tell("fail", 1)
            MEDIA -> { media?.let { grant(it) }; media = null }
        }
    }

    // ── 마이크와 카메라 ──
    private fun has(p: String) = checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED
    private fun need(r: PermissionRequest) = r.resources.mapNotNull { when (it) { PermissionRequest.RESOURCE_AUDIO_CAPTURE -> Manifest.permission.RECORD_AUDIO; PermissionRequest.RESOURCE_VIDEO_CAPTURE -> Manifest.permission.CAMERA; else -> null } }
    private fun grant(r: PermissionRequest) {
        val ok = r.resources.filter { it == PermissionRequest.RESOURCE_AUDIO_CAPTURE && has(Manifest.permission.RECORD_AUDIO) || it == PermissionRequest.RESOURCE_VIDEO_CAPTURE && has(Manifest.permission.CAMERA) }
        if (ok.isEmpty()) r.deny() else r.grant(ok.toTypedArray())
    }
    private fun ours(u: Uri?) = u != null && Uri.parse(HOME).let { u.scheme == it.scheme && u.host == it.host && u.port == it.port }

    private val chrome = object : WebChromeClient() {
        override fun onPermissionRequest(r: PermissionRequest) {
            if (!ours(r.origin)) return r.deny()
            val no = need(r).filterNot { has(it) }
            if (no.isEmpty()) grant(r) else { media?.deny(); media = r; requestPermissions(no.toTypedArray(), MEDIA) }
        }
        override fun onPermissionRequestCanceled(r: PermissionRequest) { if (media === r) media = null }
        override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
            files?.onReceiveValue(null); files = cb; shot = null
            val many = p.mode == FileChooserParams.MODE_OPEN_MULTIPLE
            val camera = if (p.isCaptureEnabled && p.acceptTypes.any { it.startsWith("image") } && has(Manifest.permission.CAMERA)) {
                shot = FileProvider.getUriForFile(this@MapActivity, "$packageName.files", File(File(cacheDir, "chat").apply { mkdirs() }, "shot-${System.currentTimeMillis()}.jpg"))
                Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, shot).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            } else null
            return try { startActivityForResult(camera ?: p.createIntent().putExtra(Intent.EXTRA_ALLOW_MULTIPLE, many), FILES); true }
            catch (_: ActivityNotFoundException) { files = null; toast("파일을 고를 수 있는 앱이 없어요"); false }
        }
        // 새 창으로 여는 것은 밖의 브라우저로
        override fun onCreateWindow(v: WebView, d: Boolean, u: Boolean, m: android.os.Message): Boolean = false
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(q: Int, r: Int, i: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(q, r, i)
        if (q != FILES) return
        val got = if (r != RESULT_OK) null else shot?.let { arrayOf(it) } ?: i?.clipData?.let { c -> Array(c.itemCount) { c.getItemAt(it).uri } } ?: FileChooserParamsResult(r, i)
        files?.onReceiveValue(got); files = null
    }
    private fun FileChooserParamsResult(r: Int, i: Intent?) = WebChromeClient.FileChooserParams.parseResult(r, i)

    // ── 쪽 옮기기 ──
    private val client = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(v: WebView, q: WebResourceRequest): Boolean {
            if (!q.isForMainFrame || ours(q.url)) return false
            val u = q.url
            if (u.scheme !in setOf("https", "http", "tel", "mailto", "sms", "smsto", "geo", "kakaomap", "nmap", "tmap")) return true
            try { startActivity(Intent(if (u.scheme == "tel") Intent.ACTION_DIAL else if (u.scheme?.startsWith("sms") == true) Intent.ACTION_SENDTO else Intent.ACTION_VIEW, u)) } catch (_: ActivityNotFoundException) { toast("열 수 있는 앱이 없어요") }
            return true
        }
        override fun onReceivedError(v: WebView, q: WebResourceRequest, e: WebResourceError) {
            if (!q.isForMainFrame) return
            stopGeo()
            v.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='font:18px sans-serif;padding:60px 24px;text-align:center;color:#13204b'><h2>인터넷이 안 돼요</h2><p>연결되면 아래를 눌러 주세요</p><a style='display:inline-block;padding:16px 28px;border-radius:14px;background:#1b4fd8;color:#fff;text-decoration:none;font-weight:700' href='$HOME$START'>다시 열기</a>", "text/html", "utf-8", null)
        }
        /** 휴대폰이 화면을 지웠으면 다시 연다. 앱까지 꺼지지 않는다 */
        override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean { stopGeo(); recreate(); return true }
    }

    // ── 내려받기 ──
    private fun save(url: String) {
        if (url.startsWith("blob:") || url.startsWith("data:")) web.evaluateJavascript("onjigiSave(${JSONObject.quote(url)})", null)
        else runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
    }
    private fun keep(name: String, type: String, data: String) { scope.launch {
        val ok = withContext(Dispatchers.IO) { runCatching {
            val n = name.replace(Regex("[\\\\/:*?\"<>|\\x00-\\x1f]"), "_").ifBlank { "온지기-${System.currentTimeMillis()}" }
            val raw = Base64.decode(data, Base64.DEFAULT)
            if (Build.VERSION.SDK_INT >= 29) {
                val u = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, ContentValues().apply { put(MediaStore.Downloads.DISPLAY_NAME, n); put(MediaStore.Downloads.MIME_TYPE, type.ifBlank { "application/octet-stream" }) })!!
                contentResolver.openOutputStream(u)!!.use { it.write(raw) }
            } else File(getExternalFilesDir(null), n).writeBytes(raw)
        }.isSuccess }
        toast(if (ok) "내 파일 → 다운로드에 저장했어요" else "파일을 저장하지 못했어요")
    } }

    // ── 앱 ──
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() { if (web.canGoBack()) web.goBack() else moveTaskToBack(true) }
    override fun dispatchKeyEvent(e: android.view.KeyEvent) = RadioService.key(e, web.hasFocus()) || super.dispatchKeyEvent(e)
    override fun onResume() { super.onResume(); RadioService.front(true) }
    override fun onPause() { RadioService.front(false); super.onPause() }
    override fun onSaveInstanceState(o: Bundle) { super.onSaveInstanceState(o); web.saveState(o) }
    override fun onDestroy() {
        GeoService.sink = null; stopGeo(); scope.cancel(); files?.onReceiveValue(null)
        (web.parent as? android.view.ViewGroup)?.removeView(web); web.destroy(); super.onDestroy()
    }

    companion object {
        private const val GEO = 1; private const val MEDIA = 2; private const val FILES = 3
        private const val NAVY = 0xFF13204B.toInt(); private const val BLUE = 0xFF1B4FD8.toInt(); private const val TALK = 0xFFDB470B.toInt(); private const val SOFT = 0xFFE3E8F6.toInt()
    }
}
