package kr.onjigi.radio

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.hardware.input.InputManager
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.InputDevice
import android.view.KeyEvent
import kotlinx.coroutines.*
import java.util.UUID

/**
 * 블루투스 이어폰의 마이크. 말하는 동안만 연다.
 * 선 이어폰이 꽂혀 있으면 손대지 않는다: 잘 되던 대로 둔다.
 */
class BlueMic(private val c: Context, private val lost: () -> Unit) {
    private val am = c.getSystemService(AudioManager::class.java)
    private val main = Handler(Looper.getMainLooper())
    private var asked = false
    /** 이어폰 마이크가 정말 열렸다 */
    @Volatile var ready = false
        private set

    private val seen: Any? = if (Build.VERSION.SDK_INT >= 31) AudioManager.OnCommunicationDeviceChangedListener { d -> changed(d != null && d.type in BLUE) } else null
    private val sco = object : BroadcastReceiver() {
        override fun onReceive(x: Context?, i: Intent) {
            when (i.getIntExtra(AudioManager.EXTRA_SCO_AUDIO_STATE, -1)) {
                AudioManager.SCO_AUDIO_STATE_CONNECTED -> changed(true)
                AudioManager.SCO_AUDIO_STATE_DISCONNECTED -> changed(false)
            }
        }
    }

    init {
        if (Build.VERSION.SDK_INT >= 31) am.addOnCommunicationDeviceChangedListener(c.mainExecutor, seen as AudioManager.OnCommunicationDeviceChangedListener)
        else @Suppress("DEPRECATION") c.registerReceiver(sco, IntentFilter(AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED))
    }

    private fun changed(on: Boolean) {
        if (!asked) return
        val was = ready
        ready = on
        // 통화 단추를 누르면 이어폰이 통화를 끊듯 마이크를 닫는다
        if (was && !on) { asked = false; lost() }
    }

    private fun wired() = am.getDevices(AudioManager.GET_DEVICES_INPUTS).any { it.type == AudioDeviceInfo.TYPE_WIRED_HEADSET || it.type == AudioDeviceInfo.TYPE_USB_HEADSET }

    /** 블루투스 마이크를 부탁한다. 쓸 것이 없으면 false */
    fun open(): Boolean = runCatching {
        if (asked) return true
        if (wired()) return false
        ready = false
        if (Build.VERSION.SDK_INT >= 31) {
            val d = am.availableCommunicationDevices.firstOrNull { it.type in BLUE } ?: return false
            asked = true
            if (!am.setCommunicationDevice(d)) { asked = false; return false }
            if (am.communicationDevice?.type in BLUE) main.post { changed(am.communicationDevice?.type in BLUE) }
        } else {
            if (am.getDevices(AudioManager.GET_DEVICES_INPUTS).none { it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO }) return false
            asked = true
            @Suppress("DEPRECATION") am.startBluetoothSco()
            @Suppress("DEPRECATION") am.isBluetoothScoOn = true
        }
        true
    }.getOrElse { android.util.Log.w("onjigi", "blue mic", it); asked = false; false }

    fun close() {
        if (!asked) return
        asked = false
        ready = false
        runCatching {
            if (Build.VERSION.SDK_INT >= 31) am.clearCommunicationDevice()
            else { @Suppress("DEPRECATION") am.isBluetoothScoOn = false; @Suppress("DEPRECATION") am.stopBluetoothSco() }
        }
    }

    fun end() {
        close()
        runCatching { if (Build.VERSION.SDK_INT >= 31) am.removeOnCommunicationDeviceChangedListener(seen as AudioManager.OnCommunicationDeviceChangedListener) else c.unregisterReceiver(sco) }
    }

    private companion object { val BLUE = setOf(AudioDeviceInfo.TYPE_BLUETOOTH_SCO, 26 /* TYPE_BLE_HEADSET */) }
}

/**
 * 무선 단추(셀카 단추, 음악 리모컨). 휴대폰에 연결만 하면 저절로 찾아 쓴다.
 * 재생·앞뒤 단추는 늘 PTT. 소리 크게는 그것밖에 못 보내는 셀카 단추일 때만 PTT이고, 음악 리모컨이면 소리 조절로 둔다.
 */
class Clicker(c: Context, private val store: Store, private val changed: () -> Unit) {
    private val im = c.getSystemService(InputManager::class.java)
    private val watch = object : InputManager.InputDeviceListener {
        override fun onInputDeviceAdded(id: Int) = look()
        override fun onInputDeviceRemoved(id: Int) = look()
        override fun onInputDeviceChanged(id: Int) = look()
    }
    /** 소리 크게로 PTT를 누르는 단추가 연결돼 있다 */
    var shutter = false
        private set

    init { im.registerInputDeviceListener(watch, Handler(Looper.getMainLooper())); look() }
    fun close() = im.unregisterInputDeviceListener(watch)

    private fun look() {
        val now = im.inputDeviceIds.toList().mapNotNull { im.getInputDevice(it) }.any { outside(it) && it.hasKeys(KeyEvent.KEYCODE_VOLUME_UP)[0] && shutterLike(it.name, it.descriptor in store.players, it.descriptor in store.shutters) }
        if (now != shutter) { shutter = now; changed() }
    }

    /** 무선 단추가 보낸 신호면 PTT인지 알려 준다. null이면 우리 것이 아니다 */
    fun key(e: KeyEvent, writing: Boolean): Boolean? {
        val d = e.device ?: return null
        if (!outside(d)) return null
        when (e.keyCode) {
            in MEDIA -> { if (d.descriptor !in store.players) { store.players += d.descriptor; look() }; return null } // 소리 길(MediaSession)이 받는다
            KeyEvent.KEYCODE_VOLUME_UP -> {
                if (d.descriptor in store.players) return null
                if (d.descriptor !in store.shutters) { store.shutters += d.descriptor; look() }
                return true
            }
            KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_CAMERA, KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_BUTTON_A -> return if (writing) null else true
        }
        return null
    }

    companion object {
        val MEDIA = setOf(KeyEvent.KEYCODE_HEADSETHOOK, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, KeyEvent.KEYCODE_MEDIA_PLAY, KeyEvent.KEYCODE_MEDIA_PAUSE, KeyEvent.KEYCODE_MEDIA_STOP, KeyEvent.KEYCODE_MEDIA_NEXT, KeyEvent.KEYCODE_MEDIA_PREVIOUS, KeyEvent.KEYCODE_MEDIA_FAST_FORWARD, KeyEvent.KEYCODE_MEDIA_REWIND)
        private val NAME = Regex("shutter|selfie|camera|셀카|리모컨셔터", RegexOption.IGNORE_CASE)
        /** 재생 단추를 보낸 적이 있으면 음악 리모컨이다. 셀카 단추는 이름이나 써 본 기억으로 안다 */
        fun shutterLike(name: String, player: Boolean, used: Boolean) = !player && (used || NAME.containsMatchIn(name))
        private fun outside(d: InputDevice) = !d.isVirtual && (if (Build.VERSION.SDK_INT >= 29) d.isExternal else d.vendorId != 0)
    }
}

/**
 * PTT 단추가 따로 달린 무전용 블루투스 이어폰·마이크. 누르면 +PTT=P, 떼면 +PTT=R 이라는 글을 보내는 제품이 많다.
 * 다른 기기(프린터, 차)를 건드리지 않게 이름에 PTT 제품 표시가 있는 것에만 잇는다.
 */
class PttLink(private val c: Context, private val scope: CoroutineScope, private val down: () -> Unit, private val up: () -> Unit, private val linked: (Boolean) -> Unit) {
    private val jobs = HashMap<String, Job>()
    private val live = HashSet<String>()
    private val watch = object : BroadcastReceiver() {
        override fun onReceive(x: Context?, i: Intent?) { scope.launch { delay(1500); look() } }
    }

    init {
        androidx.core.content.ContextCompat.registerReceiver(c, watch, IntentFilter(BluetoothDevice.ACTION_ACL_CONNECTED), androidx.core.content.ContextCompat.RECEIVER_EXPORTED)
        look()
    }

    private fun may() = Build.VERSION.SDK_INT < 31 || c.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED

    @SuppressLint("MissingPermission")
    fun look() {
        if (!may()) return
        runCatching {
            val a = c.getSystemService(BluetoothManager::class.java)?.adapter ?: return
            if (!a.isEnabled) return
            a.bondedDevices.orEmpty().filter { NAME.containsMatchIn(it.name ?: "") }.forEach { d ->
                if (jobs[d.address]?.isActive != true) jobs[d.address] = scope.launch { stay(d) }
            }
        }.onFailure { android.util.Log.w("onjigi", "ptt link", it) }
    }

    /** 꺼졌다 켜져도 다시 붙게 가끔 두드린다. 배터리를 아끼려고 점점 뜸하게 */
    @SuppressLint("MissingPermission")
    private suspend fun stay(d: BluetoothDevice) {
        var wait = 2000L
        while (currentCoroutineContext().isActive && may()) {
            val s = runCatching { d.createRfcommSocketToServiceRecord(SPP) }.getOrNull() ?: return
            var held = false
            try {
                // 읽기는 기다리기만 하므로, 멈출 때 이음을 닫아야 풀린다
                val stop = currentCoroutineContext()[Job]!!.invokeOnCompletion { runCatching { s.close() } }
                withContext(Dispatchers.IO) { s.connect() }
                wait = 2000L
                live += d.address; linked(true)
                val read = PttWords()
                val b = ByteArray(256)
                while (true) {
                    val n = withContext(Dispatchers.IO) { s.inputStream.read(b) }
                    if (n < 0) break
                    read.add(String(b, 0, n, Charsets.ISO_8859_1)).forEach { if (it != held) { held = it; if (it) down() else up() } }
                }
                stop.dispose()
            } catch (e: CancellationException) { throw e } catch (_: java.io.IOException) {} finally {
                runCatching { s.close() }
                if (held) up() // 누른 채 끊겨도 마이크가 열려 있지 않게
                if (live.remove(d.address)) linked(live.isNotEmpty())
            }
            delay(wait)
            wait = (wait * 2).coerceAtMost(60_000)
        }
    }

    fun close() { runCatching { c.unregisterReceiver(watch) }; jobs.values.forEach { it.cancel() }; jobs.clear() }

    private companion object {
        val SPP: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
        val NAME = Regex("ptt|aina|pryme|inrico|무전", RegexOption.IGNORE_CASE)
    }
}

/** 나뉘어 들어오는 글에서 누름(true)과 뗌(false)을 가려낸다 */
class PttWords {
    private var left = ""
    fun add(s: String): List<Boolean> {
        left += s
        val out = FIND.findAll(left).toList()
        left = (if (out.isEmpty()) left else left.substring(out.last().range.last + 1)).takeLast(5)
        return out.map { it.groupValues[1] == "P" }
    }
    private companion object { val FIND = Regex("\\+PTT=([PR])") }
}
