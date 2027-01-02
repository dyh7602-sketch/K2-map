package kr.onjigi.radio

/**
 * 마이크가 정말 살아 있는지만 본다. 살아 있는 마이크는 조용한 방에서도 0이 아닌 값을 준다.
 * - 연 뒤로 소리가 한 번도 안 들어왔으면 다시 연다. 사람이 말하는 도중에는 끊지 않고, 뗀 뒤에 연다.
 * - 잘 되던 마이크는 말한 동안 내내 0일 때만 다시 연다. 말 사이를 0으로 지우는 휴대폰이 있다.
 * - 다른 앱이 마이크를 쥐었으면 다시 열어도 소용없다. 알리기만 한다.
 * - 세 번 다시 열어도 안 되면 1분에 한 번만 해 본다.
 */
class Ear {
    enum class Do { NOTHING, REOPEN, WARN }

    /** 화면에 "말이 안 나가요"를 띄운다 */
    var bad = false
        private set
    @Volatile private var sound = false
    @Volatile private var came = false // 소리 조각이 오기는 한다
    private var cameAt = 0L
    private var heard = false
    private var openAt = 0L
    private var onAt = 0L
    private var inTalk = false
    private var told = false
    private var dumb = false
    private var tries = 0

    /** 소리 조각이 왔다. loud는 0이 아닌 값이 있는지 (소리 쪽 줄에서 불린다) */
    fun chunk(loud: Boolean) { came = true; if (loud) sound = true }

    fun opened(t: Long) { openAt = t; heard = false; sound = false; came = false; cameAt = 0; dumb = false; inTalk = false }

    fun tick(t: Long, linked: Boolean, talking: Boolean, taken: Boolean): Do {
        val now = sound
        sound = false
        if (!linked) return Do.NOTHING
        if (came && cameAt == 0L) cameAt = t
        if (now) { heard = true; tries = 0; bad = false }
        if (talking && !inTalk) { inTalk = true; onAt = t; told = false; dumb = true }
        if (now) dumb = false
        if (talking) {
            if (dumb && !told && t - onAt > QUIET) { told = true; bad = true; return Do.WARN }
            return Do.NOTHING
        }
        val lost = inTalk && dumb && t - onAt > QUIET
        inTalk = false
        if (taken) return Do.NOTHING
        if (lost) heard = false
        // 느린 휴대폰은 마이크가 깨는 데 오래 걸린다. 조각이 오기 시작한 때부터 센다
        val silent = if (cameAt > 0) t - cameAt > FIRST else t - openAt > WAKE
        if (!heard && if (tries < 3) lost || silent else t - openAt > LATER) { tries++; openAt = t; cameAt = 0; came = false; return Do.REOPEN }
        return Do.NOTHING
    }

    companion object { const val QUIET = 800L; const val FIRST = 3000L; const val WAKE = 12_000L; const val LATER = 60_000L }
}
