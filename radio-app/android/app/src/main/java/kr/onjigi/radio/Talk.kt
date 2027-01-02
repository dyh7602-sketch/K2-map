package kr.onjigi.radio

/**
 * PTT가 언제 켜지고 꺼지는지만 정한다. 시계와 소리 크기를 밖에서 넣어 주므로 시험할 수 있다.
 * - 화면: 누르고 있으면 뗄 때 끝난다. 톡 누르면 켜진 채로 있고, 다시 누르거나 조용하면 끝난다.
 * - 이어폰: 누르면 켜지고 다시 누르면 끝난다. 조용하면 저절로 끝난다.
 */
class Talk(private val start: () -> Unit, private val stop: () -> Unit) {
    enum class By { NONE, SCREEN, EAR }

    @Volatile var by = By.NONE
        private set
    val on get() = by != By.NONE
    private var held = false
    private var startedNow = false
    private var downAt = 0L
    private var loudAt = 0L
    private var spoke = false
    private var onAt = 0L
    private var noise = 0.003f

    fun press(t: Long) {
        downAt = t
        held = true
        startedNow = !on
        if (!on) begin(By.SCREEN, t)
    }

    fun release(t: Long) {
        if (!held) return
        held = false
        if (!on) return
        // 이미 켜져 있을 때 누른 것이면 끄기, 새로 켠 것이면 톡 누른 때만 켜 둔다
        if (!startedNow || t - downAt >= TAP) end() else loudAt = t
    }

    /** 이어폰 단추 */
    fun ear(t: Long) {
        if (on) end() else begin(By.EAR, t)
    }

    /** 0.05초마다 그 사이 가장 컸던 소리 크기 */
    fun level(rms: Float, t: Long) {
        if (!on) return
        if (rms > maxOf(0.008f, noise * 3)) {
            loudAt = t
            spoke = true
        } else {
            noise += (rms - noise) * 0.1f
        }
    }

    /** 가끔 불러 준다: 조용해졌거나 너무 길면 끈다 */
    fun tick(t: Long) {
        if (!on) return
        if (t - onAt > MAX) return end()
        if (held) return
        val rest = if (by == By.EAR) EAR_REST else if (spoke) REST else FIRST_REST
        if (t - loudAt > rest) end()
    }

    fun off() {
        held = false
        if (on) end()
    }

    private fun begin(who: By, t: Long) {
        by = who
        onAt = t
        loudAt = t
        spoke = false
        start()
    }

    private fun end() {
        by = By.NONE
        stop()
    }

    companion object {
        const val TAP = 350L
        const val REST = 2000L
        const val FIRST_REST = 4000L
        const val EAR_REST = 5000L
        const val MAX = 300_000L
    }
}
