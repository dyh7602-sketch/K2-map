package kr.onjigi.radio

import android.content.Context
import androidx.core.content.edit
import java.util.UUID

/** 이 휴대폰에만 남는 설정 */
class Store(c: Context) {
    private val p = c.getSharedPreferences("radio", Context.MODE_PRIVATE)
    private fun text(k: String) = p.getString(k, "")!!
    var name get() = text("name"); set(v) = p.edit { putString("name", v) }
    var code get() = text("code"); set(v) = p.edit { putString("code", v) }
    var host get() = text("host"); set(v) = p.edit { putString("host", v) }
    var channel get() = p.getInt("channel", 1); set(v) = p.edit { putInt("channel", v) }
    var locked get() = p.getBoolean("locked", false); set(v) = p.edit { putBoolean("locked", v) }
    companion object { const val CHANNELS = 25 }
    val device: String get() = text("device").ifEmpty { UUID.randomUUID().toString().also { v -> p.edit { putString("device", v) } } }
}
