package kr.onjigi.radio

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.text.InputFilter
import android.text.InputType
import android.util.LruCache
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.webkit.MimeTypeMap
import android.widget.*
import androidx.core.content.FileProvider
import kotlinx.coroutines.*
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.io.ByteArrayOutputStream
import java.io.File
import java.text.SimpleDateFormat
import java.util.Locale

/** 채팅: 같은 채널 사람끼리 글과 사진, 파일을 주고받는다. 무전은 이 화면에서도 그대로 들린다 */
class Chat(private val a: Activity, private val scope: CoroutineScope, private val store: Store, private val box: FrameLayout, private val back: () -> Unit) : Page {
    private var lines = emptyList<Relay.Line>()
    private val me get() = RadioService.state.value.me
    private var channel = RadioService.state.value.channel
    private val knob = words("", 20f, 0xFF8FF0A4.toInt(), true).apply { gravity = Gravity.CENTER; background = round(0xFF0B1A13.toInt()) }
    private val told = words("", 16f, RED, true).apply { accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE; visibility = View.GONE }
    /** PTT는 무전 화면과 같은 자리, 같은 크기. 누르는 법도 똑같다 */
    @SuppressLint("ClickableViewAccessibility")
    private val ptt = button("PTT", BLUE, 0xFFFFFFFF.toInt(), 32f) { }.apply {
        setOnTouchListener { v, e ->
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> { v.isPressed = true; RadioService.press() }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> { v.isPressed = false; RadioService.release() }
            }
            true
        }
    }
    private val none = words("아직 주고받은 말이 없어요", 17f, GRAY).apply { gravity = Gravity.CENTER }
    private val list = ListView(a)
    private val write = EditText(a)
    private var seen = 0
    private var busy = false
    private var whole = false // 더 앞의 말이 없다
    private val one = Mutex() // 사진은 한 장씩 받는다
    private val asked = HashSet<Long>()
    private val small = object : LruCache<Long, Bitmap>(24 shl 20) { override fun sizeOf(k: Long, v: Bitmap) = v.byteCount }

    private fun dp(v: Int) = (v * a.resources.displayMetrics.density).toInt()
    private fun round(color: Int, line: Int = 0) = GradientDrawable().apply { setColor(color); cornerRadius = dp(14).toFloat(); if (line != 0) setStroke(dp(1), line) }
    private fun words(t: String, size: Float, color: Int = NAVY, bold: Boolean = false) = TextView(a).apply { text = t; textSize = size; setTextColor(color); if (bold) typeface = Typeface.DEFAULT_BOLD }
    private fun button(t: String, color: Int, textColor: Int, size: Float = 17f, tap: () -> Unit) = Button(a).apply {
        text = t; textSize = size; setTextColor(textColor); typeface = Typeface.DEFAULT_BOLD; isAllCaps = false; background = round(color); stateListAnimator = null
        minWidth = 0; minimumWidth = 0; setPadding(dp(6), 0, dp(6), 0); setOnClickListener { tap() }
    }

    fun open(): Chat {
        // 채널은 맨 위에 작게, 가운데는 모두 채팅, PTT와 그 아래 높이는 무전 화면과 똑같이 맞춘다
        val col = LinearLayout(a).apply { orientation = LinearLayout.VERTICAL; setPadding(0, dp(6), 0, dp(18)) }
        fun put(v: View, top: Int, h: Int = WRAP_CONTENT, w: Float = 0f, side: Int = 18) = col.addView(v, LinearLayout.LayoutParams(MATCH_PARENT, if (h > 0) dp(h) else h, w).apply { topMargin = dp(top); marginStart = dp(side); marginEnd = dp(side) })
        fun small(t: String, d: String, tap: () -> Unit) = button(t, SOFT, NAVY, 20f, tap).apply { contentDescription = d; minHeight = 0; minimumHeight = 0 }
        fun turn(by: Int) { if (store.locked) say("채널이 잠겨 있어요. 무전 화면에서 풀 수 있어요") else RadioService.tune(RadioService.state.value.channel + by) }
        put(LinearLayout(a).apply {
            addView(small("←", "무전 화면으로") { a.onBackPressed() }, LinearLayout.LayoutParams(dp(52), MATCH_PARENT).apply { marginEnd = dp(10) })
            addView(small("−", "채널 내리기") { turn(-1) }, LinearLayout.LayoutParams(dp(52), MATCH_PARENT))
            addView(knob, LinearLayout.LayoutParams(0, MATCH_PARENT, 1f).apply { marginStart = dp(6); marginEnd = dp(6) })
            addView(small("+", "채널 올리기") { turn(1) }, LinearLayout.LayoutParams(dp(52), MATCH_PARENT))
        }, 0, 44)
        list.apply {
            adapter = rows; divider = null; dividerHeight = dp(8); setSelector(android.R.color.transparent); clipToPadding = false; setPadding(0, dp(8), 0, dp(8))
            transcriptMode = ListView.TRANSCRIPT_MODE_NORMAL; isStackFromBottom = true
            setOnItemClickListener { _, _, i, _ -> lines.getOrNull(i)?.let { if (it.file.isNotEmpty()) show(it) } }
            setOnItemLongClickListener { _, _, i, _ -> lines.getOrNull(i)?.let { more(it) }; true }
            setOnScrollListener(object : AbsListView.OnScrollListener {
                override fun onScrollStateChanged(v: AbsListView, s: Int) { if (s == 0 && v.firstVisiblePosition == 0) older() }
                override fun onScroll(v: AbsListView, f: Int, n: Int, all: Int) {}
            })
        }
        val room = FrameLayout(a).apply {
            addView(list, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
            addView(none, FrameLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT, Gravity.CENTER))
        }
        put(room, 6, 0, 1f, 10)
        put(told, 4)
        put(ptt, 6, 128)
        put(LinearLayout(a).apply {
            addView(button("사진", 0xFFDDE6FF.toInt(), BLUE) { pick("image/*") }.apply { minHeight = 0; minimumHeight = 0 }, LinearLayout.LayoutParams(0, MATCH_PARENT, 1f).apply { marginEnd = dp(8) })
            addView(button("파일", 0xFFDDE6FF.toInt(), BLUE) { pick("*/*") }.apply { minHeight = 0; minimumHeight = 0 }, LinearLayout.LayoutParams(0, MATCH_PARENT, 1f))
        }, 6, 42)
        write.apply {
            hint = "글 쓰기"; textSize = 18f; setTextColor(NAVY); setHintTextColor(0xFF8A93AD.toInt()); maxLines = 4; background = round(0xFFFFFFFF.toInt(), 0xFFC5CDE3.toInt()); setPadding(dp(14), dp(10), dp(14), dp(10)); minHeight = dp(56)
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE; filters = arrayOf(InputFilter.LengthFilter(1000))
        }
        put(LinearLayout(a).apply {
            gravity = Gravity.BOTTOM
            addView(write, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f).apply { marginEnd = dp(8) })
            addView(button("보내기", BLUE, 0xFFFFFFFF.toInt(), 18f) { text() }, LinearLayout.LayoutParams(dp(88), dp(56)))
        }, 14)
        // 글자판이 올라오면 채팅이 좁아지므로 그동안만 PTT를 낮춘다
        col.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ ->
            val open = androidx.core.view.ViewCompat.getRootWindowInsets(box)?.isVisible(androidx.core.view.WindowInsetsCompat.Type.ime()) == true
            val h = dp(if (open) 52 else 128)
            if (ptt.layoutParams.height != h) ptt.post { ptt.layoutParams.height = h; ptt.textSize = if (open) 20f else 32f; ptt.requestLayout() }
        }
        box.removeAllViews(); box.addView(col)
        seen = RadioService.state.value.chats
        load()
        return this
    }

    private fun say(t: String?) { told.text = t ?: ""; told.visibility = if (t == null) View.GONE else View.VISIBLE }
    private suspend fun <T> ask(f: (Relay.Who) -> T): T? = try {
        val who = Relay.Who(store.host, store.name, store.code, store.device, channel)
        withContext(Dispatchers.IO) { f(who) }.also { say(null) }
    } catch (e: CancellationException) { throw e } catch (e: Relay.Refused) { say(e.message); null } catch (e: Exception) { say("컴퓨터와 이어지지 않았어요. 잠깐 뒤에 다시 해 주세요"); null }

    private fun load() { scope.launch { val c = channel; ask { Relay.chats(it, after = lines.lastOrNull()?.id ?: 0) }?.let { if (c == channel) add(it, true) } } }
    private fun older() {
        val first = lines.firstOrNull()?.id ?: return
        if (whole || busy) return
        busy = true
        scope.launch {
            try { ask { Relay.chats(it, before = first) }?.let { l -> if (l.isEmpty()) whole = true else { add(l, false); list.setSelection(l.size) } } } finally { busy = false }
        }
    }
    private fun add(l: List<Relay.Line>, end: Boolean) {
        if (l.isNotEmpty()) lines = (lines + l).distinctBy { it.id }.sortedBy { it.id }
        none.visibility = if (lines.isEmpty()) View.VISIBLE else View.GONE
        rows.notifyDataSetChanged()
        if (end && l.isNotEmpty()) list.setSelection(lines.size - 1)
    }

    private fun text() {
        val t = write.text.toString().trim()
        if (t.isEmpty()) return
        write.setText("")
        scope.launch { val c = channel; val l = ask { Relay.chatText(it, t) }; if (l != null) { if (c == channel) add(listOf(l), true) } else if (write.text.isEmpty()) write.setText(t) }
    }

    private fun pick(type: String) {
        try { a.startActivityForResult(Intent(Intent.ACTION_GET_CONTENT).setType(type).addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true), PICK) }
        catch (_: ActivityNotFoundException) { say("고를 수 있는 앱이 없어요") }
    }

    /** 고른 것을 차례로 보낸다. 사진은 보기 좋은 크기로 줄이고, 찍은 곳 같은 숨은 정보도 빠진다 */
    fun picked(i: Intent?) {
        val all = i?.clipData?.let { c -> List(c.itemCount) { c.getItemAt(it).uri } } ?: listOfNotNull(i?.data)
        if (all.isEmpty()) return
        scope.launch {
            all.take(30).forEachIndexed { n, u ->
                say("보내는 중 ${n + 1} / ${minOf(all.size, 30)}")
                val got = runCatching { withContext(Dispatchers.IO) { ready(u) } }.getOrElse { if (it is CancellationException) throw it; null }
                if (got == null) { say("이 파일은 보낼 수 없어요. 30MB까지 보낼 수 있어요"); return@launch }
                val l = ask { Relay.chatFile(it, got.first, got.second, got.third) } ?: return@launch
                add(listOf(l), true)
            }
            if (all.size > 30) say("한 번에 30개까지 보내요. 나머지는 다시 골라 주세요")
        }
    }

    private fun ready(u: Uri): Triple<String, String, ByteArray>? {
        val type = a.contentResolver.getType(u) ?: "application/octet-stream"
        var name = "파일"; var size = 0L
        a.contentResolver.query(u, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { if (it.moveToFirst()) { name = it.getString(0) ?: name; size = it.getLong(1) } }
        if (type.startsWith("image/") && type != "image/gif") runCatching { shrink(u) }.getOrNull()?.let { return Triple(name.substringBeforeLast('.') + ".jpg", "image/jpeg", it) }
        if (size > MAX) return null
        val b = a.contentResolver.openInputStream(u)?.use { s -> val o = ByteArrayOutputStream(); val x = ByteArray(65536); while (true) { val n = s.read(x); if (n < 0) break; o.write(x, 0, n); if (o.size() > MAX) return null }; o.toByteArray() } ?: return null
        return if (b.isEmpty()) null else Triple(name, type, b)
    }

    private fun shrink(u: Uri): ByteArray {
        val b = if (Build.VERSION.SDK_INT >= 28) ImageDecoder.decodeBitmap(ImageDecoder.createSource(a.contentResolver, u)) { d, info, _ ->
            d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            val m = maxOf(info.size.width, info.size.height)
            if (m > SIDE) d.setTargetSize(maxOf(1, info.size.width * SIDE / m), maxOf(1, info.size.height * SIDE / m))
        } else error("그대로 보낸다")
        return ByteArrayOutputStream().also { b.compress(Bitmap.CompressFormat.JPEG, 85, it); b.recycle() }.toByteArray()
    }

    /** 받은 파일은 앱 안에 잠깐 둔다 */
    private fun spot(l: Relay.Line) = File(File(a.cacheDir, "chat").apply { mkdirs() }, "${l.id}-${l.file}")
    private suspend fun fetch(l: Relay.Line): File? = one.withLock {
        val f = spot(l)
        if (f.length() == l.size) return f
        ask { Relay.chatGet(it, l.id, f) }
    }

    private fun thumb(l: Relay.Line) {
        if (!asked.add(l.id)) return
        scope.launch {
            val f = fetch(l) ?: run { asked.remove(l.id); return@launch }
            val b = withContext(Dispatchers.IO) { runCatching {
                val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeFile(f.path, o)
                BitmapFactory.decodeFile(f.path, BitmapFactory.Options().apply { inSampleSize = Integer.highestOneBit(maxOf(1, maxOf(o.outWidth, o.outHeight) / dp(240))) })
            }.getOrNull() } ?: return@launch
            small.put(l.id, b)
            asked.remove(l.id)
            rows.notifyDataSetChanged()
        }
    }

    /** 사진은 크게 보고, 파일은 다른 앱으로 연다. 둘 다 휴대폰에 저장할 수 있다 */
    private fun show(l: Relay.Line) { scope.launch {
        val f = fetch(l) ?: return@launch
        val pic = if (l.image) withContext(Dispatchers.IO) { runCatching { BitmapFactory.decodeFile(f.path) }.getOrNull() } else null
        val d = AlertDialog.Builder(a)
        if (pic != null) d.setView(ImageView(a).apply { setImageBitmap(pic); adjustViewBounds = true; contentDescription = "${l.name}님이 보낸 사진" })
            .setPositiveButton("공유") { _, _ -> share(l, f) }.setNeutralButton("저장") { _, _ -> keep(l, f) }.setNegativeButton("닫기", null)
        else d.setTitle("${l.file} (${size(l.size)})").setItems(arrayOf("열기", "휴대폰에 저장", "공유")) { _, i -> when (i) { 0 -> view(l, f); 1 -> keep(l, f); else -> share(l, f) } }.setNegativeButton("닫기", null)
        d.show()
    } }

    private fun mime(l: Relay.Line) = MimeTypeMap.getSingleton().getMimeTypeFromExtension(l.file.substringAfterLast('.', "").lowercase()) ?: "application/octet-stream"
    private fun view(l: Relay.Line, f: File) {
        // 앱 설치 파일은 여기서 바로 열지 않는다
        if (l.file.endsWith(".apk", true)) return say("앱 설치 파일은 여기서 열 수 없어요")
        runCatching { a.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(FileProvider.getUriForFile(a, "${a.packageName}.files", f), mime(l)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)) }.onFailure { say("이 파일을 열 수 있는 앱이 없어요") }
    }

    /** 카카오톡, 문자 같은 다른 앱으로 보낸다 */
    private fun share(l: Relay.Line, f: File? = null) {
        val i = Intent(Intent.ACTION_SEND)
        if (f == null) i.setType("text/plain").putExtra(Intent.EXTRA_TEXT, l.text)
        else { val u = FileProvider.getUriForFile(a, "${a.packageName}.files", f); i.setType(mime(l)).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).clipData = android.content.ClipData.newRawUri("", u) }
        runCatching { a.startActivity(Intent.createChooser(i, "보낼 앱을 골라 주세요")) }.onFailure { say("보낼 수 있는 앱이 없어요") }
    }

    /** 글을 꾹 누르면 복사하거나 다른 앱으로 보낸다 */
    private fun more(l: Relay.Line) {
        if (l.file.isNotEmpty()) return show(l)
        AlertDialog.Builder(a).setItems(arrayOf("복사", "공유")) { _, i -> if (i == 1) share(l) else { a.getSystemService(android.content.ClipboardManager::class.java).setPrimaryClip(android.content.ClipData.newPlainText("채팅", l.text)); say("복사했어요") } }.show()
    }

    private fun keep(l: Relay.Line, f: File) { scope.launch {
        val ok = withContext(Dispatchers.IO) { runCatching {
            if (Build.VERSION.SDK_INT >= 29) {
                // 사진은 갤러리의 ON-지기 앨범에, 다른 파일은 다운로드에 넣는다
                val to = if (l.image) MediaStore.Images.Media.EXTERNAL_CONTENT_URI else MediaStore.Downloads.EXTERNAL_CONTENT_URI
                val u = a.contentResolver.insert(to, ContentValues().apply { put(MediaStore.MediaColumns.DISPLAY_NAME, l.file); put(MediaStore.MediaColumns.MIME_TYPE, mime(l)); if (l.image) put(MediaStore.MediaColumns.RELATIVE_PATH, "Pictures/ON-지기") })!!
                a.contentResolver.openOutputStream(u)!!.use { o -> f.inputStream().use { it.copyTo(o) } }
            } else error("옛 휴대폰")
        }.isSuccess }
        if (ok) Toast.makeText(a, if (l.image) "갤러리의 ON-지기 앨범에 저장했어요" else "내 파일 → 다운로드에 저장했어요", Toast.LENGTH_LONG).show() else view(l, f)
    } }

    private fun size(n: Long) = if (n >= 1 shl 20) "%.1fMB".format(n / 1048576.0) else "${maxOf(1, n / 1024)}KB"

    private val rows = object : BaseAdapter() {
        override fun getCount() = lines.size
        override fun getItem(i: Int) = lines[i]
        override fun getItemId(i: Int) = lines[i].id
        override fun getView(i: Int, v: View?, p: ViewGroup): View {
            val l = lines[i]; val mine = l.who == me
            val card = LinearLayout(a).apply { orientation = LinearLayout.VERTICAL; background = round(if (mine) 0xFFDDE6FF.toInt() else 0xFFFFFFFF.toInt()); setPadding(dp(14), dp(10), dp(14), dp(10)) }
            val newDay = i == 0 || DAY.format(lines[i - 1].id) != DAY.format(l.id)
            card.addView(words("${if (mine) "나" else l.name}${if (l.boss && !mine) " · 총괄" else ""}  ${HM.format(l.id)}", 14f, GRAY))
            when {
                l.file.isEmpty() -> card.addView(words(l.text, 18f))
                l.image -> {
                    val b = small.get(l.id)
                    if (b == null) { card.addView(words("사진 받는 중", 16f, GRAY).apply { gravity = Gravity.CENTER; minHeight = dp(160) }, LinearLayout.LayoutParams(dp(220), WRAP_CONTENT)); thumb(l) }
                    else card.addView(ImageView(a).apply { setImageBitmap(b); adjustViewBounds = true; maxHeight = dp(260); contentDescription = "사진. 누르면 크게 보여요" }, LinearLayout.LayoutParams(dp(220), WRAP_CONTENT).apply { topMargin = dp(4) })
                }
                else -> { card.addView(words(l.file, 18f, BLUE, true)); card.addView(words("파일 ${size(l.size)} · 누르면 열려요", 14f, GRAY)) }
            }
            return LinearLayout(a).apply {
                orientation = LinearLayout.VERTICAL
                descendantFocusability = ViewGroup.FOCUS_BLOCK_DESCENDANTS
                if (newDay) addView(words(DAY.format(l.id), 14f, GRAY).apply { gravity = Gravity.CENTER; setPadding(0, dp(6), 0, dp(6)) }, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
                addView(card, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { gravity = if (mine) Gravity.END else Gravity.START; if (mine) marginStart = dp(48) else marginEnd = dp(48) })
            }
        }
    }

    override fun draw(s: RadioService.State) {
        ptt.text = if (s.talking) "말하는 중" else s.speaker?.let { "$it\n말하는 중" } ?: "PTT"
        ptt.background = round(if (s.talking) 0xFFDB470B.toInt() else if (s.linked) BLUE else 0xFF9AA5C4.toInt())
        knob.text = if (s.linked) "채널 %02d".format(s.channel) else "연결하는 중"
        if (s.channel != channel) { channel = s.channel; lines = emptyList(); whole = false; add(emptyList(), false); load() }
        if (s.chats != seen) { seen = s.chats; RadioService.chatRead(); load() }
    }

    override fun close() {
        a.getSystemService(android.view.inputmethod.InputMethodManager::class.java).hideSoftInputFromWindow(box.windowToken, 0)
        RadioService.chatRead(); back()
    }

    companion object {
        const val PICK = 71
        private const val MAX = 30 * 1024 * 1024
        private const val SIDE = 1600
        private val HM get() = SimpleDateFormat("HH:mm", Locale.KOREA)
        private val DAY get() = SimpleDateFormat("M월 d일 EEEE", Locale.KOREA)
        private const val NAVY = 0xFF13204B.toInt(); private const val BLUE = 0xFF1B4FD8.toInt(); private const val GRAY = 0xFF56607E.toInt(); private const val RED = 0xFFB3261E.toInt(); private const val SOFT = 0xFFE3E8F6.toInt()
    }
}
