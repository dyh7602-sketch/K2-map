package kr.onjigi.radio

import android.app.*
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.net.ConnectivityManager
import android.net.Network
import android.net.wifi.WifiManager
import android.os.*
import android.view.KeyEvent
import androidx.core.app.ServiceCompat
import io.livekit.android.AudioOptions
import io.livekit.android.AudioType
import io.livekit.android.LiveKit
import io.livekit.android.LiveKitOverrides
import io.livekit.android.RoomOptions
import io.livekit.android.audio.NoAudioHandler
import io.livekit.android.events.RoomEvent
import io.livekit.android.events.collect
import io.livekit.android.room.Room
import io.livekit.android.room.participant.AudioTrackPublishDefaults
import io.livekit.android.room.participant.AudioTrackPublishOptions
import io.livekit.android.room.participant.Participant
import io.livekit.android.room.participant.RemoteParticipant
import io.livekit.android.room.track.LocalAudioTrack
import io.livekit.android.room.track.LocalAudioTrackOptions
import io.livekit.android.room.track.LocalTrackPublication
import io.livekit.android.room.track.Track
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import livekit.org.webrtc.AudioTrackSink
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.sqrt

/** 근무하는 동안 켜져 있는 무전기. 화면을 잠가도 살아 있다 */
class RadioService : Service() {
    data class State(
        val running: Boolean = false,
        val linked: Boolean = false,
        val note: String = "",
        val error: String? = null,
        val talking: Boolean = false,
        val speaker: String? = null,
        val people: List<String> = emptyList(),
        val channel: Int = 0,
    )

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val store by lazy { Store(this) }
    private val am by lazy { getSystemService(AudioManager::class.java) }
    private var room: Room? = null
    private var mic: LocalTrackPublication? = null
    private var life: Job? = null
    private var tone: Tone? = null
    private var session: MediaSession? = null
    private var wake: PowerManager.WakeLock? = null
    private var wifi: WifiManager.WifiLock? = null
    private var retry = CompletableDeferred<Unit>()
    private var keyAt = 0L
    private val talk = Talk(::voiceOn, ::voiceOff)
    private val focus by lazy {
        AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            .setOnAudioFocusChangeListener { }.build()
    }

    /** 이어폰을 뽑으면 켜져 있던 무전을 끈다. 안 누른 말이 나가지 않게 */
    private val unplug = object : BroadcastReceiver() {
        override fun onReceive(c: Context?, i: Intent?) { if (talk.by == Talk.By.EAR) talk.off() }
    }
    /** 와이파이와 LTE가 바뀌면 기다리지 않고 바로 다시 잇는다 */
    private val net = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) { scope.launch { retry.complete(Unit) } }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == STOP || (life == null && intent?.action != START)) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (life != null) return START_NOT_STICKY
        current = this
        ServiceCompat.startForeground(this, 1, notice("연결하는 중이에요"), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        state.value = State(running = true, note = "연결하는 중이에요", channel = store.channel)
        tone = Tone()
        wake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "onjigi:radio").apply { acquire(18 * 3600_000L) }
        @Suppress("DEPRECATION")
        wifi = (applicationContext.getSystemService(WIFI_SERVICE) as WifiManager)
            .createWifiLock(if (Build.VERSION.SDK_INT >= 29) WifiManager.WIFI_MODE_FULL_LOW_LATENCY else WifiManager.WIFI_MODE_FULL_HIGH_PERF, "onjigi:radio").apply { acquire() }
        androidx.core.content.ContextCompat.registerReceiver(this, unplug, IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY), androidx.core.content.ContextCompat.RECEIVER_EXPORTED)
        getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(net)
        earKeys()
        life = scope.launch { stayLinked() }
        scope.launch { while (isActive) { talk.tick(SystemClock.elapsedRealtime()); delay(50) } }
        return START_NOT_STICKY
    }

    /** 끊기면 저절로 다시 잇는다. 근무를 끝낼 때까지 포기하지 않는다 */
    private suspend fun stayLinked() {
        var wait = 500L
        while (currentCoroutineContext().isActive) {
            retry = CompletableDeferred()
            try {
                linkOnce { wait = 500L }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Relay.Refused) {
                state.value = state.value.copy(running = false, error = e.message)
                stopSelf()
                return
            } catch (e: Exception) {
                android.util.Log.w("onjigi", "link", e)
            }
            if (state.value.linked) tone?.lost()
            talk.off()
            put { copy(linked = false, speaker = null, people = emptyList(), note = "다시 연결하는 중이에요") }
            withTimeoutOrNull(wait) { retry.await() }
            wait = (wait * 2).coerceAtMost(4000)
        }
    }

    private suspend fun linkOnce(good: () -> Unit) = coroutineScope {
        val pass = withContext(Dispatchers.IO) { Relay.join(store.host, store.name, store.code, store.device, store.channel) }
        val r = LiveKit.create(
            applicationContext,
            RoomOptions(audioTrackCaptureDefaults = CLEAN, audioTrackPublishDefaults = AudioTrackPublishDefaults(audioBitrate = 32_000, dtx = true, red = true)),
            // 통화가 아니라 음악 길로 낸다: 소리가 크고, 이어폰 단추가 앱으로 온다
            LiveKitOverrides(audioOptions = AudioOptions(audioOutputType = AudioType.MediaAudioType(), audioHandler = NoAudioHandler(), disableCommunicationModeWorkaround = true)),
        )
        room = r
        val gone = CompletableDeferred<Unit>()
        var track: LocalAudioTrack? = null
        val events = launch { r.events.collect { onEvent(it, r, gone) } }
        try {
            withTimeout(12_000) { r.connect(pass.url, pass.token) }
            // 마이크를 미리 이어 두되, 누르기 전 소리는 한 조각도 내보내지 않는다: 끈 채로 올린다
            val t = r.localParticipant.createAudioTrack("ptt", CLEAN)
            track = t
            t.enabled = false
            t.addSink(loud)
            check(r.localParticipant.publishAudioTrack(t, AudioTrackPublishOptions(null, AudioTrackPublishDefaults(audioBitrate = 32_000, dtx = true, red = true)))) { "마이크를 잇지 못했어요" }
            mic = (r.localParticipant.getTrackPublication(Track.Source.MICROPHONE) ?: r.localParticipant.audioTrackPublications.firstOrNull()?.first) as? LocalTrackPublication
            checkNotNull(mic).muted = true
            good()
            put { copy(linked = true, error = null, note = "연결됐어요", people = names(r)) }
            // 이미 말하고 있는 사람이 있으면 바로 보인다
            r.remoteParticipants.values.firstOrNull { it.speaks() }?.let { hear(it, true) }
            gone.await()
        } finally {
            mic = null
            room = null
            events.cancel()
            track?.removeSink(loud)
            r.disconnect()
            r.release()
        }
    }

    private fun onEvent(e: RoomEvent, r: Room, gone: CompletableDeferred<Unit>) {
        when (e) {
            is RoomEvent.Disconnected -> gone.complete(Unit)
            is RoomEvent.Reconnecting -> { talk.off(); put { copy(linked = false, note = "다시 연결하는 중이에요") } }
            is RoomEvent.Reconnected -> put { copy(linked = true, note = "연결됐어요", people = names(r)) }
            is RoomEvent.ParticipantConnected -> put { copy(people = names(r)) }
            is RoomEvent.ParticipantDisconnected -> { hear(e.participant, false); put { copy(people = names(r)) } }
            is RoomEvent.TrackUnmuted -> (e.participant as? RemoteParticipant)?.let { hear(it, true) }
            is RoomEvent.TrackMuted -> (e.participant as? RemoteParticipant)?.let { hear(it, false) }
            else -> {}
        }
    }

    private val speaking = LinkedHashMap<String, String>()

    /** 누가 말하기 시작했거나 끝냈다 */
    private fun hear(p: Participant, on: Boolean) {
        val id = p.identity?.value ?: return
        val was = speaking.isNotEmpty()
        if (on) {
            if (speaking.put(id, p.label()) == null && !talk.on) tone?.start()
            // 유튜브나 음악은 무전이 끝날 때까지 멈춘다
            if (!was) am.requestAudioFocus(focus)
        } else if (speaking.remove(id) != null) {
            if (!talk.on) tone?.end()
            if (speaking.isEmpty() && !talk.on) am.abandonAudioFocusRequest(focus)
        }
        put { copy(speaker = speaking.values.joinToString(", ").ifEmpty { null }) }
    }

    private fun voiceOn() {
        val m = mic
        if (m == null || !state.value.linked) {
            tone?.lost()
            put { copy(note = "아직 연결이 안 돼서 말이 안 나가요") }
            scope.launch { talk.off() }
            return
        }
        m.muted = false
        tone?.start()
        buzz()
        am.requestAudioFocus(focus)
        put { copy(talking = true) }
    }

    private fun voiceOff() {
        if (!state.value.talking) return
        put { copy(talking = false) }
        tone?.end()
        if (speaking.isEmpty()) am.abandonAudioFocusRequest(focus)
        // 끝말이 잘리지 않게 아주 조금 뒤에 닫는다. 그 사이 다시 누르면 그대로 이어진다
        scope.launch { delay(180); if (!talk.on) mic?.muted = true }
    }

    private val loud = AudioTrackSink { data: ByteBuffer, bits: Int, _: Int, _: Int, _: Int, _: Long ->
        if (bits == 16) {
            val s = data.duplicate().order(ByteOrder.nativeOrder()).asShortBuffer()
            var sum = 0.0
            val n = s.remaining()
            for (i in 0 until n) { val v = s.get(i) / 32768.0; sum += v * v }
            if (n > 0) { val rms = sqrt(sum / n).toFloat(); main.post { talk.level(rms, SystemClock.elapsedRealtime()) } }
        }
    }
    private val main = Handler(Looper.getMainLooper())

    private fun earKeys() {
        session = MediaSession(this, "onjigi").apply {
            setCallback(object : MediaSession.Callback() {
                override fun onMediaButtonEvent(i: Intent): Boolean {
                    @Suppress("DEPRECATION")
                    val k = i.getParcelableExtra<KeyEvent>(Intent.EXTRA_KEY_EVENT) ?: return false
                    if (k.keyCode !in KEYS) return false
                    if (k.action == KeyEvent.ACTION_DOWN && k.repeatCount == 0) {
                        val t = SystemClock.elapsedRealtime()
                        // 한 번 눌렀는데 신호를 두 번 보내는 휴대폰
                        if (t - keyAt > 250) { keyAt = t; talk.ear(t) }
                    }
                    return true
                }
            })
            setPlaybackState(PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE).setState(PlaybackState.STATE_PLAYING, 0, 1f).build())
            isActive = true
        }
    }

    private fun names(r: Room) = r.remoteParticipants.values.map { it.label() }.sorted()
    private fun Participant.label() = name?.takeIf { it.isNotBlank() } ?: "이름 없음"
    private fun RemoteParticipant.speaks() = audioTrackPublications.any { !it.first.muted }

    private fun put(f: State.() -> State) {
        val old = state.value
        val now = old.f()
        state.value = now
        if (old.talking != now.talking || old.speaker != now.speaker || old.linked != now.linked || old.note != now.note)
            getSystemService(NotificationManager::class.java).notify(1, notice(when {
                now.talking -> "말하는 중이에요"
                now.speaker != null -> "${now.speaker}님이 말하고 있어요"
                now.linked -> "무전이 켜져 있어요"
                else -> now.note
            }))
    }

    private fun notice(text: String): Notification {
        getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel("radio", "무전", NotificationManager.IMPORTANCE_LOW))
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val end = PendingIntent.getService(this, 1, Intent(this, RadioService::class.java).setAction(STOP), PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this, "radio").setSmallIcon(R.drawable.ic_note).setContentTitle("ON-지기 무전").setContentText(text)
            .setContentIntent(open).setOngoing(true).setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(Notification.Action.Builder(null, "근무 끝", end).build()).build()
    }

    private fun buzz() {
        @Suppress("DEPRECATION")
        runCatching { (getSystemService(VIBRATOR_SERVICE) as Vibrator).vibrate(VibrationEffect.createOneShot(35, VibrationEffect.DEFAULT_AMPLITUDE)) }
    }

    override fun onDestroy() {
        talk.off()
        mic?.muted = true
        if (life != null) {
            runCatching { unregisterReceiver(unplug) }
            runCatching { getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(net) }
        }
        val r = room
        scope.cancel()
        r?.disconnect()
        session?.release()
        tone?.close()
        am.abandonAudioFocusRequest(focus)
        runCatching { wake?.release() }
        runCatching { wifi?.release() }
        current = null
        state.value = State(error = state.value.error)
        super.onDestroy()
    }

    companion object {
        const val START = "start"
        const val STOP = "stop"
        val state = MutableStateFlow(State())
        private var current: RadioService? = null
        private val CLEAN = LocalAudioTrackOptions(noiseSuppression = true, echoCancellation = true, autoGainControl = true, highPassFilter = true, typingNoiseDetection = true)
        private val KEYS = setOf(KeyEvent.KEYCODE_HEADSETHOOK, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, KeyEvent.KEYCODE_MEDIA_PLAY, KeyEvent.KEYCODE_MEDIA_PAUSE)

        fun press() { current?.talk?.press(SystemClock.elapsedRealtime()) }
        fun release() { current?.talk?.release(SystemClock.elapsedRealtime()) }
    }
}
