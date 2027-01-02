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
import io.livekit.android.ConnectOptions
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
import io.livekit.android.room.track.LocalAudioTrack
import io.livekit.android.room.track.LocalAudioTrackOptions
import io.livekit.android.room.track.LocalTrackPublication
import io.livekit.android.room.track.RemoteAudioTrack
import io.livekit.android.room.track.RemoteTrackPublication
import io.livekit.android.room.track.Track
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import livekit.org.webrtc.AudioTrackSink
import org.json.JSONObject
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
        val channel: Int = 1,
        val boss: Boolean = false,
        val owner: Boolean = false,
        val refused: Int = 0,
        val log: List<Line> = emptyList(),
    )
    data class Line(val at: Long, val name: String, val missed: Boolean)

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
    private var ending: Job? = null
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
        scope.launch { while (isActive) {
            val t = SystemClock.elapsedRealtime()
            // 차례가 끝났다는 알림을 놓쳤을 때
            if (floor.isNotEmpty() && floor != me && t - floorAt > 7000) onFloor("", "", false)
            val p = peak
            peak = 0f
            if (p > 0f) talk.level(p, t)
            talk.tick(t)
            delay(50)
        } }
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
            val move = moving
            moving = false
            if (state.value.linked && !move) tone?.lost()
            talk.off()
            floor = ""
            am.abandonAudioFocusRequest(focus)
            put { copy(linked = false, speaker = null, people = emptyList(), note = if (move) "채널을 바꾸는 중이에요" else "다시 연결하는 중이에요") }
            if (move) { wait = 500L; continue }
            withTimeoutOrNull(wait) { retry.await() }
            wait = (wait * 2).coerceAtMost(4000)
        }
    }

    private suspend fun linkOnce(good: () -> Unit) = coroutineScope {
        val channel = store.channel
        val pass = withContext(Dispatchers.IO) { Relay.join(store.host, store.name, store.code, store.device, channel) }
        val r = LiveKit.create(
            applicationContext,
            RoomOptions(audioTrackCaptureDefaults = CLEAN, audioTrackPublishDefaults = AudioTrackPublishDefaults(audioBitrate = 32_000, dtx = true, red = true)),
            // 통화가 아니라 음악 길로 낸다: 소리가 크고, 이어폰 단추가 앱으로 온다
            LiveKitOverrides(audioOptions = AudioOptions(audioOutputType = AudioType.MediaAudioType(), audioHandler = NoAudioHandler(), disableCommunicationModeWorkaround = true)),
        )
        room = r
        val gone = CompletableDeferred<Unit>()
        goneNow = gone
        var track: LocalAudioTrack? = null
        val events = launch { r.events.collect { onEvent(it, r, gone) } }
        try {
            me = pass.me
            hub = pass.hub
            slots.clear()
            floor = ""
            put { copy(boss = pass.boss, owner = pass.owner) }
            // 모두의 소리 길을 잇지 않고, 중계가 나눠 주는 말하는 자리만 듣는다
            withTimeout(12_000) { r.connect(pass.url, pass.token, ConnectOptions(autoSubscribe = false)) }
            listen(r)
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
            // 잇는 사이에 채널을 또 돌렸으면 바로 옮긴다
            if (store.channel != channel) { moving = true; gone.complete(Unit) }
            gone.await()
        } finally {
            mic = null
            room = null
            goneNow = null
            events.cancel()
            track?.removeSink(loud)
            // 마이크 정리는 오래 걸릴 수 있다. 화면이 굳지 않게 뒤에서, 끝까지 한다
            withContext(NonCancellable + Dispatchers.IO) { runCatching { r.disconnect() }; runCatching { r.release() } }
        }
    }

    private fun onEvent(e: RoomEvent, r: Room, gone: CompletableDeferred<Unit>) {
        when (e) {
            is RoomEvent.Disconnected -> gone.complete(Unit)
            is RoomEvent.Reconnecting -> { talk.off(); put { copy(linked = false, note = "다시 연결하는 중이에요") } }
            is RoomEvent.TrackPublished, is RoomEvent.Connected -> listen(r)
            is RoomEvent.TrackSubscribed -> (e.track as? RemoteAudioTrack)?.let { t -> e.publication.name.removePrefix("slot-").toIntOrNull()?.let { slots[it] = t; quiet() } }
            is RoomEvent.DataReceived -> if (e.participant?.identity?.value == hub) runCatching {
                val d = JSONObject(String(e.data))
                when (e.topic) {
                    "floor" -> onFloor(d.getString("who"), d.getString("name"), d.getBoolean("boss"))
                    "busy" -> if (talk.on) cut()
                    "missed" -> note(d.getString("name"), true)
                }
            }
            is RoomEvent.Reconnected -> put { copy(linked = true, note = "연결됐어요", people = names(r)) }
            is RoomEvent.ParticipantConnected -> put { copy(people = names(r)) }
            is RoomEvent.ParticipantDisconnected -> put { copy(people = names(r)) }
            else -> {}
        }
    }

    private var me = ""
    private var hub = ""
    private val slots = HashMap<Int, RemoteAudioTrack>()
    /** 내 끝말이 중계를 돌아오는 동안 */
    private var tail = false

    private fun listen(r: Room) {
        r.remoteParticipants.values.firstOrNull { it.identity?.value == hub }?.audioTrackPublications?.forEach { (p, _) ->
            (p as? RemoteTrackPublication)?.let { if (!it.subscribed) it.setSubscribed(true) }
        }
    }

    /** 말하는 동안에는 모두 끄고, 내 끝말이 돌아올 동안 내가 쓰던 자리만 끈다. 남의 대답은 바로 들린다 */
    private fun quiet() {
        val mine = if (state.value.boss) 1 else 0
        slots.forEach { (n, t) -> t.setVolume(if (talk.on || (tail && n == mine && (floor.isEmpty() || floor == me))) 0.0 else 1.0) }
    }

    /** 지금 말할 차례인 사람. 중계가 정해서 알려 준다 */
    private var floor = ""
    private var floorBoss = false
    private var floorAt = 0L

    private fun onFloor(who: String, name: String, bossTalk: Boolean) {
        val old = floor
        floor = who
        floorBoss = bossTalk
        floorAt = SystemClock.elapsedRealtime()
        if (who == me) granted = true
        // 총괄이 끼어들었거나, 아주 조금 먼저 누른 사람이 있다
        if (who.isNotEmpty() && who != me && talk.on && (bossTalk || !state.value.boss)) cut()
        // 말하는 중인데 차례가 풀렸다(잠깐 끊겼을 때): 다시 잡는다
        if (who.isEmpty() && talk.on && granted) { granted = false; send("on") }
        if (old == who) return
        quiet()
        val other = who.isNotEmpty() && who != me
        val before = old.isNotEmpty() && old != me
        if (!talk.on) {
            if (other) { tone?.start(); am.requestAudioFocus(focus) } // 유튜브나 음악은 무전이 끝날 때까지 멈춘다
            else if (before) { tone?.end(); am.abandonAudioFocusRequest(focus) }
        }
        put { copy(speaker = if (other) name else null) }
        if (who.isNotEmpty()) note(if (who == me) "나" else name, false)
    }

    /** 총괄이 보는 차례표: 말한 사람과 눌렀지만 못 말한 사람 */
    private fun note(name: String, missed: Boolean) {
        if (state.value.boss) put { copy(log = (listOf(Line(System.currentTimeMillis(), name, missed)) + log).take(200)) }
    }

    /** 말할 차례가 아니다: 뚜뚜 */
    private fun cut() {
        cutting = true
        talk.off()
        cutting = false
        // 바로 닫아야 다음에 누를 때 중계가 새로 누른 것으로 안다
        ending?.cancel()
        mic?.muted = true
        tail = false
        quiet()
        refuse()
    }
    private var cutting = false
    private var granted = false
    private var asking: Job? = null

    private fun send(topic: String) {
        val p = room?.localParticipant ?: return
        scope.launch { p.publishData(byteArrayOf(1), topic = topic, identities = listOf(Participant.Identity(hub))) }
    }

    private fun refuse() {
        tone?.busy()
        buzz(longArrayOf(0, 60, 70, 60))
        put { copy(refused = refused + 1) }
    }

    /** 채널을 바꾼다. 빨리 여러 번 눌러도 멈춘 뒤 한 번만 옮긴다 */
    private fun tune(n: Int) {
        val c = n.coerceIn(1, Store.CHANNELS)
        if (c == store.channel) return
        talk.off()
        store.channel = c
        put { copy(channel = c) }
        tuning?.cancel()
        tuning = scope.launch { delay(500); moving = true; goneNow?.complete(Unit); retry.complete(Unit) }
    }
    private var tuning: Job? = null
    private var moving = false
    private var goneNow: CompletableDeferred<Unit>? = null

    private fun voiceOn() {
        val m = mic
        if (m == null || !state.value.linked) {
            tone?.lost()
            put { copy(note = "아직 연결이 안 돼서 말이 안 나가요") }
            scope.launch { talk.off() }
            return
        }
        if (floor.isNotEmpty() && floor != me && (floorBoss || !state.value.boss)) {
            refuse()
            // 못 말한 것을 총괄이 알 수 있게 한다
            send("try")
            scope.launch { talk.off() }
            return
        }
        quiet()
        m.muted = false
        granted = false
        send("on")
        asking?.cancel()
        // 중계의 답이 없으면 다시 알린다
        asking = scope.launch { repeat(8) { delay(400); if (!talk.on || granted) return@launch; send("on") } }
        tone?.start()
        buzz()
        am.requestAudioFocus(focus)
        put { copy(talking = true) }
    }

    private fun voiceOff() {
        if (!state.value.talking) return
        put { copy(talking = false) }
        if (!cutting) tone?.end()
        if (state.value.speaker == null) am.abandonAudioFocusRequest(focus)
        // 끝말이 잘리지 않게 아주 조금 뒤에 닫는다. 그 사이 다시 누르면 그대로 이어진다
        tail = true
        quiet()
        ending?.cancel()
        ending = scope.launch {
            delay(180)
            if (!talk.on) { mic?.muted = true; send("off") }
            delay(700)
            tail = false
            quiet()
        }
    }

    private val loud = AudioTrackSink { data: ByteBuffer, bits: Int, _: Int, _: Int, _: Int, _: Long ->
        if (bits == 16 && talk.on) {
            val s = data.duplicate().order(ByteOrder.nativeOrder()).asShortBuffer()
            var sum = 0.0
            val n = s.remaining()
            for (i in 0 until n) { val v = s.get(i) / 32768.0; sum += v * v }
            if (n > 0) peak = maxOf(peak, sqrt(sum / n).toFloat())
        }
    }
    /** 가장 컸던 소리 하나만 남긴다. 조각마다 화면 쪽에 줄을 세우면 느린 휴대폰에서 손 뗀 것이 밀린다 */
    @Volatile private var peak = 0f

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

    private fun names(r: Room) = r.remoteParticipants.values.filter { it.identity?.value != hub }.map { it.label() }.sorted()
    private fun Participant.label() = name?.takeIf { it.isNotBlank() } ?: "이름 없음"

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
        val end = PendingIntent.getActivity(this, 1, Intent(this, MainActivity::class.java).setAction(MainActivity.ASK_END), PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this, "radio").setSmallIcon(R.drawable.ic_note).setContentTitle("ON-지기 무전").setContentText(text)
            .setContentIntent(open).setOngoing(true).setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(Notification.Action.Builder(null, "종료", end).build()).build()
    }

    private fun buzz(p: LongArray = longArrayOf(0, 35)) {
        @Suppress("DEPRECATION")
        runCatching { (getSystemService(VIBRATOR_SERVICE) as Vibrator).vibrate(VibrationEffect.createWaveform(p, -1)) }
    }

    override fun onDestroy() {
        talk.off()
        mic?.muted = true
        if (life != null) {
            runCatching { unregisterReceiver(unplug) }
            runCatching { getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(net) }
        }
        scope.cancel()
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

        fun tune(n: Int) { current?.tune(n) }
        fun press() { current?.talk?.press(SystemClock.elapsedRealtime()) }
        fun release() { current?.talk?.release(SystemClock.elapsedRealtime()) }
    }
}
