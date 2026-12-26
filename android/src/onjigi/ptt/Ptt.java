package onjigi.ptt;

import android.Manifest;
import android.app.*;
import android.bluetooth.*;
import android.content.*;
import android.content.pm.*;
import android.media.*;
import android.media.session.*;
import android.os.*;
import android.view.KeyEvent;
import java.io.InputStream;
import java.text.SimpleDateFormat;
import java.util.*;

/** 이어폰 버튼을 기다렸다가 ON-지기에 '눌렀다'고 알린다. 말은 듣지 않는다(마이크 권한이 없다). */
public class Ptt extends Service implements Link.Heard {
  static Ptt on; static Runnable changed; static final List<String> log = new ArrayList<>(); static int presses;
  static final UUID SPP = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
  final Handler ui = new Handler(Looper.getMainLooper()); Link link; AudioManager am; BluetoothHeadset headset; BluetoothA2dp a2dp; MediaSession media; AudioTrack hush, line;
  final Set<String> tried = new HashSet<>(); final List<BluetoothSocket> socks = Collections.synchronizedList(new ArrayList<>());
  /** due: 눌렀고 이어폰 마이크가 켜지기를 기다린다 · wide: 이어폰 마이크를 열었다 */ boolean due, wide; long lastPress; String last = ""; static boolean front;

  @Override public IBinder onBind(Intent i) { return null; }
  @Override public int onStartCommand(Intent i, int f, int id) { if (i != null && "off".equals(i.getAction())) { stopSelf(); return START_NOT_STICKY; } return START_STICKY; }
  @Override public void onCreate() {
    super.onCreate(); on = this; am = getSystemService(AudioManager.class); NotificationManager nm = getSystemService(NotificationManager.class); nm.createNotificationChannel(new NotificationChannel("ptt", "PTT 버튼", NotificationManager.IMPORTANCE_LOW));
    Notification n = new Notification.Builder(this, "ptt").setSmallIcon(R.drawable.icon).setContentTitle("ON-지기 PTT 켜짐").setContentText("버튼을 기다려요. 말은 듣지 않아요").setOngoing(true).setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, Main.class), PendingIntent.FLAG_IMMUTABLE)).addAction(new Notification.Action.Builder(null, "끄기", PendingIntent.getService(this, 1, new Intent(this, Ptt.class).setAction("off"), PendingIntent.FLAG_IMMUTABLE)).build()).build();
    try { if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE); else startForeground(1, n); } catch (Exception e) { note("켜지 못했어요: 근처 기기 권한을 허용해 주세요"); stopSelf(); return; }
    IntentFilter f = new IntentFilter(); f.addAction(BluetoothHeadset.ACTION_CONNECTION_STATE_CHANGED); f.addAction(AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED); if (Build.VERSION.SDK_INT >= 33) registerReceiver(events, f, Context.RECEIVER_EXPORTED); else registerReceiver(events, f);
    link = new Link(this); link.open(); mediaOn(); BluetoothManager m = getSystemService(BluetoothManager.class); BluetoothAdapter a = m == null ? null : m.getAdapter();
    if (a != null && may()) { BluetoothProfile.ServiceListener l = new BluetoothProfile.ServiceListener() { public void onServiceConnected(int k, BluetoothProfile x) { if (k == BluetoothProfile.HEADSET) headset = (BluetoothHeadset) x; else a2dp = (BluetoothA2dp) x; look(); } public void onServiceDisconnected(int k) { if (k == BluetoothProfile.HEADSET) headset = null; else a2dp = null; } }; a.getProfileProxy(this, l, BluetoothProfile.HEADSET); a.getProfileProxy(this, l, BluetoothProfile.A2DP); }
    ui.post(tick); note("켜짐"); tell();
  }
  boolean may() { return Build.VERSION.SDK_INT < 31 || checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED; }
  List<BluetoothDevice> linked() { LinkedHashSet<BluetoothDevice> s = new LinkedHashSet<>(); try { if (headset != null) s.addAll(headset.getConnectedDevices()); if (a2dp != null) s.addAll(a2dp.getConnectedDevices()); } catch (SecurityException e) { /* 권한이 없다 */ } return new ArrayList<>(s); }
  boolean worn() { try { return headset != null && !headset.getConnectedDevices().isEmpty(); } catch (SecurityException e) { return false; } }
  String names() { StringBuilder t = new StringBuilder(); for (BluetoothDevice d : linked()) try { t.append(t.length() > 0 ? ", " : "").append(d.getName()); } catch (SecurityException e) { /* 이름을 모른다 */ } return t.toString(); }
  void look() { for (BluetoothDevice d : linked()) if (tried.add(d.getAddress())) spp(d); tell(); }
  boolean shown() { for (Link.Peer p : link.peers) if (p.shown) return true; return false; }
  boolean listening() { for (Link.Peer p : link.peers) if (p.shown && p.listening) return true; return false; }
  /** 진짜 전화가 오거나 통화 중이다 */ boolean phone() { int m = am.getMode(); return m == AudioManager.MODE_IN_CALL || m == AudioManager.MODE_RINGTONE; }

  // ---- 눌렀다: 진짜 버튼 신호만. 소리나 연결이 끊긴 것으로는 절대로 켜지 않는다 ----
  void press(String src) {
    long t = SystemClock.elapsedRealtime(); if (t - lastPress < 700 || due) return; lastPress = t; presses++; last = src; note("● " + src + (shown() ? " → ON-지기에 전함" : front ? " (시험)" : " (ON-지기 화면이 안 열려 있어요)")); buzz(); tell(); if (!shown()) return;
    /* 듣는 중이면 바로 끝낸다. 아니면 이어폰 마이크를 켜고 나서 알린다(늦어도 2초) */ if (listening()) { link.say("press"); return; } if (!worn() || phone()) { link.say("press"); return; } due = true; open(); ui.postDelayed(late, 2000);
  }
  final Runnable late = this::go; void go() { ui.removeCallbacks(late); if (!due) return; due = false; link.say("press"); ui.removeCallbacks(rest); ui.postDelayed(rest, 5000); }
  /** 말이 끝났거나 시작하지 않았으면 이어폰 마이크를 닫고 음악 소리로 되돌린다 */ final Runnable rest = () -> { if (!listening() && !due) close(); };
  // ON-지기가 보내는 말: show/hide 화면이 앞에 있는지, on/off 지금 듣는 중인지, ping
  @Override public void on(Link.Peer p, String t) { ui.post(() -> { switch (t) { case "show": p.shown = true; link.say(worn() ? "ready" : "noset"); break; case "hide": p.shown = p.listening = false; break; case "on": p.listening = true; ui.removeCallbacks(rest); break; case "off": if (p.listening) ui.postDelayed(rest, 700); p.listening = false; break; default: return; } check(); tell(); }); }
  @Override public void gone(Link.Peer p) { ui.post(() -> { ui.postDelayed(rest, 700); check(); tell(); }); }

  // ---- 휴대폰 옆면의 소리 버튼: ON-지기나 이 앱이 앞에 있을 때만 PTT가 된다 ----
  boolean keys; final Runnable tick = new Runnable() { public void run() { check(); ui.postDelayed(this, 1000); } };
  void check() {
    if (on != this || media == null) return; boolean w = (shown() || front) && !phone(); if (w == keys) return; keys = w;
    if (w) { media.setPlaybackToRemote(new VolumeProvider(VolumeProvider.VOLUME_CONTROL_RELATIVE, 10, 5) { boolean held; @Override public void onAdjustVolume(int d) { if (d == 0) { held = false; return; } if (held) return; held = true; ui.postDelayed(() -> held = false, 1500); ui.post(() -> press("휴대폰 소리 버튼")); } }); play(true); }
    else media.setPlaybackToLocal(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build()); tell();
  }

  // ---- 이어폰 마이크(통화 길): 말하는 동안에만 연다 ----
  void open() { try { wide = true; am.setMode(AudioManager.MODE_IN_COMMUNICATION); lineOn(true); am.startBluetoothSco(); am.setBluetoothScoOn(true); } catch (Exception e) { go(); } }
  void close() { if (!wide) return; wide = false; try { am.stopBluetoothSco(); am.setBluetoothScoOn(false); lineOn(false); if (!phone()) am.setMode(AudioManager.MODE_NORMAL); } catch (Exception e) { /* 이미 닫혔다 */ } }
  void sco(int st) { if (st == AudioManager.SCO_AUDIO_STATE_CONNECTED && due) go(); }
  void buzz() { try { Vibrator v = getSystemService(Vibrator.class); if (v != null) v.vibrate(VibrationEffect.createOneShot(70, VibrationEffect.DEFAULT_AMPLITUDE)); } catch (Exception e) { /* 진동이 없다 */ } }
  void play(boolean v) { try { if (hush != null) { if (v) hush.play(); else hush.pause(); } } catch (Exception e) { /* 없어도 된다 */ } }
  final BroadcastReceiver events = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { if (AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED.equals(i.getAction())) sco(i.getIntExtra(AudioManager.EXTRA_SCO_AUDIO_STATE, -1)); else { if (i.getIntExtra(BluetoothProfile.EXTRA_STATE, -1) == BluetoothProfile.STATE_DISCONNECTED) tried.clear(); ui.postDelayed(() -> { look(); check(); }, 900); } } };
  /** 통화용 소리 길을 조용히 붙들어 둔다. 안 그러면 휴대폰이 몇 초 뒤에 통화 상태를 거둔다 */
  void lineOn(boolean v) { try { if (!v) { if (line != null) line.pause(); return; } if (line == null) line = silent(AudioAttributes.USAGE_VOICE_COMMUNICATION, AudioAttributes.CONTENT_TYPE_SPEECH); line.play(); } catch (Exception e) { /* 없어도 된다 */ } }
  static AudioTrack silent(int use, int kind) { int n = 16000; AudioTrack a = new AudioTrack.Builder().setAudioAttributes(new AudioAttributes.Builder().setUsage(use).setContentType(kind).build()).setAudioFormat(new AudioFormat.Builder().setSampleRate(8000).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(n * 2).build(); a.write(new short[n], 0, n); a.setLoopPoints(0, n, -1); return a; }

  // ---- 다른 이어폰: 재생 버튼, 시리얼(+PTT=P) ----
  void mediaOn() {
    media = new MediaSession(this, "onjigi"); media.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
    media.setCallback(new MediaSession.Callback() { @Override public boolean onMediaButtonEvent(Intent i) { KeyEvent k = i.getParcelableExtra(Intent.EXTRA_KEY_EVENT); if (k != null && k.getAction() == KeyEvent.ACTION_DOWN && k.getRepeatCount() == 0) press("이어폰 " + KeyEvent.keyCodeToString(k.getKeyCode()).replace("KEYCODE_", "").replace("MEDIA_", "") + " 버튼"); return true; } }, ui);
    media.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP).setState(PlaybackState.STATE_PLAYING, 0, 1f).build()); media.setActive(true);
    try { hush = silent(AudioAttributes.USAGE_MEDIA, AudioAttributes.CONTENT_TYPE_MUSIC); hush.play(); } catch (Exception e) { /* 없어도 된다 */ }
  }
  /** 이어폰이 가진 길을 모두 적고, 음악·통화가 아닌 길(무전기용 단추가 쓰는 곳)은 하나씩 이어 본다 */
  void spp(BluetoothDevice d) { new Thread(() -> {
    LinkedHashSet<UUID> all = new LinkedHashSet<>(); StringBuilder t = new StringBuilder(); try { ParcelUuid[] u = d.getUuids(); if (u != null) for (ParcelUuid x : u) { String v = x.toString(); boolean std = v.endsWith("-0000-1000-8000-00805f9b34fb") && v.startsWith("0000"); t.append(' ').append(std ? v.substring(4, 8) : v.substring(0, 8)); if (!std || v.startsWith("00001101")) all.add(x.getUuid()); } } catch (SecurityException e) { return; } note("이어폰 기능:" + (t.length() == 0 ? " 모름" : t)); if (all.isEmpty()) all.add(SPP); int n = 0; for (UUID id : all) if (n++ < 4) talk(d, id);
  }).start(); }
  void talk(BluetoothDevice d, UUID id) { new Thread(() -> { BluetoothSocket s = null; try { s = d.createRfcommSocketToServiceRecord(id); socks.add(s); s.connect(); note("이어폰 단추 길 이어짐 " + id.toString().substring(0, 8)); InputStream in = s.getInputStream(); byte[] b = new byte[256]; int c; while ((c = in.read(b)) > 0) { String x = new String(b, 0, c, "US-ASCII").trim(); if (x.contains("PTT=P") || x.contains("PTTP")) ui.post(() -> press("이어폰 PTT")); else if (!x.contains("PTT=R") && !x.contains("PTTR")) note("모르는 신호: " + x.replaceAll("[^\\x20-\\x7E]", "?")); } } catch (Exception e) { try { if (s != null) s.close(); } catch (Exception x) { /* 이미 닫혔다 */ } } }).start(); }

  void note(String t) { ui.post(() -> { log.add(0, new SimpleDateFormat("HH:mm:ss", Locale.KOREA).format(new Date()) + "  " + t); while (log.size() > 40) log.remove(log.size() - 1); tell(); }); }
  static void tell() { if (changed != null) changed.run(); }
  @Override public void onDestroy() { super.onDestroy(); ui.removeCallbacksAndMessages(null); if (on == this) on = null; if (link != null) { link.shut(); close(); try { unregisterReceiver(events); } catch (Exception e) { /* 켜기 전이었다 */ } } for (BluetoothSocket s : new ArrayList<>(socks)) try { s.close(); } catch (Exception e) { /* 이미 닫혔다 */ } BluetoothManager m = getSystemService(BluetoothManager.class); if (m != null && m.getAdapter() != null) { if (headset != null) m.getAdapter().closeProfileProxy(BluetoothProfile.HEADSET, headset); if (a2dp != null) m.getAdapter().closeProfileProxy(BluetoothProfile.A2DP, a2dp); } if (media != null) media.release(); if (hush != null) hush.release(); if (line != null) line.release(); tell(); }
}
