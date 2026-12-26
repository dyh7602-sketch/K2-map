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
  /** want: 통화 길을 열어 두고 싶다 · up: 열렸다 · due: 버튼을 눌러서 닫혔다. 다시 열리면 알린다 */ boolean want, up, due; long askedAt, quiet, lastPress, rest; int fails; /** 앱 화면이 앞에 있으면 ON-지기 없이도 버튼을 시험한다 */ static boolean front; final ArrayDeque<Long> many = new ArrayDeque<>();

  @Override public IBinder onBind(Intent i) { return null; }
  @Override public int onStartCommand(Intent i, int f, int id) { if (i != null && "off".equals(i.getAction())) { stopSelf(); return START_NOT_STICKY; } return START_STICKY; }
  @Override public void onCreate() {
    super.onCreate(); on = this; am = getSystemService(AudioManager.class); NotificationManager nm = getSystemService(NotificationManager.class); nm.createNotificationChannel(new NotificationChannel("ptt", "PTT 버튼", NotificationManager.IMPORTANCE_LOW));
    Notification n = new Notification.Builder(this, "ptt").setSmallIcon(R.drawable.icon).setContentTitle("ON-지기 PTT 켜짐").setContentText("이어폰 버튼을 기다려요. 말은 듣지 않아요").setOngoing(true).setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, Main.class), PendingIntent.FLAG_IMMUTABLE)).addAction(new Notification.Action.Builder(null, "끄기", PendingIntent.getService(this, 1, new Intent(this, Ptt.class).setAction("off"), PendingIntent.FLAG_IMMUTABLE)).build()).build();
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

  // ---- 눌렀다 ----
  void press(String src) { long t = SystemClock.elapsedRealtime(); if (t - lastPress < 700 || t < rest) return; /* 버튼이 아닌데 길이 자꾸 끊기는 휴대폰: 안 누른 말이 나가지 않게 잠깐 쉰다 */ many.add(t); while (t - many.peek() > 20000) many.poll(); if (many.size() > 5) { many.clear(); rest = t + 15000; note("너무 자주 눌려서 15초 쉬어요. 이어폰을 확인해 주세요"); return; } lastPress = t; presses++; note("● " + src + (shown() ? " → ON-지기에 전함" : front ? " (시험)" : " (ON-지기 화면이 안 열려 있어요)")); link.say("press"); quiet = t + 1500; tell(); }
  // ON-지기가 보내는 말: show/hide 화면이 앞에 있는지, on/off 지금 듣는 중인지, ping
  @Override public void on(Link.Peer p, String t) { ui.post(() -> { switch (t) { case "show": p.shown = true; link.say(worn() ? "ready" : "noset"); break; case "hide": p.shown = p.listening = false; break; case "on": p.listening = true; quiet = SystemClock.elapsedRealtime() + 1500; break; case "off": p.listening = false; quiet = SystemClock.elapsedRealtime() + 1500; break; default: return; } check(); tell(); }); }
  @Override public void gone(Link.Peer p) { ui.post(() -> { check(); tell(); }); }

  // ---- 통화 길(SCO): 열어 두면 버튼을 누를 때 이어폰이 '끊기'를 보내서 닫힌다. 닫힌 까닭이 버튼일 때만 알린다 ----
  final Runnable tick = new Runnable() { public void run() { check(); ui.postDelayed(this, 1000); } };
  void check() {
    if (on != this || link == null) return; boolean w = (shown() || front) && worn() && !phone(); long t = SystemClock.elapsedRealtime();
    if (!w) { if (want) { want = up = due = false; fails = 0; quiet = t + 2000; close(); play(true); note(phone() ? "전화 중이라 쉬어요" : "버튼 기다리기 멈춤"); } return; } if (!want) { want = true; fails = 0; play(false); open(); return; }
    /* 열리지 않는다: 닫았다가 다시. 자꾸 안 되면 뜸하게 */ if (!up && t - askedAt > (fails > 4 ? 20000 : 4000)) { fails++; note("버튼 길을 열지 못함 (" + fails + "번째)"); close(); ui.postDelayed(() -> { if (want && !up) open(); }, 300); askedAt = t; }
  }
  void open() { askedAt = SystemClock.elapsedRealtime(); try { am.setMode(AudioManager.MODE_IN_COMMUNICATION); lineOn(true); am.startBluetoothSco(); am.setBluetoothScoOn(true); } catch (Exception e) { note("통화 길을 열지 못함"); } }
  void close() { try { am.stopBluetoothSco(); am.setBluetoothScoOn(false); lineOn(false); if (!phone()) am.setMode(AudioManager.MODE_NORMAL); } catch (Exception e) { /* 이미 닫혔다 */ } }
  void sco(int st) {
    if (!want) return; long t = SystemClock.elapsedRealtime();
    if (st == AudioManager.SCO_AUDIO_STATE_CONNECTED) { if (up) return; up = true; fails = 0; if (!due) note("버튼 기다리는 중"); ready(); quiet = t + 1200; tell(); }
    else if (st == AudioManager.SCO_AUDIO_STATE_DISCONNECTED && up) { up = false; boolean button = t > quiet; askedAt = t; /* 전화가 왔거나 이어폰이 멀어져서 끊긴 것은 버튼이 아니다 */ ui.postDelayed(() -> { if (!want || up) return; if (phone() || !worn()) { check(); return; } if (button) { /* 듣는 중이면 바로 끝낸다. 아니면 길이 다시 열린 뒤에 알려야 첫마디가 안 잘린다 */ if (listening()) press("PTT 버튼 (끝)"); else { due = true; buzz(); note("눌림을 잡았어요"); /* 길이 늦게 열려도 누른 것을 잃지 않는다 */ ui.postDelayed(late, 2600); } } /* 곧바로 열면 이어폰이 아직 끊는 중이라 실패한다 */ ui.postDelayed(() -> { if (want && !up) open(); }, 650); }, 250); tell(); }
  }
  final Runnable late = this::ready; void ready() { ui.removeCallbacks(late); if (!due) return; due = false; if (worn() && !phone()) press("PTT 버튼"); }
  void buzz() { try { Vibrator v = getSystemService(Vibrator.class); if (v != null) v.vibrate(VibrationEffect.createOneShot(70, VibrationEffect.DEFAULT_AMPLITUDE)); } catch (Exception e) { /* 진동이 없다 */ } }
  /** 버튼 길이 열려 있는 동안에는 음악 길을 쉰다. 시험 앱에서 된 것과 똑같이 */ void play(boolean v) { try { if (hush != null) { if (v) hush.play(); else hush.pause(); } } catch (Exception e) { /* 없어도 된다 */ } }
  final BroadcastReceiver events = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { if (AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED.equals(i.getAction())) sco(i.getIntExtra(AudioManager.EXTRA_SCO_AUDIO_STATE, -1)); else { if (i.getIntExtra(BluetoothProfile.EXTRA_STATE, -1) == BluetoothProfile.STATE_DISCONNECTED) { tried.clear(); due = false; } ui.postDelayed(() -> { look(); check(); }, 900); } } };
  /** 통화용 소리 길을 조용히 붙들어 둔다. 안 그러면 휴대폰이 몇 초 뒤에 통화 상태를 거둔다 */
  void lineOn(boolean v) { try { if (!v) { if (line != null) line.pause(); return; } if (line == null) line = silent(AudioAttributes.USAGE_VOICE_COMMUNICATION, AudioAttributes.CONTENT_TYPE_SPEECH); line.play(); } catch (Exception e) { /* 없어도 된다 */ } }
  static AudioTrack silent(int use, int kind) { int n = 16000; AudioTrack a = new AudioTrack.Builder().setAudioAttributes(new AudioAttributes.Builder().setUsage(use).setContentType(kind).build()).setAudioFormat(new AudioFormat.Builder().setSampleRate(8000).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(n * 2).build(); a.write(new short[n], 0, n); a.setLoopPoints(0, n, -1); return a; }

  // ---- 다른 이어폰: 재생 버튼, 시리얼(+PTT=P) ----
  void mediaOn() {
    media = new MediaSession(this, "onjigi"); media.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
    media.setCallback(new MediaSession.Callback() { @Override public boolean onMediaButtonEvent(Intent i) { KeyEvent k = i.getParcelableExtra(Intent.EXTRA_KEY_EVENT); if (k != null && k.getAction() == KeyEvent.ACTION_DOWN && k.getRepeatCount() == 0) press("재생·통화 버튼"); return true; } }, ui);
    media.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP).setState(PlaybackState.STATE_PLAYING, 0, 1f).build()); media.setActive(true);
    try { hush = silent(AudioAttributes.USAGE_MEDIA, AudioAttributes.CONTENT_TYPE_MUSIC); hush.play(); } catch (Exception e) { /* 없어도 된다 */ }
  }
  void spp(BluetoothDevice d) { new Thread(() -> { BluetoothSocket s = null; try { s = d.createRfcommSocketToServiceRecord(SPP); socks.add(s); s.connect(); note("무전기용 단추 연결됨"); InputStream in = s.getInputStream(); byte[] b = new byte[256]; int c; while ((c = in.read(b)) > 0) { String t = new String(b, 0, c, "US-ASCII"); /* 누를 때만. 떼는 것(R)은 무시한다 */ if (t.contains("PTT=P") || t.contains("PTTP")) ui.post(() -> press("무전기용 PTT")); } } catch (Exception e) { try { if (s != null) s.close(); } catch (Exception x) { /* 이미 닫혔다 */ } } }).start(); }

  void note(String t) { ui.post(() -> { log.add(0, new SimpleDateFormat("HH:mm:ss", Locale.KOREA).format(new Date()) + "  " + t); while (log.size() > 40) log.remove(log.size() - 1); tell(); }); }
  static void tell() { if (changed != null) changed.run(); }
  @Override public void onDestroy() { super.onDestroy(); want = false; ui.removeCallbacksAndMessages(null); if (on == this) on = null; if (link != null) { link.shut(); close(); try { unregisterReceiver(events); } catch (Exception e) { /* 켜기 전이었다 */ } } for (BluetoothSocket s : new ArrayList<>(socks)) try { s.close(); } catch (Exception e) { /* 이미 닫혔다 */ } BluetoothManager m = getSystemService(BluetoothManager.class); if (m != null && m.getAdapter() != null) { if (headset != null) m.getAdapter().closeProfileProxy(BluetoothProfile.HEADSET, headset); if (a2dp != null) m.getAdapter().closeProfileProxy(BluetoothProfile.A2DP, a2dp); } if (media != null) media.release(); if (hush != null) hush.release(); if (line != null) line.release(); tell(); }
}
