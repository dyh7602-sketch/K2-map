package kr.onjigi.radio

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.os.Handler
import android.os.HandlerThread
import android.os.Process
import android.util.Base64
import java.io.File
import java.io.FileOutputStream
import java.nio.ByteBuffer

/**
 * 다시 듣기: 들은 무전과 내가 한 무전을 이 휴대폰 안에만 24시간 담는다. 밖으로 보내지 않는다.
 * 소리를 줄이고 적는 일은 따로 도는 느긋한 줄에서 해서, 무전이 늦어지지 않게 한다.
 */
class Tape(private val c: Context) {
    data class Item(val at: Long, val secs: Int, val name: String, val file: File)

    private val thread = HandlerThread("tape", Process.THREAD_PRIORITY_BACKGROUND).apply { start() }
    private val line = Handler(thread.looper)
    @Volatile private var open = 0 // 지금 담는 말의 번호. 0이면 안 담는다
    private var last = 0
    private val behind = java.util.concurrent.atomic.AtomicInteger()
    private var cut: Cut? = null

    init { safe { clean(c) } }
    /** 다시 듣기가 잘못되어도 무전은 꺼지면 안 된다 */
    private fun safe(f: () -> Unit) { line.post { runCatching(f).onFailure { android.util.Log.w("onjigi", "tape", it) } } }

    /** 담기 시작한 때를 돌려준다. 다시 듣기에서 그 말을 찾는 이름이 된다 */
    fun start(name: String): Long {
        stop()
        val n = ++last
        val at = System.currentTimeMillis()
        safe { cut?.close(); cut = Cut(dir(c), at, name) }
        open = n
        return at
    }

    fun stop() {
        if (open == 0) return
        open = 0
        safe { cut?.close(); cut = null; clean(c) }
    }

    /** 소리 조각. 소리 길이 기다리지 않게 베껴 두고 바로 돌아간다 */
    fun sound(data: ByteBuffer, rate: Int, channels: Int) {
        // 휴대폰이 느려서 30초 넘게 밀리면 그 조각은 버린다. 다시 듣기보다 무전이 먼저다
        if (open == 0 || behind.get() > 3000) return
        behind.incrementAndGet()
        val b = ByteArray(data.remaining()).also { data.duplicate().get(it) }
        line.post { behind.decrementAndGet(); runCatching { cut?.add(b, rate, channels) }.onFailure { android.util.Log.w("onjigi", "tape", it); cut?.drop(); cut = null } }
    }

    fun close() { stop(); thread.quitSafely() }

    /** 한 번의 말 = 파일 하나. 중간에 꺼져도 거기까지는 들을 수 있는 모양(ADTS)으로 적는다 */
    private class Cut(private val dir: File, private val at: Long, private val name: String) {
        private val tmp = File(dir, "$at.tmp")
        private var out: FileOutputStream? = null
        private var codec: MediaCodec? = null
        private var rate = 0
        private var ch = 1
        private var frames = 0L
        private val info = MediaCodec.BufferInfo()

        fun add(b: ByteArray, r: Int, n: Int) {
            if (codec == null) {
                rate = r; ch = n
                codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC).apply {
                    configure(MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, r, n).apply {
                        setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
                        setInteger(MediaFormat.KEY_BIT_RATE, 32_000)
                    }, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
                    start()
                }
                out = FileOutputStream(tmp)
            }
            if (r != rate || n != ch) return
            var from = 0
            while (from < b.size) {
                val i = codec!!.dequeueInputBuffer(200_000)
                if (i < 0) { drain(); continue }
                val x = codec!!.getInputBuffer(i)!!
                val len = minOf(x.capacity(), b.size - from)
                x.clear(); x.put(b, from, len)
                codec!!.queueInputBuffer(i, 0, len, frames * 1_000_000 / rate, 0)
                from += len; frames += len / 2 / ch
            }
            drain()
        }

        private fun drain(end: Boolean = false): Boolean {
            while (true) {
                val i = codec!!.dequeueOutputBuffer(info, if (end) 200_000 else 0)
                if (i == MediaCodec.INFO_TRY_AGAIN_LATER) return false
                if (i < 0) continue
                if (info.size > 0 && info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) {
                    val b = ByteArray(info.size)
                    codec!!.getOutputBuffer(i)!!.apply { position(info.offset); get(b) }
                    out!!.write(adts(rate, ch, b.size)); out!!.write(b)
                }
                codec!!.releaseOutputBuffer(i, false)
                if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return true
            }
        }

        fun close() {
            if (codec == null) return
            runCatching {
                val i = codec!!.dequeueInputBuffer(500_000)
                if (i >= 0) { codec!!.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); for (k in 0 until 10) if (drain(true)) break }
            }
            free()
            val secs = (frames / maxOf(rate, 1)).toInt()
            // 눌렀다 바로 뗀 것은 남기지 않는다
            if (frames < rate * 3L / 10) tmp.delete() else tmp.renameTo(File(dir, title(at, maxOf(1, secs), name)))
        }

        fun drop() { free(); tmp.delete() }
        private fun free() { runCatching { codec?.stop() }; runCatching { codec?.release() }; runCatching { out?.close() }; codec = null }
    }

    companion object {
        const val KEEP = 24 * 3600_000L
        fun dir(c: Context) = File(c.noBackupFilesDir, "tape").apply { mkdirs() }
        fun title(at: Long, secs: Int, name: String) = "$at-$secs-${Base64.encodeToString(name.toByteArray(), Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)}.aac"
        private fun age(f: File) = f.name.takeWhile { it.isDigit() }.toLongOrNull() ?: 0L

        fun list(c: Context): List<Item> = (dir(c).listFiles() ?: emptyArray()).filter { it.name.endsWith(".aac") && System.currentTimeMillis() - age(it) < KEEP }.mapNotNull { f ->
            runCatching { val p = f.name.removeSuffix(".aac").split("-", limit = 3); Item(p[0].toLong(), p[1].toInt(), String(Base64.decode(p[2], Base64.URL_SAFE)), f) }.getOrNull()
        }.sortedByDescending { it.at }

        /** 24시간이 지난 것을 지운다. 앱을 꺼 두어도 지워지게 다음 시각을 예약한다 */
        fun clean(c: Context) {
            val now = System.currentTimeMillis()
            val left = (dir(c).listFiles() ?: emptyArray()).filter { f -> if (now - age(f) >= KEEP || age(f) > now + KEEP) { f.delete(); false } else true }
            val js = c.getSystemService(JobScheduler::class.java)
            val next = left.minOfOrNull { age(it) }?.let { it + KEEP - now } ?: return js.cancel(7)
            js.schedule(JobInfo.Builder(7, ComponentName(c, TapeSweep::class.java)).setMinimumLatency(next + 1000).setOverrideDeadline(next + 600_000).build())
        }

        private val RATES = listOf(96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000)
        /** 소리 조각 앞에 붙는 7칸짜리 이름표 */
        fun adts(rate: Int, ch: Int, size: Int): ByteArray {
            val n = size + 7
            return byteArrayOf(-1, 0xF1.toByte(), ((1 shl 6) or (RATES.indexOf(rate) shl 2) or (ch shr 2)).toByte(), (((ch and 3) shl 6) or (n shr 11)).toByte(), ((n shr 3) and 0xFF).toByte(), (((n and 7) shl 5) or 0x1F).toByte(), 0xFC.toByte())
        }
    }
}

class TapeSweep : JobService() {
    override fun onStartJob(p: JobParameters): Boolean { Thread { runCatching { Tape.clean(applicationContext) }; jobFinished(p, false) }.start(); return true }
    override fun onStopJob(p: JobParameters) = true
}
