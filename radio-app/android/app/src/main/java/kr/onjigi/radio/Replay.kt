package kr.onjigi.radio

import android.app.Activity
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.*
import kotlinx.coroutines.*
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

/** 다시 듣기: 지난 24시간의 무전을 차례로 보여 주고, 누르면 그 말만 튼다. 무전이 오면 바로 멈춘다 */
class Replay(private val a: Activity, private val scope: CoroutineScope, private val box: FrameLayout, private val back: () -> Unit) : Page {
    private var items = emptyList<Tape.Item>()
    private var player: MediaPlayer? = null
    private var on: Tape.Item? = null
    private var was: String? = null
    private val none = words("아직 무전이 없어요", 17f, GRAY)
    private val live = words("", 17f, 0xFFFFFFFF.toInt(), true).apply { gravity = Gravity.CENTER; setPadding(dp(12), dp(10), dp(12), dp(10)); background = round(TALK); visibility = View.GONE }

    private fun dp(v: Int) = (v * a.resources.displayMetrics.density).toInt()
    private fun round(color: Int) = GradientDrawable().apply { setColor(color); cornerRadius = dp(14).toFloat() }
    private fun words(t: String, size: Float, color: Int = NAVY, bold: Boolean = false) = TextView(a).apply { text = t; textSize = size; setTextColor(color); if (bold) typeface = Typeface.DEFAULT_BOLD }

    private val rows = object : BaseAdapter() {
        override fun getCount() = items.size
        override fun getItem(i: Int) = items[i]
        override fun getItemId(i: Int) = items[i].at
        override fun getView(i: Int, v: View?, p: ViewGroup): View {
            val x = items[i]
            val row = v as? LinearLayout ?: LinearLayout(a).apply {
                gravity = Gravity.CENTER_VERTICAL; minimumHeight = dp(64); setPadding(dp(14), dp(8), dp(14), dp(8))
                addView(words("", 24f, BLUE, true), LinearLayout.LayoutParams(dp(40), WRAP_CONTENT))
                addView(LinearLayout(a).apply { orientation = LinearLayout.VERTICAL; addView(words("", 19f, bold = true)); addView(words("", 15f, GRAY)) }, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
            }
            val now = x.at == on?.at
            val text = row.getChildAt(1) as LinearLayout
            (row.getChildAt(0) as TextView).text = if (now) "■" else "▶"
            val new = x.at in RadioService.missed
            (text.getChildAt(0) as TextView).text = if (new) "${x.name} · 못 들음" else x.name
            (text.getChildAt(0) as TextView).setTextColor(if (new) TALK else NAVY)
            (text.getChildAt(1) as TextView).text = "${day(x.at)} ${HM.format(x.at)} · ${if (x.secs < 60) "${x.secs}초" else "${x.secs / 60}분 ${x.secs % 60}초"}"
            row.background = round(if (now) 0xFFDDE6FF.toInt() else 0xFFFFFFFF.toInt())
            row.contentDescription = "${x.name}${if (new) ", 못 들은 무전" else ""}, ${HM.format(x.at)}, ${if (now) "멈추기" else "다시 듣기"}"
            return row
        }
    }

    fun open(): Replay {
        val col = LinearLayout(a).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(18), dp(18), dp(18), dp(12)) }
        col.addView(LinearLayout(a).apply {
            gravity = Gravity.CENTER_VERTICAL
            addView(Button(a).apply {
                text = "← 무전"; textSize = 18f; setTextColor(NAVY); typeface = Typeface.DEFAULT_BOLD; isAllCaps = false; background = round(0xFFE3E8F6.toInt()); stateListAnimator = null
                minWidth = 0; minimumWidth = 0; setPadding(dp(6), 0, dp(6), 0); setOnClickListener { a.onBackPressed() }
            }, LinearLayout.LayoutParams(dp(96), dp(50)))
            addView(words("무전 다시 듣기", 24f, bold = true), LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f).apply { marginStart = dp(14) })
        })
        fun put(v: View, top: Int, h: Int = WRAP_CONTENT, w: Float = 0f) = col.addView(v, LinearLayout.LayoutParams(MATCH_PARENT, h, w).apply { topMargin = dp(top) })
        put(words("이 휴대폰에만 24시간 남고 저절로 지워져요", 15f, GRAY), 10)
        put(live, 10)
        put(none, 16)
        put(ListView(a).apply {
            adapter = rows; divider = null; dividerHeight = dp(8); setSelector(android.R.color.transparent); isVerticalScrollBarEnabled = true
            setOnItemClickListener { _, _, i, _ -> items.getOrNull(i)?.let { if (on?.at == it.at) stop() else play(it) } }
        }, 12, 0, 1f)
        box.removeAllViews(); box.addView(col)
        load()
        return this
    }

    private fun load() { scope.launch {
        val l = withContext(Dispatchers.IO) { Tape.list(a) }
        items = l
        none.visibility = if (l.isEmpty()) View.VISIBLE else View.GONE
        rows.notifyDataSetChanged()
    } }

    private fun play(x: Tape.Item) {
        stop()
        val s = RadioService.state.value
        if (s.speaker != null || s.talking) return
        runCatching {
            player = MediaPlayer().apply {
                setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                setDataSource(x.file.path); setOnCompletionListener { stop() }; setOnErrorListener { _, _, _ -> stop(); true }
                prepare(); start()
            }
            on = x
            RadioService.heard(x.at)
        }.onFailure { stop(); Toast.makeText(a, "이 무전은 틀 수 없어요", Toast.LENGTH_SHORT).show(); load() }
        rows.notifyDataSetChanged()
    }

    private fun stop() { player?.runCatching { release() }; player = null; on = null; rows.notifyDataSetChanged() }

    /** 진짜 무전이 먼저다 */
    override fun draw(s: RadioService.State) {
        val now = if (s.talking) "지금 말하세요" else s.speaker?.let { "$it · 말하는 중" }
        if (now != null && on != null) stop()
        live.text = now ?: ""; live.visibility = if (now == null) View.GONE else View.VISIBLE
        if (was != null && now == null) scope.launch { delay(900); load() }
        was = now
    }

    override fun close() { stop(); back() }
    fun hush() = stop()

    private fun day(t: Long): String { val c = Calendar.getInstance(); val d = c.get(Calendar.DAY_OF_YEAR); c.timeInMillis = t; return if (c.get(Calendar.DAY_OF_YEAR) == d) "오늘" else "어제" }

    private companion object {
        val HM = SimpleDateFormat("HH:mm", Locale.KOREA)
        const val NAVY = 0xFF13204B.toInt(); const val BLUE = 0xFF1B4FD8.toInt(); const val GRAY = 0xFF56607E.toInt(); const val TALK = 0xFFDB470B.toInt()
    }
}

/** 무전 화면 위에 여는 화면 */
interface Page { fun close(); fun draw(s: RadioService.State) {} }
