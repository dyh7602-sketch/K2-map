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
    data class Pass(val url: String, val token: String, val channels: Int, val me: String, val hub: String, val boss: Boolean, val owner: Boolean, val makes: Boolean)
    data class Number(val id: String, val name: String, val code: String, val until: Long, val staff: Boolean, val company: Boolean = false, val used: Boolean = false, val who: String = "", val stop: Boolean = false, val seats: Int = 0, val now: Int = 0)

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
        return Pass("ws://$host:${r.getInt("port")}", r.getString("token"), r.optInt("channels", 0), r.getString("me"), r.getString("hub"), r.optBoolean("boss"), r.optBoolean("owner"), r.optBoolean("makes", r.optBoolean("owner")))
    }

    /** 총괄이 만든 번호들. ask: do = list, add, drop. 돌려주는 값은 (번호들, 방금 만든 것의 id) */
    fun numbers(host: String, code: String, device: String, ask: Map<String, Any>): Pair<List<Number>, String> {
        val r = post(host, "leads", ask + mapOf("code" to code, "device" to device))
        val a = r.getJSONArray("leads")
        val l = List(a.length()) { a.getJSONObject(it).run { Number(getString("id"), getString("name"), getString("code"), getLong("until"), getBoolean("staff"), optBoolean("company"), optBoolean("used"), optString("who"), optBoolean("stop"), optInt("seats"), optInt("now")) } }
        val base = r.optString("base")
        return (if (base.isEmpty()) l else l + Number("base", "처음 번호", base, 0, true)) to r.optString("made")
    }

    data class Who(val host: String, val name: String, val code: String, val device: String, val channel: Int)
    /** 채팅 한 줄: 글이거나 파일 */
    data class Line(val id: Long, val who: String, val name: String, val boss: Boolean, val text: String, val file: String, val type: String, val size: Long) {
        val image get() = type.startsWith("image/")
    }
    private fun line(o: JSONObject) = Line(o.getLong("id"), o.getString("who"), o.getString("name"), o.optBoolean("boss"), o.optString("text"), o.optString("file"), o.optString("type"), o.optLong("size"))

    fun chats(w: Who, after: Long = 0, before: Long = 0): List<Line> = open(w, "chat?id=$after&before=$before") { c ->
        val a = JSONObject(c.inputStream.bufferedReader().readText()).getJSONArray("lines")
        List(a.length()) { line(a.getJSONObject(it)) }
    }
    fun chatText(w: Who, text: String) = send(w, text.toByteArray(), emptyMap())
    fun chatFile(w: Who, name: String, type: String, data: ByteArray) = send(w, data, mapOf("File" to name, "Type" to type))
    fun chatGet(w: Who, id: Long, to: java.io.File): java.io.File = open(w, "chat/file?id=$id") { c ->
        val t = java.io.File(to.path + ".new")
        t.outputStream().use { o -> c.inputStream.use { it.copyTo(o) } }
        t.renameTo(to); to
    }

    private fun send(w: Who, data: ByteArray, more: Map<String, String>): Line = open(w, "chat", data, more) { line(JSONObject(it.inputStream.bufferedReader().readText())) }

    private fun <T> open(w: Who, path: String, data: ByteArray? = null, more: Map<String, String> = emptyMap(), read: (HttpURLConnection) -> T): T {
        val c = URL("http://${w.host}:$JOIN/$path").openConnection() as HttpURLConnection
        try {
            c.connectTimeout = 4000
            c.readTimeout = 60_000
            (mapOf("Name" to w.name, "Code" to w.code, "Device" to w.device, "Channel" to "${w.channel}") + more).forEach { (k, v) -> c.setRequestProperty("X-$k", java.net.URLEncoder.encode(v, "UTF-8")) }
            if (data != null) {
                c.requestMethod = "POST"; c.doOutput = true
                c.setRequestProperty("Content-Type", "application/octet-stream")
                c.setFixedLengthStreamingMode(data.size)
                c.outputStream.use { it.write(data) }
            }
            if (c.responseCode != 200) throw Refused(runCatching { JSONObject(c.errorStream.bufferedReader().readText()).getString("error") }.getOrDefault("컴퓨터의 중계를 새것으로 바꿔 주세요"))
            return read(c)
        } finally { c.disconnect() }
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
