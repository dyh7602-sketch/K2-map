package kr.onjigi.radio

import org.junit.Assert.*
import org.junit.Test

class TapeTest {
    @Test fun 조각_이름표의_길이와_빠르기가_맞다() {
        val b = Tape.adts(48000, 1, 300).map { it.toInt() and 0xFF }
        assertEquals(0xFF, b[0]); assertEquals(0xF1, b[1])
        assertEquals(1, b[2] shr 6); assertEquals(3, (b[2] shr 2) and 15)
        assertEquals(1, ((b[2] and 1) shl 2) or (b[3] shr 6))
        assertEquals(307, ((b[3] and 3) shl 11) or (b[4] shl 3) or (b[5] shr 5))
    }
}
