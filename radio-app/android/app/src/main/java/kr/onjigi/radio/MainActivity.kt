package kr.onjigi.radio

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.text.InputFilter
import android.text.InputType
import android.view.Gravity
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.*
import kotlinx.coroutines.*

class MainActivity : Activity() {
    private val scope = MainScope()
    private val store by lazy { Store(this) }
    private lateinit var box: FrameLayout
    private lateinit var head: View
    private var shown: Boolean? = null
    private var draw: (RadioService.State) -> Unit = {}

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        box = FrameLayout(this)
        // 왼쪽 위 이름. 개발자 표시는 켤 때 4초만, 대표 총괄에게는 계속 보인다. 화면이 바뀌어도 이 줄은 그대로다
        val maker = words("개발자 K2", 12f, GRAY)
        head = LinearLayout(this).apply {
            gravity = Gravity.CENTER_VERTICAL; setPadding(dp(18), dp(8), dp(18), 0)
            addView(words("ON-지기", 16f, bold = true)); addView(maker, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { marginStart = dp(8) })
        }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; fitsSystemWindows = true
            addView(head); addView(box, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
        })
        var opening = b == null
        fun sign() { maker.visibility = if (opening || RadioService.state.value.owner) View.VISIBLE else View.INVISIBLE }
        if (opening) scope.launch { delay(4000); opening = false; sign() }
        scope.launch {
            RadioService.state.collect { s ->
                sign()
                if (shown != s.running) { shown = s.running; page?.close(); page = null; if (s.running) radio() else join(s.error) }
                page?.let { it.draw(s); return@collect }
                draw(s)
            }
        }
        fromNotice()
    }

    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); fromNotice() }

    private fun chat() {
        head.visibility = View.GONE
        Chat(this, scope, store, box) { head.visibility = View.VISIBLE; radio(); draw(RadioService.state.value) }.open().also { page = it; it.draw(RadioService.state.value); RadioService.chatRead() }
    }

    /** 지도 앱에서 바로 채팅을 열었으면, 뒤로 가기는 지도로 */
    private var visit = false

    /** 알림의 [종료]도 여기로 와서 한 번 더 묻는다 */
    private fun fromNotice() {
        if (intent?.action == OPEN_CHAT) {
            intent.action = null
            if (RadioService.state.value.running && page !is Chat) { page?.close(); page = null; if (shown != true) { shown = true; radio() }; visit = true; chat() }
            return
        }
        visit = false
        if (intent?.action != ASK_END) return
        intent.action = null
        if (RadioService.state.value.running) askEnd()
    }

    /** 열려 있는 설정 화면. 뒤로 가기는 무전 화면으로 */
    private var page: Page? = null
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() { page?.let { page = null; it.close(); if (visit) { visit = false; finish() } } ?: @Suppress("DEPRECATION") super.onBackPressed() }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(q: Int, r: Int, i: Intent?) { @Suppress("DEPRECATION") super.onActivityResult(q, r, i); if (q == Chat.PICK && r == RESULT_OK) (page as? Chat)?.picked(i) }

    private var asking: AlertDialog? = null
    private fun askEnd() {
        if (asking?.isShowing == true) return
        asking = AlertDialog.Builder(this).setMessage("정말 종료하시겠습니까?")
            .setPositiveButton("종료") { _, _ -> if (RadioService.state.value.running) startService(Intent(this, RadioService::class.java).setAction(RadioService.STOP)) }
            .setNegativeButton("취소", null).show()
    }

    override fun onDestroy() { asking?.dismiss(); (page as? Replay)?.hush(); scope.cancel(); super.onDestroy() }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun round(color: Int, r: Int = 16) = GradientDrawable().apply { setColor(color); cornerRadius = dp(r).toFloat() }
    private fun words(t: String, size: Float, color: Int = NAVY, bold: Boolean = false) = TextView(this).apply {
        text = t; textSize = size; setTextColor(color); if (bold) typeface = Typeface.DEFAULT_BOLD
    }
    private fun LinearLayout.put(v: View, top: Int = 0, h: Int = WRAP_CONTENT, weight: Float = 0f) =
        addView(v, LinearLayout.LayoutParams(MATCH_PARENT, if (h > 0) dp(h) else h, weight).apply { topMargin = dp(top) })
    private fun button(t: String, color: Int, textColor: Int = Color.WHITE) = Button(this).apply {
        text = t; textSize = 19f; setTextColor(textColor); typeface = Typeface.DEFAULT_BOLD; isAllCaps = false; background = round(color); stateListAnimator = null
    }

    /** 처음 화면: 이름과 번호를 넣고 근무 시작 */
    private fun join(error: String?) {
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(22), dp(28), dp(22), dp(28)) }
        fun field(label: String, hint: String, value: String, type: Int, max: Int): EditText {
            col.put(words(label, 16f, bold = true), 18)
            return EditText(this).apply {
                setText(value); this.hint = hint; inputType = type; textSize = 20f; setTextColor(NAVY); setHintTextColor(0xFF8A93AD.toInt()); isSingleLine = true
                filters = arrayOf(InputFilter.LengthFilter(max)); background = round(Color.WHITE, 12).apply { setStroke(dp(1), 0xFFC5CDE3.toInt()) }; setPadding(dp(14), 0, dp(14), 0)
            }.also { col.put(it, 6, 56) }
        }
        col.put(words("ON-지기 무전", 28f, bold = true))
        col.put(words("시험 앱 · 같은 와이파이에서 써 보세요", 15f, GRAY), 4)
        val name = field("내 이름", "예: 정문", store.name, InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PERSON_NAME, 20)
        val code = field("들어오는 번호", "컴퓨터에 나온 6자리", store.code, InputType.TYPE_CLASS_NUMBER, 6)
        val host = field("컴퓨터 주소", "저절로 찾아요", store.host, InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI, 60)
        val told = words(error ?: "", 16f, RED, true).apply { accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE }
        col.put(told, 14)
        val go = button("근무 시작", BLUE)
        col.put(go, 14, 64)
        col.put(words("무전은 다시 들을 수 있게 이 휴대폰에만 24시간 남고 지워져요. 채팅은 정한 기간 동안 상황실 컴퓨터에 남아요. 누르기 전 소리는 나가지 않아요.\n근무 중에는 마이크 표시(초록 점)가 켜져 있어요.", 14f, GRAY), 14)
        box.removeAllViews()
        box.addView(ScrollView(this).apply { addView(col) })
        draw = {}
        suspend fun seek() = withContext(Dispatchers.IO) { runCatching { Relay.find() }.getOrNull() }
        if (store.host.isEmpty()) scope.launch { seek()?.let { if (host.text.isEmpty()) host.setText(it) } }
        go.setOnClickListener {
            store.name = name.text.toString().trim(); store.code = code.text.toString().trim(); store.host = Relay.clean(host.text.toString())
            when {
                store.name.isEmpty() -> told.text = "이름을 적어 주세요"
                store.code.length != 6 -> told.text = "컴퓨터에 나온 6자리 번호를 적어 주세요"
                !allowed() -> ask()
                else -> scope.launch {
                    go.isEnabled = false; go.text = "컴퓨터를 찾는 중"; told.text = ""
                    // 공유기가 컴퓨터 주소를 바꿨을 수 있으니 먼저 찾아보고, 못 찾으면 적힌 주소로 간다
                    val at = seek() ?: store.host
                    go.isEnabled = true; go.text = "근무 시작"
                    if (at.isEmpty()) { told.text = "컴퓨터를 못 찾았어요. 같은 와이파이인지, 컴퓨터에서 중계가 켜져 있는지 봐 주세요"; return@launch }
                    store.host = at; host.setText(at)
                    begin()
                }
            }
        }
    }

    /** 무전 화면: 큰 PTT 하나 */
    @SuppressLint("ClickableViewAccessibility")
    private fun radio() {
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(18), dp(8), dp(18), dp(18)) }
        val link = words("", 17f, Color.WHITE, true).apply { gravity = Gravity.CENTER; setPadding(dp(12), dp(10), dp(12), dp(10)) }
        val who = words("", 24f, bold = true).apply { gravity = Gravity.CENTER; maxLines = 3; setAutoSizeTextTypeUniformWithConfiguration(14, 24, 1, android.util.TypedValue.COMPLEX_UNIT_SP); accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE }
        val people = words("", 16f, GRAY).apply { gravity = Gravity.CENTER; maxLines = 3; ellipsize = android.text.TextUtils.TruncateAt.END }
        val ptt = button("", BLUE).apply { textSize = 34f }
        val end = button("종료", 0xFFE3E8F6.toInt(), NAVY)
        // 무전기의 채널 손잡이: 디지털 화면과 [−] [+]. 화면을 꾹 누르면 잠겨서, 잘못 건드려도 안 바뀐다
        val less = button("−", NAVY).apply { textSize = 26f; contentDescription = "채널 내리기" }
        val more = button("+", NAVY).apply { textSize = 26f; contentDescription = "채널 올리기" }
        val lcd = Lcd(this).apply { locked = store.locked }
        val knob = LinearLayout(this)
        knob.addView(less, LinearLayout.LayoutParams(dp(60), dp(68)))
        knob.addView(lcd, LinearLayout.LayoutParams(0, dp(68), 1f).apply { marginStart = dp(8); marginEnd = dp(8) })
        knob.addView(more, LinearLayout.LayoutParams(dp(60), dp(68)))
        var hint: Toast? = null
        fun tell(t: String) { hint?.cancel(); hint = Toast.makeText(this, t, Toast.LENGTH_SHORT).also { it.show() } }
        fun turn(by: Int) { if (store.locked) tell("채널이 잠겨 있어요. 가운데를 꾹 누르면 풀려요") else RadioService.tune(RadioService.state.value.channel + by) }
        less.setOnClickListener { turn(-1) }
        more.setOnClickListener { turn(1) }
        lcd.setOnClickListener { tell(if (store.locked) "꾹 누르면 풀려요" else "꾹 누르면 잠겨요") }
        lcd.setOnLongClickListener {
            store.locked = !store.locked
            lcd.locked = store.locked
            draw(RadioService.state.value)
            tell(if (store.locked) "채널 ${RadioService.state.value.channel}번으로 잠갔어요" else "잠금을 풀었어요")
            true
        }
        val log = words("", 17f)
        val logs = ScrollView(this).apply { background = round(Color.WHITE, 12); setPadding(dp(14), dp(10), dp(14), dp(10)); addView(log) }
        col.put(link)
        col.put(knob, 30)
        col.put(who, 10, 0, 1f)
        col.put(logs, 8, 0, 1.3f)
        col.put(people, 6)
        // PTT 자리(224)를 가로로 갈라 위는 [무전 다시 듣기], 아래는 [채팅]으로 쓴다. 그만큼 PTT가 줄어든다. 잘못 눌리지 않게 사이를 띄운다
        val talk = button("채팅", 0xFFDDE6FF.toInt(), BLUE).apply { textSize = 17f; minHeight = 0; minimumHeight = 0; setPadding(0, 0, 0, 0); setOnClickListener { chat() } }
        var blink: Job? = null
        var lamp = 0
        val hear = button(HEAR, 0xFFDDE6FF.toInt(), BLUE).apply { textSize = 17f; minHeight = 0; minimumHeight = 0; setPadding(0, 0, 0, 0); setOnClickListener { blink?.cancel(); RadioService.keptRead(); Replay(this@MainActivity, scope, box) { radio(); draw(RadioService.state.value) }.open().also { page = it } } }
        col.put(hear, 12, 42)
        col.put(ptt, 6, 128)
        col.put(talk, 6, 42)
        // [설정]은 번호를 만들 수 있는 총괄에게만 보인다
        val set = button("설정", 0xFFE3E8F6.toInt(), NAVY).apply { setOnClickListener { Numbers(this@MainActivity, scope, store, box, RadioService.state.value.owner) { radio(); draw(RadioService.state.value) }.open().also { page = it } } }
        val foot = LinearLayout(this)
        foot.addView(set, LinearLayout.LayoutParams(0, MATCH_PARENT, 1f).apply { marginEnd = dp(10) })
        foot.addView(end, LinearLayout.LayoutParams(0, MATCH_PARENT, 1f))
        col.put(foot, 14, 56)
        box.removeAllViews(); box.addView(col)
        ptt.setOnTouchListener { v, e ->
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> { v.isPressed = true; v.parent.requestDisallowInterceptTouchEvent(true); RadioService.press() }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> { v.isPressed = false; RadioService.release() }
            }
            true
        }
        end.setOnClickListener { askEnd() }
        var refused = RadioService.state.value.refused
        var told: Job? = null
        val hm = java.text.SimpleDateFormat("HH:mm", java.util.Locale.KOREA)
        draw = { s ->
            lcd.channel = s.channel
            // 단추는 그대로 두고, 못 들은 무전이 있을 때만 옆의 빨간 불이 깜빡인다
            if (s.kept != lamp) {
                lamp = s.kept
                blink?.cancel()
                hear.text = HEAR
                hear.contentDescription = if (s.kept > 0) "$HEAR, 못 들은 무전 ${s.kept}개" else HEAR
                if (s.kept > 0) blink = scope.launch {
                    var lit = true
                    while (isActive) {
                        // 안 읽은 글 표시처럼 빨간 불 안에 숫자만
                        hear.text = android.text.SpannableString("$HEAR  \u2009${s.kept}\u2009 ").apply {
                            val from = HEAR.length + 1
                            setSpan(Lamp(if (lit) 0xFFD21F1F.toInt() else 0x33D21F1F, s.kept), from, length, 0)
                        }
                        lit = !lit
                        delay(600)
                    }
                }
            }
            talk.text = if (s.unread > 0) "채팅 · 새 글 ${s.unread}" else "채팅"
            talk.setTextColor(if (s.unread > 0) Color.WHITE else BLUE); (talk.background as GradientDrawable).setColor(if (s.unread > 0) TALK else 0xFFDDE6FF.toInt())
            set.visibility = if (s.makes) View.VISIBLE else View.GONE
            less.alpha = if (s.channel > 1 && !store.locked) 1f else .35f
            more.alpha = if (s.channel < Store.CHANNELS && !store.locked) 1f else .35f
            logs.visibility = if (s.boss) View.VISIBLE else View.GONE
            // 총괄은 말한 사람 목록이 위로 올라오게 이름 자리를 줄인다
            (who.layoutParams as LinearLayout.LayoutParams).let { p -> val w = if (s.boss) .55f else 1f; if (p.weight != w) { p.weight = w; who.layoutParams = p } }
            log.text = if (s.log.isEmpty()) "말한 사람이 여기에 차례로 남아요" else android.text.SpannableStringBuilder().apply {
                s.log.take(60).forEach { l ->
                    val from = length
                    append("${hm.format(l.at)}  ${l.name}${if (l.missed) " · 못 말함" else ""}\n")
                    if (l.missed) setSpan(android.text.style.ForegroundColorSpan(RED), from, length, 0)
                }
            }
            if (s.refused != refused) {
                refused = s.refused
                told?.cancel()
                told = scope.launch { ptt.text = "잠깐만요"; ptt.textSize = 28f; delay(1500); told = null; draw(RadioService.state.value) }
            }
            link.text = if (s.linked) (if (s.boss) "연결됨 · 총괄" else "연결됨") + (if (s.button) " · 무선 버튼" else "") else s.note.ifEmpty { "연결하는 중이에요" }
            link.background = round(if (s.linked) GREEN else RED, 12)
            who.text = when { s.calling -> "통화 중이에요\n무전은 다시 들을 수 있게 담고 있어요"; s.micBad && s.speaker == null -> if (s.micTaken) "말이 안 나가요\n다른 앱이 마이크를 쓰고 있어요\n통화나 음성 대화를 끝내 주세요" else "말이 안 나가요\n마이크에서 소리가 안 들어와요\n[종료]하고 다시 시작해 주세요"; s.talking -> "지금 말하세요"; s.speaker != null -> "${s.speaker}\n말하는 중"; else -> "" }
            people.text = if (!s.linked) "" else if (s.people.isEmpty()) "아직 다른 사람이 없어요" else "함께 있는 사람 ${s.people.size}명 · ${s.people.joinToString(", ")}"
            if (s.talking) { told?.cancel(); told = null }
            if (told == null) { ptt.textSize = if (s.talking) 28f else 32f; ptt.text = if (s.talking) "말하는 중" else "PTT" }
            ptt.background = android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(0x33FFFFFF), round(if (s.talking) TALK else if (s.linked) BLUE else 0xFF9AA5C4.toInt(), 28), null)
        }
    }

    private fun need() = listOfNotNull(Manifest.permission.RECORD_AUDIO, if (Build.VERSION.SDK_INT >= 33) Manifest.permission.POST_NOTIFICATIONS else null,
        // PTT 단추가 따로 달린 블루투스 이어폰을 찾을 때만 쓴다. 허락하지 않아도 무전은 그대로 된다
        if (Build.VERSION.SDK_INT >= 31) Manifest.permission.BLUETOOTH_CONNECT else null)
    override fun dispatchKeyEvent(e: KeyEvent) = RadioService.key(e, currentFocus is android.widget.EditText) || super.dispatchKeyEvent(e)
    override fun onResume() { super.onResume(); RadioService.front(true) }
    override fun onPause() { RadioService.front(false); super.onPause() }

    private fun allowed() = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    private fun ask() = requestPermissions(need().toTypedArray(), 1)
    override fun onRequestPermissionsResult(code: Int, p: Array<out String>, r: IntArray) {
        super.onRequestPermissionsResult(code, p, r)
        RadioService.paired()
        if (allowed()) { Toast.makeText(this, "이제 [근무 시작]을 한 번 더 눌러 주세요", Toast.LENGTH_LONG).show(); awake() }
        else AlertDialog.Builder(this).setMessage("마이크를 허용해야 무전을 할 수 있어요.").setPositiveButton("설정 열기") { _, _ -> startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))) }.setNegativeButton("닫기", null).show()
    }

    /** 잠근 동안 휴대폰이 앱을 재우지 않게 한 번 부탁한다 */
    @SuppressLint("BatteryLife")
    private fun awake() {
        if (!getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName))
            runCatching { startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))) }
    }

    private fun begin() { startForegroundService(Intent(this, RadioService::class.java).setAction(RadioService.START)) }

    companion object {
        private const val HEAR = "무전 다시 듣기"
        const val ASK_END = "ask_end"
        const val OPEN_CHAT = "open_chat"
        private const val NAVY = 0xFF13204B.toInt(); private const val BLUE = 0xFF1B4FD8.toInt(); private const val GREEN = 0xFF0B7A43.toInt(); private const val RED = 0xFFB3261E.toInt(); private const val TALK = 0xFFDB470B.toInt(); private const val GRAY = 0xFF56607E.toInt()
    }
}

/** 글 옆에 그리는 빨간 불. 안에 숫자가 있다 */
private class Lamp(private val color: Int, private val n: Int) : android.text.style.ReplacementSpan() {
    private fun text() = if (n > 99) "99+" else "$n"
    override fun getSize(p: android.graphics.Paint, t: CharSequence?, s: Int, e: Int, m: android.graphics.Paint.FontMetricsInt?): Int = (p.textSize * 1.9f + p.measureText(text()) * .6f).toInt()
    override fun draw(c: android.graphics.Canvas, t: CharSequence?, s: Int, e: Int, x: Float, top: Int, y: Int, bottom: Int, p: android.graphics.Paint) {
        val was = p.color; val how = p.textAlign; val size = p.textSize
        val r = size * .72f
        val left = x + size * .4f
        val right = left + maxOf(r * 2, p.measureText(text()) + size * .7f)
        val mid = y - size * .35f
        p.color = color
        c.drawRoundRect(left, mid - r, right, mid + r, r, r, p)
        p.color = Color.WHITE; p.textAlign = android.graphics.Paint.Align.CENTER; p.textSize = size * .9f
        c.drawText(text(), (left + right) / 2, y - size * .03f, p)
        p.color = was; p.textAlign = how; p.textSize = size
    }
}
