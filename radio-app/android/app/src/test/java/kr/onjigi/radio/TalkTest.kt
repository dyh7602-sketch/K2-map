package kr.onjigi.radio

import org.junit.Assert.*
import org.junit.Test

class TalkTest {
    private val did = mutableListOf<String>()
    private val talk = Talk({ did += "켬" }, { did += "끔" })

    @Test fun `누르는 순간 켜지고 떼면 끝난다`() {
        talk.press(0); assertEquals(listOf("켬"), did)
        talk.release(1500); assertEquals(listOf("켬", "끔"), did)
    }
    @Test fun `톡 누르면 켜진 채로 있고 다시 누르면 꺼진다`() {
        talk.press(0); talk.release(100); assertTrue(talk.on)
        talk.press(900); assertTrue(talk.on); talk.release(950); assertFalse(talk.on)
    }
    @Test fun `끝나자마자 다시 눌러도 바로 켜진다`() {
        talk.press(0); talk.release(1000); talk.press(1001)
        assertEquals(listOf("켬", "끔", "켬"), did)
    }
    @Test fun `말을 멈추면 2초 뒤 꺼지고 누르고 있으면 안 꺼진다`() {
        talk.press(0); talk.release(100); talk.level(.1f, 1000); talk.tick(2900); assertTrue(talk.on); talk.tick(3100); assertFalse(talk.on)
        talk.press(5000); talk.level(.1f, 5100); talk.tick(20000); assertTrue(talk.on)
    }
    @Test fun `이어폰은 다시 누르면 꺼지고 5초 조용하면 꺼진다`() {
        talk.ear(0); assertTrue(talk.on); talk.ear(500); assertFalse(talk.on)
        talk.ear(600); talk.tick(5500); assertTrue(talk.on); talk.tick(5700); assertFalse(talk.on)
    }
    @Test fun `꺼진 뒤 늦게 온 떼기는 아무 일도 안 한다`() {
        talk.press(0); talk.off(); talk.release(3000); assertEquals(listOf("켬", "끔"), did)
    }
    @Test fun `시끄러운 곳의 웅성거림은 말로 세지 않는다`() {
        talk.press(0); talk.release(100); var t = 100L
        repeat(150) { t += 10; talk.level(.006f, t) }
        repeat(600) { t += 10; talk.level(.012f, t); talk.tick(t) }
        assertFalse(talk.on)
    }
    @Test fun `주소를 다듬는다`() { assertEquals("192.168.0.5", Relay.clean(" http://192.168.0.5:7883/ ")) }
}
