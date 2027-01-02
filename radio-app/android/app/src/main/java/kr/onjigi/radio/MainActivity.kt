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
    private var shown: Boolean? = null
    private var draw: (RadioService.State) -> Unit = {}

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        box = FrameLayout(this)
        // 왼쪽 위 이름. 개발자 표시는 켤 때 4초만, 대표 총괄에게는 계속 보인다. 화면이 바뀌어도 이 줄은 그대로다
        val maker = words("개발자 K2", 12f, GRAY)
        val head = LinearLayout(this).apply {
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
                if (shown != s.running) { shown = s.running; page = null; if (s.running) radio() else join(s.error) }
                if (page != null) return@collect
                draw(s)
            }
        }
        fromNotice()
    }

    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); fromNotice() }

    /** 알림의 [종료]도 여기로 와서 한 번 더 묻는다 */
    private fun fromNotice() {
        if (intent?.action != ASK_END) return
        intent.action = null
        if (RadioService.state.value.running) askEnd()
    }

    /** 열려 있는 설정 화면. 뒤로 가기는 무전 화면으로 */
    private var page: Numbers? = null
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() { page?.let { page = null; it.close() } ?: @Suppress("DEPRECATION") super.onBackPressed() }

    private var asking: AlertDialog? = null
    private fun askEnd() {
        if (asking?.isShowing == true) return
        asking = AlertDialog.Builder(this).setMessage("정말 종료하시겠습니까?")
            .setPositiveButton("종료") { _, _ -> if (RadioService.state.value.running) startService(Intent(this, RadioService::class.java).setAction(RadioService.STOP)) }
            .setNegativeButton("취소", null).show()
    }

    override fun onDestroy() { asking?.dismiss(); scope.cancel(); super.onDestroy() }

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
        col.put(words("무전 소리는 저장하지 않아요. 누르기 전 소리는 나가지 않아요.\n근무 중에는 마이크 표시(초록 점)가 켜져 있어요.", 14f, GRAY), 14)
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
        val who = words("", 24f, bold = true).apply { gravity = Gravity.CENTER; maxLines = 3; accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE }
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
        col.put(ptt, 14, 180)
        // [설정]은 대표 총괄에게만 보인다
        val set = button("설정", 0xFFE3E8F6.toInt(), NAVY).apply { setOnClickListener { Numbers(this@MainActivity, scope, store, box) { radio(); draw(RadioService.state.value) }.open().also { page = it } } }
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
            set.visibility = if (s.owner) View.VISIBLE else View.GONE
            less.alpha = if (s.channel > 1 && !store.locked) 1f else .35f
            more.alpha = if (s.channel < Store.CHANNELS && !store.locked) 1f else .35f
            logs.visibility = if (s.boss) View.VISIBLE else View.GONE
            (ptt.layoutParams as LinearLayout.LayoutParams).let { p -> val h = dp(if (s.boss) 130 else 180); if (p.height != h) { p.height = h; ptt.layoutParams = p } }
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
            link.text = if (s.linked) (if (s.boss) "연결됨 · 총괄" else "연결됨") else s.note.ifEmpty { "연결하는 중이에요" }
            link.background = round(if (s.linked) GREEN else RED, 12)
            who.text = when { s.talking -> "지금 말하세요"; s.speaker != null -> "${s.speaker}\n말하는 중"; else -> "" }
            people.text = if (!s.linked) "" else if (s.people.isEmpty()) "아직 다른 사람이 없어요" else "함께 있는 사람 ${s.people.size}명 · ${s.people.joinToString(", ")}"
            if (s.talking) { told?.cancel(); told = null }
            if (told == null) { ptt.textSize = if (s.talking) 28f else 32f; ptt.text = if (s.talking) "말하는 중" else "PTT" }
            ptt.background = android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(0x33FFFFFF), round(if (s.talking) TALK else if (s.linked) BLUE else 0xFF9AA5C4.toInt(), 28), null)
        }
    }

    private fun need() = listOfNotNull(Manifest.permission.RECORD_AUDIO, if (Build.VERSION.SDK_INT >= 33) Manifest.permission.POST_NOTIFICATIONS else null)
    private fun allowed() = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    private fun ask() = requestPermissions(need().toTypedArray(), 1)
    override fun onRequestPermissionsResult(code: Int, p: Array<out String>, r: IntArray) {
        super.onRequestPermissionsResult(code, p, r)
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
        const val ASK_END = "ask_end"
        private const val NAVY = 0xFF13204B.toInt(); private const val BLUE = 0xFF1B4FD8.toInt(); private const val GREEN = 0xFF0B7A43.toInt(); private const val RED = 0xFFB3261E.toInt(); private const val TALK = 0xFFDB470B.toInt(); private const val GRAY = 0xFF56607E.toInt()
    }
}
