package kr.onjigi.radio

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.view.View

/** 무전기의 디지털 화면: 채널 숫자와 자물쇠 */
class Lcd(c: Context) : View(c) {
    var channel = 1
        set(v) { if (field != v) { field = v; say() } }
    var locked = false
        set(v) { if (field != v) { field = v; say() } }
    private val d = resources.displayMetrics.density
    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    private val r = RectF()

    init { say() }

    private fun say() {
        contentDescription = if (locked) "채널 $channel, 잠김. 길게 누르면 풀려요" else "채널 $channel. 길게 누르면 잠겨요"
        invalidate()
    }

    override fun onDraw(g: Canvas) {
        val w = width.toFloat()
        val h = height.toFloat()
        p.style = Paint.Style.FILL
        p.color = 0xFF0B1712.toInt()
        r.set(0f, 0f, w, h)
        g.drawRoundRect(r, 12 * d, 12 * d, p)
        p.style = Paint.Style.STROKE
        p.strokeWidth = 2 * d
        p.color = 0xFF34463C.toInt()
        r.inset(d, d)
        g.drawRoundRect(r, 11 * d, 11 * d, p)
        p.style = Paint.Style.FILL
        // 윗줄: 글자와 자물쇠
        p.color = ON
        p.typeface = Typeface.DEFAULT_BOLD
        p.textSize = 15 * d
        g.drawText("채널", 12 * d, 23 * d, p)
        if (locked) lock(g, w - 30 * d, 8 * d)
        // 숫자 두 자리
        val dh = h - 62 * d
        val dw = dh * .56f
        val gap = dw * .3f
        val x = (w - 2 * dw - gap) / 2
        digit(g, x, 32 * d, dw, dh, channel / 10)
        digit(g, x + dw + gap, 32 * d, dw, dh, channel % 10)
        p.color = ON
        p.textSize = 13 * d
        p.typeface = Typeface.DEFAULT
        val t = if (locked) "잠김 · 꾹 누르면 풀림" else "꾹 누르면 잠김"
        g.drawText(t, (w - p.measureText(t)) / 2, h - 10 * d, p)
    }

    private fun lock(g: Canvas, x: Float, y: Float) {
        p.style = Paint.Style.STROKE
        p.strokeWidth = 2.4f * d
        r.set(x + 4 * d, y + d, x + 14 * d, y + 13 * d)
        g.drawArc(r, 180f, 180f, false, p)
        p.style = Paint.Style.FILL
        r.set(x, y + 7 * d, x + 18 * d, y + 20 * d)
        g.drawRoundRect(r, 2.5f * d, 2.5f * d, p)
    }

    /** 일곱 막대로 그린 숫자. 꺼진 막대도 흐리게 보인다 */
    private fun digit(g: Canvas, x: Float, y: Float, w: Float, h: Float, n: Int) {
        val t = w * .17f
        val m = (h - t) / 2
        val bars = arrayOf(
            floatArrayOf(x + t, y, x + w - t, y + t), floatArrayOf(x + w - t, y + t, x + w, y + m), floatArrayOf(x + w - t, y + m + t, x + w, y + h - t),
            floatArrayOf(x + t, y + h - t, x + w - t, y + h), floatArrayOf(x, y + m + t, x + t, y + h - t), floatArrayOf(x, y + t, x + t, y + m), floatArrayOf(x + t, y + m, x + w - t, y + m + t),
        )
        bars.forEachIndexed { i, b ->
            p.color = if (MAP[n] shr i and 1 == 1) ON else OFF
            r.set(b[0], b[1], b[2], b[3])
            r.inset(d * .6f, d * .6f)
            g.drawRoundRect(r, t * .3f, t * .3f, p)
        }
    }

    private companion object {
        const val ON = 0xFF7CF5A4.toInt()
        const val OFF = 0xFF14261C.toInt()
        val MAP = intArrayOf(0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F)
    }
}
