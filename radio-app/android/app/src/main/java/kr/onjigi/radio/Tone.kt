package kr.onjigi.radio

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import kotlin.math.PI
import kotlin.math.min
import kotlin.math.sin

/** 신호음: 미리 만들어 두고 누르는 순간 바로 튼다. 온지기와 같은 소리 */
class Tone(private val usage: Int = AudioAttributes.USAGE_MEDIA) {
    private fun make(notes: List<Pair<Int, Double>>, gain: Double): AudioTrack {
        val pcm = ArrayList<Short>()
        for ((hz, secs) in notes) {
            val n = (RATE * secs).toInt()
            for (i in 0 until n) {
                val edge = min(1.0, min(i / (RATE * .004), (n - i) / (RATE * .006)))
                pcm += if (hz == 0) 0 else (sin(2 * PI * hz * i / RATE) * 32767 * gain * edge).toInt().toShort()
            }
        }
        val a = pcm.toShortArray()
        return AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            .setAudioFormat(AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(RATE).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
            .setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(a.size * 2).build()
            .apply { write(a, 0, a.size) }
    }

    private val chirp = make(listOf(1100 to .026, 1450 to .026, 1900 to .03, 0 to .02, 1100 to .026, 1450 to .026, 1900 to .03), .35)
    private val end = make(listOf(1500 to .05, 0 to .03, 1500 to .08), .3)
    private val lost = make(listOf(420 to .2, 0 to .08, 420 to .2), .4)

    private val busy = make(listOf(620 to .13, 0 to .09, 620 to .13), .4)

    private fun play(t: AudioTrack) = runCatching {
        if (t.playState == AudioTrack.PLAYSTATE_PLAYING) t.stop()
        t.reloadStaticData()
        t.play()
    }

    fun start() { play(chirp) }
    fun end() { play(end) }
    fun busy() { play(busy) }
    fun lost() { play(lost) }
    fun close() { listOf(chirp, end, lost, busy).forEach { it.release() } }

    private companion object { const val RATE = 48000 }
}
