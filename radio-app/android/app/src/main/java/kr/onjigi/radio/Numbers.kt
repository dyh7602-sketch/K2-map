package kr.onjigi.radio

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.InputFilter
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.*
import kotlinx.coroutines.*
import java.text.SimpleDateFormat
import java.util.Locale

/** 설정: 번호를 기간을 정해 만들고 지우고 나눠 준다. 대표 총괄은 총괄과 근무자 번호를, 다른 회사 총괄은 자기 근무자 번호만 만든다 */
class Numbers(private val a: Activity, private val scope: CoroutineScope, private val store: Store, private val box: FrameLayout, private val owner: Boolean, private val back: () -> Unit) : Page {
    private val list = LinearLayout(a).apply { orientation = LinearLayout.VERTICAL }
    private val told = words("", 16f, RED, true).apply { accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE }
    private val form = LinearLayout(a).apply { orientation = LinearLayout.VERTICAL; visibility = View.GONE }
    private var busy = false
    private var made = ""

    private fun dp(v: Int) = (v * a.resources.displayMetrics.density).toInt()
    private fun round(color: Int, r: Int = 14, line: Int = 0) = GradientDrawable().apply { setColor(color); cornerRadius = dp(r).toFloat(); if (line != 0) setStroke(dp(1), line) }
    private fun words(t: String, size: Float, color: Int = NAVY, bold: Boolean = false) = TextView(a).apply { text = t; textSize = size; setTextColor(color); if (bold) typeface = Typeface.DEFAULT_BOLD }
    private fun button(t: String, color: Int, textColor: Int = Color.WHITE, size: Float = 18f, tap: () -> Unit) = Button(a).apply {
        text = t; textSize = size; setTextColor(textColor); typeface = Typeface.DEFAULT_BOLD; isAllCaps = false; background = round(color); stateListAnimator = null
        minWidth = 0; minimumWidth = 0; setPadding(dp(6), 0, dp(6), 0); setOnClickListener { tap() }
    }
    private fun LinearLayout.put(v: View, top: Int = 0, h: Int = WRAP_CONTENT) = addView(v, LinearLayout.LayoutParams(MATCH_PARENT, if (h > 0) dp(h) else h).apply { topMargin = dp(top) })
    private fun row(vararg v: View) = LinearLayout(a).apply { v.forEachIndexed { i, x -> addView(x, LinearLayout.LayoutParams(0, MATCH_PARENT, 1f).apply { if (i > 0) marginStart = dp(8) }) } }

    fun open(): Numbers {
        val col = LinearLayout(a).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(18), dp(18), dp(18), dp(28)) }
        val head = LinearLayout(a).apply { gravity = Gravity.CENTER_VERTICAL }
        head.addView(button("← 무전", SOFT, NAVY) { a.onBackPressed() }, LinearLayout.LayoutParams(dp(96), dp(50)))
        head.addView(words("설정", 24f, bold = true), LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f).apply { marginStart = dp(14) })
        col.put(head)
        val staff = button("근무자 번호 생성", GREEN) { ask(true) }
        col.put(if (owner) row(button("총괄 번호 생성", BLUE) { ask(false) }, staff) else row(staff), 18, 60)
        col.put(form, 12)
        col.put(told, 10)
        col.put(list, 4)
        box.removeAllViews(); box.addView(ScrollView(a).apply { addView(col) })
        send(mapOf("do" to "list"))
        return this
    }

    override fun close() { keys(); back() }
    private fun keys() { a.getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(box.windowToken, 0) }

    /** 이름과 기간을 넣는 칸 */
    private fun ask(staff: Boolean) {
        told.text = ""
        form.removeAllViews(); form.visibility = View.VISIBLE
        form.background = round(Color.WHITE); form.setPadding(dp(14), dp(14), dp(14), dp(14))
        // 총괄 번호는 누구에게 주는지 먼저 고른다. 다른 회사면 그 회사끼리만 듣는 무전망이 따로 생긴다
        var company = !staff
        var seats: EditText? = null
        fun people() = (seats?.text?.toString()?.toIntOrNull() ?: 20).coerceIn(2, 300)
        if (!staff) {
            val say = words("", 15f, GRAY)
            val crowd = LinearLayout(a).apply { orientation = LinearLayout.VERTICAL }
            lateinit var firm: Button; lateinit var ours: Button
            fun pick(c: Boolean) {
                company = c
                crowd.visibility = if (c) View.VISIBLE else View.GONE
                listOf(firm to c, ours to !c).forEach { (b, on) -> b.background = round(if (on) NAVY else SOFT); b.setTextColor(if (on) Color.WHITE else NAVY); b.isSelected = on }
                say.text = if (c) "그 회사끼리만 들려요. 서로의 무전에 못 들어가요.\n번호는 처음 들어온 휴대폰 하나에서만 써요." else "나와 같은 무전을 함께 듣고 말해요."
            }
            firm = button("다른 회사", SOFT, NAVY, 17f) { pick(true) }
            ours = button("우리 회사", SOFT, NAVY, 17f) { pick(false) }
            form.put(words("누구에게 줄 번호인가요?", 16f, bold = true))
            form.put(row(firm, ours), 6, 52)
            form.put(say, 6)
            val count = EditText(a).apply {
                setText("20"); textSize = 22f; setTextColor(NAVY); isSingleLine = true; gravity = Gravity.CENTER; typeface = Typeface.DEFAULT_BOLD
                inputType = InputType.TYPE_CLASS_NUMBER; imeOptions = EditorInfo.IME_ACTION_DONE; filters = arrayOf(InputFilter.LengthFilter(3)); background = round(Color.WHITE, 12, LINE); contentDescription = "몇 명"
            }
            seats = count
            fun put(n: Int) { count.setText(n.coerceIn(2, 300).toString()); count.clearFocus() }
            crowd.addView(words("함께 쓸 수 있는 사람 (총괄 포함)", 16f, bold = true))
            crowd.put(LinearLayout(a).apply {
                gravity = Gravity.CENTER_VERTICAL
                addView(button("−", SOFT, NAVY, 24f) { put(people() - 5) }.apply { contentDescription = "다섯 명 줄이기" }, LinearLayout.LayoutParams(dp(60), dp(52)))
                addView(count, LinearLayout.LayoutParams(0, dp(52), 1f).apply { marginStart = dp(8); marginEnd = dp(8) })
                addView(words("명", 20f, bold = true))
                addView(button("+", SOFT, NAVY, 24f) { put(people() + 5) }.apply { contentDescription = "다섯 명 늘리기" }, LinearLayout.LayoutParams(dp(60), dp(52)).apply { marginStart = dp(8) })
            }, 6)
            form.put(crowd, 14)
            pick(true)
        }
        form.put(words(if (staff) "근무자 번호 · 행사 이름" else "총괄 번호 · 회사나 총괄 이름", 16f, bold = true), if (staff) 0 else 14)
        val name = EditText(a).apply {
            hint = if (staff) "예: 봄 축제" else "예: B 회사"; textSize = 19f; setTextColor(NAVY); setHintTextColor(0xFF8A93AD.toInt()); isSingleLine = true
            inputType = InputType.TYPE_CLASS_TEXT; imeOptions = EditorInfo.IME_ACTION_DONE; filters = arrayOf(InputFilter.LengthFilter(20)); background = round(Color.WHITE, 12, LINE); setPadding(dp(14), 0, dp(14), 0)
        }
        form.put(name, 6, 52)
        form.put(words("쓸 수 있는 기간 (1일 ~ 3년)", 16f, bold = true), 14)
        val days = EditText(a).apply {
            setText("7"); textSize = 22f; setTextColor(NAVY); isSingleLine = true; gravity = Gravity.CENTER; typeface = Typeface.DEFAULT_BOLD
            inputType = InputType.TYPE_CLASS_NUMBER; imeOptions = EditorInfo.IME_ACTION_DONE; filters = arrayOf(InputFilter.LengthFilter(4)); background = round(Color.WHITE, 12, LINE); contentDescription = "며칠"
        }
        fun now() = (days.text.toString().toIntOrNull() ?: 1).coerceIn(1, MAX)
        fun set(n: Int) { days.setText(n.coerceIn(1, MAX).toString()); days.clearFocus() }
        form.put(LinearLayout(a).apply {
            gravity = Gravity.CENTER_VERTICAL
            addView(button("−", SOFT, NAVY, 24f) { set(now() - 1) }.apply { contentDescription = "하루 줄이기" }, LinearLayout.LayoutParams(dp(60), dp(52)))
            addView(days, LinearLayout.LayoutParams(0, dp(52), 1f).apply { marginStart = dp(8); marginEnd = dp(8) })
            addView(words("일", 20f, bold = true))
            addView(button("+", SOFT, NAVY, 24f) { set(now() + 1) }.apply { contentDescription = "하루 늘리기" }, LinearLayout.LayoutParams(dp(60), dp(52)).apply { marginStart = dp(8) })
        }, 6)
        fun quick(vararg q: Pair<String, Int>) = row(*q.map { (t, n) -> button(t, SOFT, NAVY, 16f) { set(n) } }.toTypedArray())
        form.put(quick("하루" to 1, "일주일" to 7, "한 달" to 30), 8, 48)
        form.put(quick("1년" to 365, "3년" to MAX), 8, 48)
        form.put(button("번호 만들기", if (staff) GREEN else BLUE) {
            val who = name.text.toString().trim()
            if (who.isEmpty()) { told.text = if (staff) "행사 이름을 적어 주세요" else "이름을 적어 주세요" }
            else { keys(); send(mapOf("do" to "add", "name" to who, "days" to now(), "staff" to staff, "company" to company, "seats" to if (company) people() else 0)) }
        }, 14, 56)
    }

    private fun send(q: Map<String, Any>) {
        if (busy) return
        busy = true; told.text = ""
        scope.launch {
            try {
                val (l, id) = withContext(Dispatchers.IO) { Relay.numbers(store.host, store.code, store.device, q) }
                if (id.isNotEmpty()) { made = id; form.visibility = View.GONE }
                show(l)
            } catch (e: Relay.Refused) { told.text = e.message }
            catch (e: CancellationException) { throw e }
            catch (_: Exception) { told.text = "컴퓨터와 이어지지 않았어요. 잠깐 뒤에 다시 해 주세요" }
            finally { busy = false }
        }
    }

    private fun show(all: List<Relay.Number>) {
        list.removeAllViews()
        val (staff, lead) = all.sortedByDescending { it.id == made }.partition { it.staff }
        if (owner) part("총괄 번호", lead, "아직 만든 총괄 번호가 없어요")
        part("근무자 번호", staff, "근무자 번호가 없어요. 위에서 만들어 주세요")
    }

    private fun part(title: String, l: List<Relay.Number>, none: String) {
        list.put(words(title, 19f, bold = true), 18)
        if (l.isEmpty()) list.put(words(none, 16f, GRAY), 6)
        l.forEach { n ->
            val over = n.until in 1..System.currentTimeMillis()
            val card = LinearLayout(a).apply { orientation = LinearLayout.VERTICAL; background = round(Color.WHITE, 14, if (n.id == made) GREEN else 0); setPadding(dp(14), dp(12), dp(14), dp(12)) }
            card.put(words(n.name, 17f, bold = true))
            if (!n.staff) card.put(words(if (!n.company) "우리 회사 · 같은 무전" else "다른 회사 · 무전 따로" + if (n.used) "" else " · 아직 안 들어옴", 15f, if (n.company) BLUE else GRAY), 2)
            if (n.who.isNotEmpty()) card.put(words("쓰는 사람: ${n.who}", 17f, bold = true), 2)
            if (n.company) card.put(words("지금 ${n.now}명" + if (n.seats > 0) " / ${n.seats}명까지" else "", 17f, bold = true), 2)
            card.put(words(n.code.chunked(3).joinToString(" "), 30f, if (over) GRAY else NAVY, true).apply { contentDescription = n.code.toList().joinToString(" ") }, 2)
            val end = when { n.stop -> "끊었어요 · 지금은 쓸 수 없어요"; n.until == 0L -> "기간 없음 · 지울 때까지 계속 쓸 수 있어요"; over -> "기간이 끝났어요"; else -> "${DAY.format(n.until)}까지 · ${left(n.until)}" }
            card.put(words(end, 15f, if (over || n.stop) RED else GRAY), 2)
            val drop = button("지우기", 0xFFFBE9E7.toInt(), RED, 16f) { sure(n) }
            if (!over && n.id != "base") card.put(if (n.stop) button("다시 쓰게 하기", GREEN, size = 17f) { send(mapOf("do" to "start", "id" to n.id)) } else button("끊기", RED, size = 17f) { halt(n) }, 10, 50)
            if (!over && !n.stop) card.put(button("카카오톡으로 보내기", KAKAO, 0xFF191919.toInt(), 17f) { share(n, true) }, 10, 50)
            card.put(if (over || n.stop) row(drop) else row(button("다른 앱으로 보내기", SOFT, NAVY, 16f) { share(n, false) }, drop), 8, 48)
            list.put(card, 8)
        }
    }

    /** 카카오톡을 바로 열어 받을 사람을 고르게 한다. 카카오톡이 없으면 다른 앱을 고른다 */
    private fun share(n: Relay.Number, kakao: Boolean) {
        val t = "ON-지기 무전 ${if (n.staff) "근무자" else "총괄"} 번호: ${n.code}" + if (n.until > 0) "\n${DAY.format(n.until)}까지 쓸 수 있어요" else ""
        val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t)
        if (kakao && runCatching { a.startActivity(Intent(send).setPackage("com.kakao.talk")) }.isSuccess) return
        if (kakao) Toast.makeText(a, "카카오톡이 없어서 다른 앱을 보여 드려요", Toast.LENGTH_SHORT).show()
        a.startActivity(Intent.createChooser(send, "번호 보내기"))
    }

    private fun left(t: Long): String { val h = (t - System.currentTimeMillis()) / 3600_000; return if (h >= 24) "${h / 24}일 남음" else "${h + 1}시간 남음" }

    private fun halt(n: Relay.Number) {
        AlertDialog.Builder(a).setMessage("“${n.name}” 을 끊을까요?\n" + (if (n.company) "그 회사 총괄과 근무자가 모두 바로 나가고, 다시 쓰게 할 때까지 못 들어와요." else "이 번호로 들어와 있는 사람이 바로 나가고, 다시 쓰게 할 때까지 못 들어와요."))
            .setPositiveButton("끊기") { _, _ -> send(mapOf("do" to "stop", "id" to n.id)) }.setNegativeButton("취소", null).show()
    }

    private fun sure(n: Relay.Number) {
        AlertDialog.Builder(a).setMessage("“${n.name}” 번호를 지울까요?\n" + if (n.company) "그 회사 총괄과 근무자가 모두 바로 나가고, 그 회사 근무자 번호도 지워져요." else "이 번호로 들어와 있는 사람은 바로 나가게 돼요.")
            .setPositiveButton("지우기") { _, _ -> send(mapOf("do" to "drop", "id" to n.id)) }.setNegativeButton("취소", null).show()
    }

    private companion object {
        const val MAX = 1095
        val DAY get() = SimpleDateFormat("yyyy년 M월 d일 HH:mm", Locale.KOREA)
        const val NAVY = 0xFF13204B.toInt(); const val BLUE = 0xFF1B4FD8.toInt(); const val GREEN = 0xFF0B7A43.toInt(); const val RED = 0xFFB3261E.toInt(); const val GRAY = 0xFF56607E.toInt(); const val SOFT = 0xFFE3E8F6.toInt(); const val KAKAO = 0xFFFEE500.toInt(); const val LINE = 0xFFC5CDE3.toInt()
    }
}
