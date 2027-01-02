package kr.onjigi.radio

import org.junit.Assert.*
import org.junit.Test

class HandsTest {
    @Test fun `나뉘어 와도 누름과 뗌을 알아듣는다`() {
        val w = PttWords()
        assertEquals(listOf(true), w.add("+PTT=P\r\n"))
        assertEquals(emptyList<Boolean>(), w.add("+PT"))
        assertEquals(listOf(false), w.add("T=R"))
        assertEquals(listOf(true, false), w.add("AT+PTT=P+PTT=R"))
        assertEquals(emptyList<Boolean>(), w.add("x".repeat(500)))
        assertEquals(listOf(true), w.add("+PTT=P"))
    }
    @Test fun `음악 리모컨의 소리 단추는 PTT가 아니다`() {
        assertTrue(Clicker.shutterLike("AB Shutter3", player = false, used = false))
        assertFalse(Clicker.shutterLike("AB Shutter3", player = true, used = true))
        assertFalse(Clicker.shutterLike("Media Button", player = false, used = false))
        assertTrue(Clicker.shutterLike("이름 모를 단추", player = false, used = true))
    }
}
