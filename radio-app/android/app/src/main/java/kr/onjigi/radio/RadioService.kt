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
import android.media.VolumeProvider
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
        /** 번호를 만들 수 있는 사람: 대표 총괄과 다른 회사의 총괄 */
        val makes: Boolean = false,
        val refused: Int = 0,
        val me: String = "",
        val chats: Int = 0,
        val unread: Int = 0,
        val micBad: Boolean = false,
        val micTaken: Boolean = false,
        /** 전화 통화 중. 그동안 온 무전 수는 들을 때까지 남긴다 */
        val calling: Boolean = false,
        val kept: Int = 0,
        /** PTT로 쓰는 무선 단추가 연결돼 있다 */
        val button: Boolean = false,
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
    private var tape: Tape? = null
    /** 블루투스 마이크를 연 동안에는 음악 길이 막히므로 신호음을 통화 길로 낸다 */
    private val near by lazy { Tone(AudioAttributes.USAGE_VOICE_COMMUNICATION) }
    private var blue: BlueMic? = null
    private var blueEnd: Job? = null
    private var blueWait: Job? = null
    private var clicker: Clicker? = null
    private var pttLink: PttLink? = null
    private var pttOn = false
    /** 우리 화면이 떠 있는 동안에는 소리 단추를 화면이 직접 가려 받는다 */
    private var front = false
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
        front = shown
        ServiceCompat.startForeground(this, 1, notice("연결하는 중이에요"), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        state.value = State(running = true, note = "연결하는 중이에요", channel = store.channel)
        tone = Tone()
        tape = Tape(this)
        wake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "onjigi:radio").apply { acquire(18 * 3600_000L) }
        @Suppress("DEPRECATION")
        wifi = (applicationContext.getSystemService(WIFI_SERVICE) as WifiManager)
            .createWifiLock(if (Build.VERSION.SDK_INT >= 29) WifiManager.WIFI_MODE_FULL_LOW_LATENCY else WifiManager.WIFI_MODE_FULL_HIGH_PERF, "onjigi:radio").apply { acquire() }
        androidx.core.content.ContextCompat.registerReceiver(this, unplug, IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY), androidx.core.content.ContextCompat.RECEIVER_EXPORTED)
        getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(net)
        earKeys()
        store.ring.let { if (it >= 0) ringUp() }
        blue = BlueMic(this) { if (talk.by == Talk.By.EAR) talk.off() }
        clicker = Clicker(this, store) { gear() }
        pttLink = PttLink(this, scope, { talk.press(SystemClock.elapsedRealtime()) }, { talk.release(SystemClock.elapsedRealtime()) }) { pttOn = it; gear() }
        gear()
        life = scope.launch { stayLinked() }
        scope.launch { while (isActive) {
            val t = SystemClock.elapsedRealtime()
            // 차례가 끝났다는 알림을 놓쳤을 때
            if (floor.isNotEmpty() && floor != me && t - floorAt > 7000) onFloor("", "", false)
            val p = peak
            peak = 0f
            if (p > 0f) talk.level(p, t)
            watchMic(t)
            watchHub(t)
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
                // 잇는 시간이 다 된 것(withTimeout)도 같은 이름으로 온다. 정말 끄는 때가 아니면 계속 다시 잇는다
                currentCoroutineContext().ensureActive()
                android.util.Log.w("onjigi", "link timeout")
            } catch (e: Relay.Refused) {
                state.value = state.value.copy(running = false, error = e.message)
                stopSelf()
                return
            } catch (e: Exception) {
                android.util.Log.w("onjigi", "link", e)
            }
            val move = moving || reopening
            val fix = reopening && !moving
            moving = false
            reopening = false
            if (state.value.linked && !move) tone?.lost()
            talk.off()
            floor = ""
            am.abandonAudioFocusRequest(focus)
            put { copy(linked = false, speaker = null, people = emptyList(), note = if (fix) "마이크를 다시 여는 중이에요" else if (move) "채널을 바꾸는 중이에요" else "다시 연결하는 중이에요") }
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
            put { copy(me = pass.me, boss = pass.boss, owner = pass.owner, makes = pass.makes) }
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
            ear.opened(SystemClock.elapsedRealtime())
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
            is RoomEvent.TrackSubscribed -> (e.track as? RemoteAudioTrack)?.let { t -> e.publication.name.removePrefix("slot-").toIntOrNull()?.let { n ->
                slots[n] = t; quiet()
                t.addSink(AudioTrackSink { data: ByteBuffer, bits: Int, rate: Int, ch: Int, _: Int, _: Long -> if (bits == 16 && hearing == n) tape?.sound(data, rate, ch) })
            } }
            is RoomEvent.DataReceived -> if (e.participant?.identity?.value == hub) runCatching {
                val d = JSONObject(String(e.data))
                when (e.topic) {
                    "floor" -> onFloor(d.getString("who"), d.getString("name"), d.getBoolean("boss"))
                    "busy" -> if (talk.on) cut()
                    // 새 채팅: 단추에 숫자를 올리고 짧게 떤다. 무전 중에는 떨지 않는다
                    "chat" -> if (d.getString("who") != me) { if (!talk.on) buzz(longArrayOf(0, 40, 60, 40)); put { copy(chats = chats + 1, unread = unread + 1) } }
                    "gone" -> put { copy(chats = chats + 1) } // 지운 글: 새 글로 세지 않는다
                    "missed" -> note(d.getString("name"), true)
                }
            }
            is RoomEvent.Reconnected -> if (stale()) gone.complete(Unit) else put { copy(linked = true, note = "연결됐어요", people = names(r)) }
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
        val now = slots.map { (n, t) -> t to if (calling || talk.on || (tail && n == mine && (floor.isEmpty() || floor == me))) 0.0 else 1.0 }
        scope.launch(wire) { now.forEach { (t, v) -> runCatching { t.setVolume(v) } } }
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
            if (calling) { if (other) buzz(longArrayOf(0, 60)) }
            else if (other) { tone?.start(); am.requestAudioFocus(focus) } // 유튜브나 음악은 무전이 끝날 때까지 멈춘다
            else if (before) { tone?.end(); am.abandonAudioFocusRequest(focus) }
        }
        if (!talk.on) { taping?.cancel(); if (other) { hearing = if (bossTalk) 1 else 0; val at = tape?.start(name); if (at != null && deaf()) { missed += at; put { copy(kept = missed.size) } } } else if (before) hush() }
        put { copy(speaker = if (other) name else null) }
        if (who.isNotEmpty()) note(if (who == me) "나" else name, false)
    }

    /** 들을 수 없는 때: 통화 중이거나 소리를 완전히 꺼 두었을 때 */
    private fun deaf() = calling || am.getStreamVolume(AudioManager.STREAM_MUSIC) == 0

    /** 지금 담고 있는 자리. -1이면 안 담는다. 끝말이 조금 늦게 오므로 잠깐 더 담고 닫는다 */
    @Volatile private var hearing = -1
    private var taping: Job? = null
    private fun hush() { taping = scope.launch { delay(500); hearing = -1; tape?.stop() } }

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
        mute(true)
        tail = false
        quiet()
        refuse()
    }
    private var cutting = false
    private var granted = false
    private var asking: Job? = null

    /**
     * 마이크를 여닫고 알리는 일은 소리 기계가 바쁘면 기다린다. 화면 줄에서 하면 PTT가 굳으므로,
     * 한 사람만 서는 따로 난 줄에서 누른 차례 그대로 한다
     */
    private val wire = java.util.concurrent.Executors.newSingleThreadExecutor().asCoroutineDispatcher()
    private fun mute(off: Boolean) { val m = mic ?: return; scope.launch(wire) { runCatching { m.muted = off } } }

    private fun send(topic: String) {
        val p = room?.localParticipant ?: return
        scope.launch(wire) { p.publishData(byteArrayOf(1), topic = topic, identities = listOf(Participant.Identity(hub))) }
    }

    private fun refuse() {
        (if (blue?.ready == true) near else tone)?.busy()
        buzz(longArrayOf(0, 60, 70, 60))
        put { copy(refused = refused + 1) }
    }

    /** 채널을 바꾼다. 빨리 여러 번 눌러도 멈춘 뒤 한 번만 옮긴다 */
    private fun tune(n: Int) {
        val c = n.coerceIn(1, Store.CHANNELS)
        if (c == store.channel) return
        talk.off()
        store.channel = c
        put { copy(channel = c, unread = 0) }
        tuning?.cancel()
        tuning = scope.launch { delay(500); moving = true; goneNow?.complete(Unit); retry.complete(Unit) }
    }
    private var tuning: Job? = null
    private var moving = false
    private var goneNow: CompletableDeferred<Unit>? = null

    private fun voiceOn() {
        // 통화 내용이 무전으로 나가지 않게 막는다
        if (calling) {
            buzz(longArrayOf(0, 60, 70, 60))
            put { copy(refused = refused + 1) }
            scope.launch { talk.off() }
            return
        }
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
        mute(false)
        taping?.cancel(); hearing = -1; tape?.start("나")
        granted = false
        send("on")
        asking?.cancel()
        // 중계의 답이 없으면 다시 알린다
        asking = scope.launch { repeat(8) { delay(400); if (!talk.on || granted) return@launch; send("on") } }
        // 블루투스 이어폰이면 그 마이크를 연다. 열리는 동안은 휴대폰 마이크로 듣고, 열리면 삐릭 한다
        blueEnd?.cancel(); blueWait?.cancel()
        if (blue?.open() == true) blueWait = scope.launch {
            withTimeoutOrNull(1500) { while (blue?.ready != true) delay(20) }
            if (talk.on) (if (blue?.ready == true) near else tone)?.start()
        } else tone?.start()
        buzz()
        am.requestAudioFocus(focus)
        put { copy(talking = true) }
    }

    private fun voiceOff() {
        if (!state.value.talking) return
        put { copy(talking = false) }
        tape?.stop()
        blueWait?.cancel()
        val b = blue?.ready == true
        if (!cutting) (if (b) near else tone)?.end()
        // 끝 신호음까지 이어폰에서 들린 뒤에 놓는다
        blueEnd?.cancel()
        blueEnd = scope.launch { delay(if (b) 420 else 200); if (!talk.on) blue?.close() }
        if (state.value.speaker == null) am.abandonAudioFocusRequest(focus)
        // 끝말이 잘리지 않게 아주 조금 뒤에 닫는다. 그 사이 다시 누르면 그대로 이어진다
        tail = true
        quiet()
        ending?.cancel()
        ending = scope.launch {
            delay(180)
            if (!talk.on) { mute(true); send("off") }
            delay(700)
            tail = false
            quiet()
        }
    }

    /** 삐릭만 가고 말이 안 가는 일이 없게 마이크를 지켜본다. 판단은 Ear가 하고, 여기서는 시킨 대로 한다 */
    private val ear = Ear()
    /**
     * 크게 끊겼다 이어지면(와이파이 바뀜, 중계 다시 켬) LiveKit이 마이크를 새로 올린다.
     * 우리가 쥔 옛것을 켜도 말이 안 나가므로 처음부터 다시 잇는다
     */
    private fun stale(): Boolean {
        val m = mic ?: return false
        val now = room?.localParticipant?.audioTrackPublications?.map { it.first } ?: return false
        return now.none { it === m }
    }

    /** 이어져 있어도 중계의 일꾼이 방에 없으면 아무 말도 오가지 않는다. 4초 넘게 없으면 처음부터 다시 잇는다 */
    private fun watchHub(t: Long) {
        if (t - hubAt < 500) return
        hubAt = t
        val r = room
        if (state.value.linked && stale()) { android.util.Log.w("onjigi", "mic replaced, relink"); goneNow?.complete(Unit); return }
        if (r == null || !state.value.linked || r.remoteParticipants.values.any { it.identity?.value == hub }) { hubLost = 0; return }
        if (hubLost == 0L) hubLost = t
        else if (t - hubLost > 4000) { hubLost = 0; android.util.Log.w("onjigi", "no hub, relink"); goneNow?.complete(Unit) }
    }
    private var hubAt = 0L
    private var hubLost = 0L

    private fun watchMic(t: Long) {
        if (t - lookedAt > 300) {
            lookedAt = t
            val m = am.mode
            val c = m == AudioManager.MODE_IN_CALL
            if (c != calling) onCall(c, t)
            // 벨이 울려도 무전이 먼저 들리게, 누가 말하는 동안만 벨소리를 낮춘다
            if (m == AudioManager.MODE_RINGTONE && state.value.speaker != null) ringDown() else if (store.ring >= 0) ringUp()
        }
        if (calling) return
        if (Build.VERSION.SDK_INT >= 29 && t - askedAt > 500) {
            askedAt = t
            silenced = am.activeRecordingConfigurations.any { it.isClientSilenced }
        }
        when (ear.tick(t, state.value.linked && mic != null && (talk.on || state.value.speaker == null), talk.on, silenced)) {
            Ear.Do.REOPEN -> {
                android.util.Log.w("onjigi", "mic silent, reopen")
                reopening = true
                goneNow?.complete(Unit)
            }
            Ear.Do.WARN -> { tone?.lost(); buzz(longArrayOf(0, 200, 100, 200)) }
            Ear.Do.NOTHING -> {}
        }
        if (state.value.micBad != ear.bad) put { copy(micBad = ear.bad, micTaken = silenced) }
    }
    /** 전화를 받으면 무전 소리를 멈추고 담기만 한다. 끊으면 바로 원래 소리로 돌리고 마이크를 다시 살핀다 */
    private fun onCall(on: Boolean, t: Long) {
        calling = on
        if (on) { talk.off(); am.abandonAudioFocusRequest(focus) }
        else {
            ear.opened(t)
            if (floor.isNotEmpty() && floor != me) am.requestAudioFocus(focus)
        }
        quiet()
        put { copy(calling = on) }
    }
    private fun ringDown() { if (store.ring < 0) runCatching {
        val v = am.getStreamVolume(AudioManager.STREAM_RING)
        if (v > 1) { store.ring = v; am.setStreamVolume(AudioManager.STREAM_RING, 1, 0) }
    } }
    private fun ringUp() {
        val v = store.ring
        store.ring = -1
        // 그사이 사람이 손으로 바꿨으면 그대로 둔다
        runCatching { if (v > 1 && am.getStreamVolume(AudioManager.STREAM_RING) == 1) am.setStreamVolume(AudioManager.STREAM_RING, v, 0) }
    }
    private var calling = false
    private var lookedAt = 0L
    private var askedAt = 0L
    private var silenced = false
    private var reopening = false

    private val loud = AudioTrackSink { data: ByteBuffer, bits: Int, rate: Int, ch: Int, _: Int, _: Long ->
        if (bits == 16) {
            if (talk.on && hearing < 0) tape?.sound(data, rate, ch)
            val s = data.duplicate().order(ByteOrder.nativeOrder()).asShortBuffer()
            var sum = 0.0
            val n = s.remaining()
            for (i in 0 until n) { val v = s.get(i) / 32768.0; sum += v * v }
            ear.chunk(sum > 0.0)
            if (n > 0 && talk.on) peak = maxOf(peak, sqrt(sum / n).toFloat())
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
                        click()
                    }
                    return true
                }
            })
            setPlaybackState(PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_STOP or PlaybackState.ACTION_SKIP_TO_NEXT or PlaybackState.ACTION_SKIP_TO_PREVIOUS or PlaybackState.ACTION_FAST_FORWARD or PlaybackState.ACTION_REWIND).setState(PlaybackState.STATE_PLAYING, 0, 1f).build())
            isActive = true
        }
    }

    private fun click() {
        val t = SystemClock.elapsedRealtime()
        // 한 번 눌렀는데 신호를 두 번 보내는 휴대폰
        if (t - keyAt > 250) { keyAt = t; talk.ear(t) }
    }

    /**
     * 셀카 단추가 연결돼 있고 우리 화면이 안 보일 때만 소리 크게를 받아 PTT로 쓴다. 누가 눌렀는지는 휴대폰이 안 알려 준다.
     * 그 밖에는 소리 단추를 전혀 건드리지 않는다.
     */
    private fun gear() {
        val take = clicker?.shutter == true && !front
        if (take != taking) {
            taking = take
            if (take) session?.setPlaybackToRemote(object : VolumeProvider(VOLUME_CONTROL_RELATIVE, 100, 50) {
                override fun onAdjustVolume(d: Int) { if (d > 0) scope.launch { click() } else if (d < 0) am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, 0) }
            }) else session?.setPlaybackToLocal(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build())
        }
        val b = pttOn || clicker?.shutter == true
        if (state.value.button != b) put { copy(button = b) }
    }
    private var taking = false

    private fun names(r: Room) = r.remoteParticipants.values.filter { it.identity?.value != hub }.map { it.label() }.sorted()
    private fun Participant.label() = name?.takeIf { it.isNotBlank() } ?: "이름 없음"

    private fun put(f: State.() -> State) {
        val old = state.value
        val now = old.f()
        state.value = now
        if (old.calling != now.calling || old.talking != now.talking || old.speaker != now.speaker || old.linked != now.linked || old.note != now.note)
            getSystemService(NotificationManager::class.java).notify(1, notice(when {
                now.calling -> "통화 중이라 무전을 담아 두고 있어요"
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
        wire.close()
        blue?.end()
        clicker?.close()
        pttLink?.close()
        if (store.ring >= 0) ringUp()
        session?.release()
        tone?.close()
        if (blue != null) near.close()
        tape?.close()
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
        private val KEYS = setOf(KeyEvent.KEYCODE_HEADSETHOOK, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, KeyEvent.KEYCODE_MEDIA_PLAY, KeyEvent.KEYCODE_MEDIA_PAUSE,
            // 블루투스 이어폰은 단추마다 보내는 신호가 다르다. 무엇이 와도 PTT로 쓴다
            KeyEvent.KEYCODE_MEDIA_STOP, KeyEvent.KEYCODE_MEDIA_NEXT, KeyEvent.KEYCODE_MEDIA_PREVIOUS, KeyEvent.KEYCODE_MEDIA_FAST_FORWARD, KeyEvent.KEYCODE_MEDIA_REWIND, KeyEvent.KEYCODE_CALL)

        fun tune(n: Int) { current?.tune(n) }
        /** 아직 안 들은 무전. 다시 듣기에서 틀면 하나씩 빠진다 */
        val missed = java.util.concurrent.ConcurrentHashMap.newKeySet<Long>()
        fun heard(at: Long) { missed -= at }
        fun keptRead() { state.value = state.value.copy(kept = 0) }
        /** 화면이 받은 무선 단추. 우리가 쓴 것이면 true */
        fun key(e: KeyEvent, writing: Boolean): Boolean {
            val s = current ?: return false
            if (s.clicker?.key(e, writing) != true) return false
            if (e.action == KeyEvent.ACTION_DOWN && e.repeatCount == 0) s.click()
            return true
        }
        fun front(on: Boolean) { current?.let { it.front = on; it.gear() }; shown = on }
        private var shown = false
        fun paired() { current?.pttLink?.look() }
        fun chatRead() { state.value = state.value.copy(unread = 0) }
        fun press() { current?.talk?.press(SystemClock.elapsedRealtime()) }
        fun release() { current?.talk?.release(SystemClock.elapsedRealtime()) }
    }
}
