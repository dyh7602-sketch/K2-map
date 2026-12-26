package onjigi.ptt;

import android.Manifest;
import android.app.Activity;
import android.bluetooth.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.media.*;
import android.media.session.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import android.graphics.drawable.GradientDrawable;
import java.io.InputStream;
import java.text.SimpleDateFormat;
import java.util.*;

/** 이어폰의 PTT 버튼이 어떤 길로든 신호를 보내는지 본다. 말은 듣지도 저장하지도 않고, 인터넷도 쓰지 않는다. */
public class Main extends Activity {
  static final UUID SPP = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB"), CCC = UUID.fromString("00002902-0000-1000-8000-00805F9B34FB");
  final Handler ui = new Handler(Looper.getMainLooper());
  final Map<String, Integer> seen = new LinkedHashMap<>();
  final List<String> log = new ArrayList<>();
  final List<BluetoothSocket> socks = Collections.synchronizedList(new ArrayList<>());
  final List<BluetoothGatt> gatts = new ArrayList<>();
  final Set<String> tried = new HashSet<>();
  TextView big, info, list; Button call, share; MediaSession media; AudioTrack hush; AudioManager am; BluetoothHeadset headset; BluetoothA2dp a2dp;
  boolean listening, calling, callUp, front; long quietUntil;

  @Override public void onCreate(Bundle b) {
    super.onCreate(b); am = getSystemService(AudioManager.class); getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); setVolumeControlStream(AudioManager.STREAM_MUSIC);
    LinearLayout box = new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL); int p = dp(18); box.setPadding(p, p, p, p);
    box.addView(text("이어폰 PTT 버튼 시험", 24, 0xff10204a, true));
    big = text("", 25, 0xffffffff, true); big.setGravity(Gravity.CENTER); big.setPadding(p, dp(34), p, dp(34)); LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2); lp.setMargins(0, dp(12), 0, dp(12)); box.addView(big, lp);
    info = text("", 16, 0xff222b45, false); box.addView(info);
    call = button("② 그래도 안 되면: 통화 모드로 시험", 0xff10204a, v -> { if (calling) endCall(); else startCall(); }); box.addView(call);
    share = button("③ 결과 보내기", 0xff0b7a4b, v -> share()); box.addView(share);
    box.addView(text("받은 신호", 18, 0xff10204a, true)); list = text("아직 없어요", 15, 0xff222b45, false); box.addView(list);
    box.addView(text("\n이 앱은 말을 듣거나 저장하지 않고, 인터넷도 쓰지 않아요.", 13, 0xff5a6480, false));
    ScrollView s = new ScrollView(this); s.setFitsSystemWindows(true); s.addView(box); setContentView(s); wait0();
    IntentFilter f = new IntentFilter(); f.addAction(BluetoothHeadset.ACTION_VENDOR_SPECIFIC_HEADSET_EVENT); f.addAction(BluetoothHeadset.ACTION_CONNECTION_STATE_CHANGED); f.addAction(BluetoothHeadset.ACTION_AUDIO_STATE_CHANGED); f.addAction(AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED);
    /* 회사 번호마다 따로 받는 신호라서, 흔한 회사를 모두 적는다 */ for (int c = 0; c < 1024; c++) f.addCategory(BluetoothHeadset.VENDOR_SPECIFIC_HEADSET_EVENT_COMPANY_ID_CATEGORY + "." + c);
    reg(f);
    IntentFilter g = new IntentFilter(); for (String a : new String[]{"android.intent.action.PTT.down", "android.intent.action.PTT.up", "android.intent.action.PTT_DOWN", "android.intent.action.PTT_UP", "android.intent.action.PTT"}) g.addAction(a); reg(g);
    if (Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[]{Manifest.permission.BLUETOOTH_CONNECT}, 1); else begin();
  }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) { begin(); }
  boolean may() { return Build.VERSION.SDK_INT < 31 || checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED; }
  void reg(IntentFilter f) { if (Build.VERSION.SDK_INT >= 33) registerReceiver(events, f, Context.RECEIVER_EXPORTED); else registerReceiver(events, f); }

  // ---- 버튼이 올 수 있는 길 ----
  void begin() {
    if (listening) return; listening = true; mediaOn(); BluetoothManager m = getSystemService(BluetoothManager.class); BluetoothAdapter a = m == null ? null : m.getAdapter();
    if (!may()) { info.setText("[근처 기기] 권한이 없어서 재생 버튼만 볼 수 있어요. 앱을 껐다 켜고 [허용]을 눌러 주세요."); return; }
    if (a == null || !a.isEnabled()) { info.setText("휴대폰의 블루투스가 꺼져 있어요. 켜고 이 앱을 다시 열어 주세요."); return; }
    BluetoothProfile.ServiceListener l = new BluetoothProfile.ServiceListener() {
      public void onServiceConnected(int k, BluetoothProfile x) { if (k == BluetoothProfile.HEADSET) headset = (BluetoothHeadset) x; else a2dp = (BluetoothA2dp) x; look(); }
      public void onServiceDisconnected(int k) { if (k == BluetoothProfile.HEADSET) headset = null; else a2dp = null; } };
    a.getProfileProxy(this, l, BluetoothProfile.HEADSET); a.getProfileProxy(this, l, BluetoothProfile.A2DP); look();
  }
  List<BluetoothDevice> linked() { LinkedHashSet<BluetoothDevice> s = new LinkedHashSet<>(); try { if (headset != null) s.addAll(headset.getConnectedDevices()); if (a2dp != null) s.addAll(a2dp.getConnectedDevices()); } catch (SecurityException e) { note("권한 없음"); } return new ArrayList<>(s); }
  void look() {
    if (!may()) return; List<BluetoothDevice> l = linked(); if (l.isEmpty()) { info.setText("연결된 이어폰: 없음\n휴대폰 설정 → 블루투스에서 이어폰을 연결해 주세요. (노트북에 붙어 있으면 노트북 블루투스를 꺼 주세요)"); return; }
    StringBuilder t = new StringBuilder("연결된 이어폰: "); for (BluetoothDevice d : l) { t.append(name(d)).append("  "); if (tried.add(d.getAddress())) { spp(d); ble(d); } } info.setText(t.toString().trim());
  }
  String name(BluetoothDevice d) { try { String n = d.getName(); return n == null ? "이름 없음" : n; } catch (SecurityException e) { return "이름 없음"; } }
  /** ① 재생·통화 버튼: 소리 없는 소리를 틀어 두면 이어폰의 버튼이 이 앱으로 온다 */
  void mediaOn() {
    media = new MediaSession(this, "onjigi"); media.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
    media.setCallback(new MediaSession.Callback() { @Override public boolean onMediaButtonEvent(Intent i) { KeyEvent k = i.getParcelableExtra(Intent.EXTRA_KEY_EVENT); if (k != null) key("미디어", k); return true; } }, ui);
    media.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS).setState(PlaybackState.STATE_PLAYING, 0, 1f).build()); media.setActive(true); hushOn();
  }
  void hushOn() {
    try { AudioAttributes at = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build(); am.requestAudioFocus(new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(at).setOnAudioFocusChangeListener(c -> { }).build());
      if (hush == null) { int n = 16000; hush = new AudioTrack.Builder().setAudioAttributes(at).setAudioFormat(new AudioFormat.Builder().setSampleRate(8000).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(n * 2).build(); hush.write(new short[n], 0, n); hush.setLoopPoints(0, n, -1); } hush.play();
    } catch (Exception e) { note("소리 준비 실패"); }
  }
  void key(String way, KeyEvent k) { if (k.getAction() == KeyEvent.ACTION_DOWN && k.getRepeatCount() > 0) return; boolean down = k.getAction() != KeyEvent.ACTION_UP; String n = KeyEvent.keyCodeToString(k.getKeyCode()).replace("KEYCODE_", ""); hit(way + " " + n + (down ? " 누름" : " 뗌"), down); }
  @Override public boolean dispatchKeyEvent(KeyEvent k) { if (k.getKeyCode() == KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(k); key("글쇠", k); return true; }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (Intent.ACTION_VOICE_COMMAND.equals(i.getAction())) hit("음성 비서 버튼", true); }

  /** ② 무전기용 단추가 많이 쓰는 길: 시리얼(SPP). +PTT=P / +PTT=R 같은 글이 온다 */
  void spp(BluetoothDevice d) {
    new Thread(() -> { for (int n = 0; n < 2 && !isDestroyed(); n++) { BluetoothSocket s = null; try { s = n == 0 ? d.createRfcommSocketToServiceRecord(SPP) : d.createInsecureRfcommSocketToServiceRecord(SPP); socks.add(s); s.connect(); note("직접 연결(SPP) 됨"); InputStream in = s.getInputStream(); byte[] b = new byte[256]; int c; while ((c = in.read(b)) > 0) hit("직접(SPP) " + show(b, c), true); return; } catch (Exception e) { try { if (s != null) s.close(); } catch (Exception x) { /* 이미 닫혔다 */ } } } note("직접 연결(SPP) 안 됨"); }).start();
  }
  /** ③ 저전력 블루투스: 알림을 보내는 칸을 모두 켜 본다. 이미 등록한 이어폰에만 한다 */
  void ble(BluetoothDevice d) {
    try { gatts.add(d.connectGatt(this, false, new BluetoothGattCallback() {
      final ArrayDeque<BluetoothGattCharacteristic> todo = new ArrayDeque<>();
      @Override public void onConnectionStateChange(BluetoothGatt g, int st, int now) { if (now == BluetoothProfile.STATE_CONNECTED) { note("저전력(BLE) 연결됨"); g.discoverServices(); } else if (st != 0) note("저전력(BLE) 안 됨"); }
      @Override public void onServicesDiscovered(BluetoothGatt g, int st) { for (BluetoothGattService s : g.getServices()) for (BluetoothGattCharacteristic c : s.getCharacteristics()) if ((c.getProperties() & (BluetoothGattCharacteristic.PROPERTY_NOTIFY | BluetoothGattCharacteristic.PROPERTY_INDICATE)) != 0) todo.add(c); note("저전력(BLE) 신호 칸 " + todo.size() + "개"); next(g); }
      void next(BluetoothGatt g) { BluetoothGattCharacteristic c = todo.poll(); if (c == null) return; g.setCharacteristicNotification(c, true); BluetoothGattDescriptor x = c.getDescriptor(CCC); if (x == null) { next(g); return; } x.setValue((c.getProperties() & BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0 ? BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE : BluetoothGattDescriptor.ENABLE_INDICATION_VALUE); if (!g.writeDescriptor(x)) next(g); }
      @Override public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor x, int st) { next(g); }
      @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) { byte[] v = c.getValue(); String id = c.getUuid().toString().substring(4, 8); /* 배터리 알림은 버튼이 아니다 */ if (id.equals("2a19") || v == null) return; hit("저전력(BLE) " + id + " " + show(v, v.length), true); }
    }, BluetoothDevice.TRANSPORT_LE)); } catch (Exception e) { note("저전력(BLE) 안 됨"); }
  }
  static String show(byte[] b, int n) { StringBuilder t = new StringBuilder(), x = new StringBuilder(); boolean plain = true; for (int i = 0; i < Math.min(n, 24); i++) { int c = b[i] & 255; if (c >= 32 && c < 127) t.append((char) c); else if (c != 13 && c != 10 && c != 0) plain = false; x.append(String.format("%02X ", c)); } return plain && t.length() > 0 ? t.toString() : x.toString().trim(); }
  /** ④ 통화용 신호: 회사별 신호, 통화 소리가 켜지고 꺼지는 것 */
  final BroadcastReceiver events = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
    String a = String.valueOf(i.getAction()); if (a.equals(BluetoothHeadset.ACTION_VENDOR_SPECIFIC_HEADSET_EVENT)) { Object[] r = (Object[]) i.getSerializableExtra(BluetoothHeadset.EXTRA_VENDOR_SPECIFIC_HEADSET_EVENT_ARGS); String s = i.getStringExtra(BluetoothHeadset.EXTRA_VENDOR_SPECIFIC_HEADSET_EVENT_CMD) + " " + Arrays.toString(r); /* 배터리 알림은 버튼이 아니다 */ if (s.contains("IPHONEACCEV") || s.contains("BATTERY") || s.contains("XAPL")) return; hit("이어폰 회사 신호 " + s, true); }
    else if (a.equals(BluetoothHeadset.ACTION_CONNECTION_STATE_CHANGED)) { int st = i.getIntExtra(BluetoothProfile.EXTRA_STATE, -1); if (st == BluetoothProfile.STATE_DISCONNECTED) tried.clear(); ui.postDelayed(() -> look(), 900); }
    else if (a.equals(AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED)) sco(i.getIntExtra(AudioManager.EXTRA_SCO_AUDIO_STATE, -1));
    else if (a.contains("PTT")) hit("휴대폰 PTT 신호 " + a.substring(a.lastIndexOf('.') + 1), true); } };
  /** 통화 모드: 이어폰과 통화 길을 열어 둔다. 이때 버튼을 누르면 이어폰이 '끊기'를 보내서 길이 닫힌다 */
  void startCall() { if (linked().isEmpty()) { look(); return; } calling = true; callUp = false; if (hush != null) hush.pause(); am.setMode(AudioManager.MODE_IN_COMMUNICATION); try { am.startBluetoothSco(); am.setBluetoothScoOn(true); } catch (Exception e) { note("통화 모드 안 됨"); } call.setText("통화 모드 그만두기"); paint("통화 모드를 여는 중이에요…", 0xff475569); ui.postDelayed(() -> { if (calling && !callUp) { note("통화 모드가 안 열림"); endCall(); paint("통화 모드가 열리지 않았어요.\n[결과 보내기]를 눌러 주세요", 0xffb42318); } }, 9000); }
  void sco(int st) { if (!calling) return; if (st == AudioManager.SCO_AUDIO_STATE_CONNECTED) { callUp = true; note("통화 모드 열림"); quietUntil = SystemClock.elapsedRealtime() + 1200; paint("통화 모드예요.\nPTT를 톡 눌러 보세요", 0xff10204a); } else if (st == AudioManager.SCO_AUDIO_STATE_DISCONNECTED && callUp) { callUp = false; if (SystemClock.elapsedRealtime() > quietUntil) hit("통화 끊기 버튼", true); ui.postDelayed(() -> { if (calling) try { am.startBluetoothSco(); } catch (Exception e) { endCall(); } }, 900); } }
  void endCall() { calling = callUp = false; try { am.stopBluetoothSco(); am.setBluetoothScoOn(false); } catch (Exception e) { /* 이미 닫혔다 */ } am.setMode(AudioManager.MODE_NORMAL); call.setText("② 그래도 안 되면: 통화 모드로 시험"); if (front) { hushOn(); wait0(); } }

  // ---- 화면 ----
  void hit(String t, boolean down) { ui.post(() -> { if (isDestroyed()) return; seen.merge(t, 1, Integer::sum); add("● " + t); if (down) { paint("눌림!\n" + t, 0xff0b7a4b); ui.removeCallbacks(back); ui.postDelayed(back, 2500); } }); }
  final Runnable back = this::wait0;
  void note(String t) { ui.post(() -> add(t)); }
  void add(String t) { log.add(0, new SimpleDateFormat("HH:mm:ss", Locale.KOREA).format(new Date()) + "  " + t); while (log.size() > 60) log.remove(log.size() - 1); list.setText(String.join("\n", log)); }
  void wait0() { paint(calling ? "통화 모드예요.\nPTT를 톡 눌러 보세요" : seen.isEmpty() ? "① 이어폰의 PTT 버튼을\n톡 눌러 보세요" : "신호가 와요!\n다른 버튼도 눌러 보세요", seen.isEmpty() || calling ? 0xff10204a : 0xff0b7a4b); }
  void paint(String t, int c) { GradientDrawable g = new GradientDrawable(); g.setColor(c); g.setCornerRadius(dp(22)); big.setBackground(g); big.setText(t); }
  void share() {
    StringBuilder t = new StringBuilder("ON-지기 버튼 시험 결과\n휴대폰: " + Build.MANUFACTURER + " " + Build.MODEL + " · 안드로이드 " + Build.VERSION.RELEASE + "\n"); if (may()) for (BluetoothDevice d : linked()) { t.append("이어폰: ").append(name(d)); try { ParcelUuid[] u = d.getUuids(); if (u != null) { t.append(" · 기능"); for (ParcelUuid x : u) t.append(' ').append(x.toString().startsWith("0000") ? x.toString().substring(4, 8) : x.toString()); } } catch (SecurityException e) { /* 이름만 */ } t.append('\n'); }
    t.append("받은 버튼 신호: ").append(seen.isEmpty() ? "없음" : ""); for (Map.Entry<String, Integer> e : seen.entrySet()) t.append("\n- ").append(e.getKey()).append(" × ").append(e.getValue()); t.append("\n\n기록\n").append(String.join("\n", log));
    startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t.toString()), "결과 보내기"));
  }
  int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
  TextView text(String t, int size, int color, boolean bold) { TextView v = new TextView(this); v.setText(t); v.setTextSize(size); v.setTextColor(color); if (bold) v.setTypeface(android.graphics.Typeface.DEFAULT_BOLD); return v; }
  Button button(String t, int c, View.OnClickListener f) { Button b = new Button(this); b.setText(t); b.setTextSize(17); b.setAllCaps(false); b.setTextColor(0xffffffff); b.setFocusable(false); GradientDrawable g = new GradientDrawable(); g.setColor(c); g.setCornerRadius(dp(16)); b.setBackground(g); b.setMinHeight(dp(54)); LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, -2); l.setMargins(0, dp(8), 0, dp(8)); b.setLayoutParams(l); b.setOnClickListener(f); return b; }
  @Override protected void onResume() { super.onResume(); front = true; if (listening) { if (!calling) hushOn(); look(); } }
  @Override protected void onPause() { super.onPause(); front = false; if (calling) endCall(); if (hush != null) hush.pause(); }
  @Override protected void onDestroy() { super.onDestroy(); unregisterReceiver(events); ui.removeCallbacksAndMessages(null); for (BluetoothSocket s : new ArrayList<>(socks)) try { s.close(); } catch (Exception e) { /* 이미 닫혔다 */ } for (BluetoothGatt g : gatts) try { g.close(); } catch (Exception e) { /* 이미 닫혔다 */ } if (media != null) media.release(); if (hush != null) hush.release(); }
}
