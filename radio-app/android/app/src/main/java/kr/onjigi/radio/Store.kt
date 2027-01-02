package kr.onjigi.radio

import android.content.Context
import androidx.core.content.edit
import java.util.UUID

/** 이 휴대폰에만 남는 설정 */
class Store(private val c: Context) {
    private val p = c.getSharedPreferences("radio", Context.MODE_PRIVATE)
    private fun text(k: String) = p.getString(k, "")!!
    var name get() = text("name"); set(v) = p.edit { putString("name", v) }
    var code get() = text("code"); set(v) = p.edit { putString("code", v) }
    var host get() = text("host"); set(v) = p.edit { putString("host", v) }
    var channel get() = p.getInt("channel", 1); set(v) = p.edit { putInt("channel", v) }
    var locked get() = p.getBoolean("locked", false); set(v) = p.edit { putBoolean("locked", v) }
    /** 무선 단추 기억: 재생 단추를 보낸 음악 리모컨, 소리 크게로 누르는 셀카 단추 */
    var players get() = p.getStringSet("players", emptySet())!!.toSet(); set(v) = p.edit { putStringSet("players", v) }
    var shutters get() = p.getStringSet("shutters", emptySet())!!.toSet(); set(v) = p.edit { putStringSet("shutters", v) }
    /** 벨소리를 낮추기 전 크기. 앱이 갑자기 꺼져도 다음에 되돌린다. -1이면 낮춘 적 없음 */
    var ring get() = p.getInt("ring", -1); set(v) = p.edit { putInt("ring", v) }
    companion object { const val CHANNELS = 25 }
    /** 이 휴대폰의 이름표. 앱을 지웠다 다시 깔아도 같아야, 다른 회사 총괄이 자기 번호로 다시 들어올 수 있다 */
    @android.annotation.SuppressLint("HardwareIds")
    private fun fresh() = android.provider.Settings.Secure.getString(c.contentResolver, android.provider.Settings.Secure.ANDROID_ID)
        ?.takeIf { it.length >= 8 }?.let { UUID.nameUUIDFromBytes("onjigi:$it".toByteArray()) } ?: UUID.randomUUID()
    val device: String get() = text("device").ifEmpty { fresh().toString().also { v -> p.edit { putString("device", v) } } }
}
