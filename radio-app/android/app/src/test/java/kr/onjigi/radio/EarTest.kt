package kr.onjigi.radio

import org.junit.Assert.*
import org.junit.Test

class EarTest {
    private val e = Ear().apply { opened(0) }
    private fun run(from: Long, to: Long, talk: Boolean = false, sound: Boolean = false, taken: Boolean = false, linked: Boolean = true, on: Boolean = true) =
        (from until to step 50).mapNotNull { t -> if (on) e.chunk(sound); e.tick(t, linked, talk, taken).takeIf { it != Ear.Do.NOTHING }?.let { t to it } }

    @Test fun 처음부터_안_들어오면_누르기_전에_다시_연다() = assertEquals(listOf(Ear.Do.REOPEN), run(0, 3200).map { it.second })
    @Test fun 마이크가_늦게_깨면_기다린다() { assertTrue(run(0, 11_000, on = false).isEmpty()); assertEquals(Ear.Do.REOPEN, run(11_000, 12_200, on = false).single().second) }
    @Test fun 살아_있으면_건드리지_않는다() { run(0, 500, sound = true); assertTrue(run(500, 600_000).isEmpty()) }
    @Test fun 말하는_도중에는_끊지_않고_뗀_뒤에_연다() {
        assertEquals(listOf(Ear.Do.WARN), run(0, 5000, talk = true).map { it.second }); assertTrue(e.bad)
        assertEquals(Ear.Do.REOPEN, run(5000, 5100).first().second)
        e.opened(6000); run(6000, 6100, sound = true); assertFalse(e.bad)
    }
    @Test fun 말_사이의_빈_소리는_괜찮다() { run(0, 300, talk = true, sound = true); assertTrue(run(300, 9000, talk = true).isEmpty()); assertTrue(run(9000, 20000).isEmpty()) }
    @Test fun 잘_되다가_한_번의_말이_통째로_비면_다시_연다() {
        run(0, 500, sound = true); assertEquals(listOf(Ear.Do.WARN), run(500, 3000, talk = true).map { it.second }); assertEquals(Ear.Do.REOPEN, run(3000, 3100).first().second) }
    @Test fun 짧게_톡_누른_것은_고장이_아니다() { run(0, 500, sound = true); assertTrue(run(500, 1000, talk = true).isEmpty()); assertTrue(run(1000, 9000).isEmpty()) }
    @Test fun 다른_앱이_쥐면_알리기만_한다() { run(0, 500, sound = true); assertEquals(listOf(Ear.Do.WARN), run(500, 3000, talk = true, taken = true).map { it.second }); assertTrue(run(3000, 60_000, taken = true).isEmpty()) }
    @Test fun 세_번_뒤에는_천천히_해_본다() {
        var t = 0L; var n = 0
        while (t < 120_000) { e.chunk(false); if (e.tick(t, true, false, false) == Ear.Do.REOPEN) { n++; e.opened(t) }; t += 50 }
        assertTrue("$n", n in 4..5)
    }
    @Test fun 안_이어졌을_때는_아무것도_안_한다() = assertTrue(run(0, 60_000, linked = false).isEmpty())
}
