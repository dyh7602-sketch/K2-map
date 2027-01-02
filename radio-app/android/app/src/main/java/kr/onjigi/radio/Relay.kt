package kr.onjigi.radio

import org.json.JSONObject
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.HttpURLConnection
import java.net.InetAddress
import java.net.SocketTimeoutException
import java.net.URL

/** 상황실 중계 컴퓨터 찾기와 들어가기 */
object Relay {
    const val FIND = 7884
    const val JOIN = 7883

    class Refused(message: String) : Exception(message)
    data class Pass(val url: String, val token: String, val channels: Int, val me: String, val hub: String, val boss: Boolean, val owner: Boolean)
    data class Number(val id: String, val name: String, val code: String, val until: Long, val staff: Boolean)

    /** 같은 와이파이에서 중계 컴퓨터를 찾는다. 없으면 null */
    fun find(tries: Int = 4): String? = DatagramSocket().use { s ->
        s.broadcast = true
        s.soTimeout = 700
        val ask = "ONJIGI?".toByteArray()
        repeat(tries) {
            runCatching { s.send(DatagramPacket(ask, ask.size, InetAddress.getByName("255.255.255.255"), FIND)) }
            try {
                val b = ByteArray(64)
                val p = DatagramPacket(b, b.size)
                s.receive(p)
                if (String(b, 0, p.length).startsWith("ONJIGI!")) return p.address.hostAddress
            } catch (_: SocketTimeoutException) {
            }
        }
        null
    }

    /** 사람이 적은 주소를 다듬는다 */
    fun clean(host: String) = host.trim().removePrefix("http://").removePrefix("https://").trimEnd('/').substringBefore(':')

    fun join(host: String, name: String, code: String, device: String, channel: Int): Pass {
        val r = post(host, "join", mapOf("name" to name, "code" to code, "device" to device, "channel" to channel))
        return Pass("ws://$host:${r.getInt("port")}", r.getString("token"), r.optInt("channels", 0), r.getString("me"), r.getString("hub"), r.optBoolean("boss"), r.optBoolean("owner"))
    }

    /** 대표 총괄이 만든 번호들. ask: do = list, add, drop. 돌려주는 값은 (번호들, 방금 만든 것의 id) */
    fun numbers(host: String, code: String, ask: Map<String, Any>): Pair<List<Number>, String> {
        val r = post(host, "leads", ask + ("code" to code))
        val a = r.getJSONArray("leads")
        val l = List(a.length()) { a.getJSONObject(it).run { Number(getString("id"), getString("name"), getString("code"), getLong("until"), getBoolean("staff")) } }
        val base = r.optString("base")
        return (if (base.isEmpty()) l else l + Number("base", "처음 번호", base, 0, true)) to r.optString("made")
    }

    private fun post(host: String, path: String, body: Map<String, Any>): JSONObject {
        val c = URL("http://$host:$JOIN/$path").openConnection() as HttpURLConnection
        try {
            c.requestMethod = "POST"
            c.connectTimeout = 4000
            c.readTimeout = 5000
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            c.outputStream.use { it.write(JSONObject(body).toString().toByteArray()) }
            val ok = c.responseCode == 200
            val r = JSONObject((if (ok) c.inputStream else c.errorStream).bufferedReader().readText())
            if (!ok) throw Refused(r.optString("error", "들어가지 못했어요"))
            return r
        } finally {
            c.disconnect()
        }
    }
}
