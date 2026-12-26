package onjigi.ptt;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.util.*;

/** 켜고 끄고, 이어폰과 ON-지기가 이어졌는지 보여 준다. */
public class Main extends Activity {
  static final String AT = "https://dyh7602-sketch.github.io/K2-map/"; TextView big, info, list; Button sw; final Handler again = new Handler(Looper.getMainLooper());
  @Override public void onCreate(Bundle b) {
    super.onCreate(b); LinearLayout box = new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL); int p = dp(18); box.setPadding(p, p, p, p); box.addView(text("ON-지기 PTT 3", 25, 0xff10204a, true));
    big = text("", 23, 0xffffffff, true); big.setGravity(Gravity.CENTER); big.setPadding(p, dp(28), p, dp(28)); LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2); lp.setMargins(0, dp(12), 0, dp(12)); box.addView(big, lp); info = text("", 17, 0xff222b45, false); box.addView(info);
    box.addView(button("관리자 앱 열기", 0xff1d4ed8, v -> go("staff/?live&k2&ptt"))); box.addView(button("근무자 앱 열기", 0xff0b7a4b, v -> go("staff/?home&ptt"))); sw = button("", 0xff475569, v -> { if (Ptt.on != null) stopService(new Intent(this, Ptt.class)); else start(); }); box.addView(sw);
    box.addView(text("기록", 18, 0xff10204a, true)); list = text("", 15, 0xff222b45, false); box.addView(list); box.addView(text("\n이 앱은 말을 듣거나 저장하지 않아요. 버튼을 눌렀다는 것만 이 휴대폰 안의 ON-지기에 알려요.", 13, 0xff5a6480, false));
    ScrollView s = new ScrollView(this); s.setFitsSystemWindows(true); s.addView(box); setContentView(s);
    List<String> ask = new ArrayList<>(); if (Build.VERSION.SDK_INT >= 31 && !has(Manifest.permission.BLUETOOTH_CONNECT)) ask.add(Manifest.permission.BLUETOOTH_CONNECT); if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS)) ask.add(Manifest.permission.POST_NOTIFICATIONS); if (ask.isEmpty()) start(); else requestPermissions(ask.toArray(new String[0]), 1);
  }
  boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) { start(); }
  void start() { if (Build.VERSION.SDK_INT >= 31 && !has(Manifest.permission.BLUETOOTH_CONNECT)) { draw(); return; } if (Ptt.on == null) startForegroundService(new Intent(this, Ptt.class)); }
  void go(String at) { Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(AT + at)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); try { startActivity(new Intent(i).setPackage("com.android.chrome")); } catch (ActivityNotFoundException e) { try { startActivity(i); } catch (ActivityNotFoundException x) { Toast.makeText(this, "크롬을 찾지 못했어요", Toast.LENGTH_LONG).show(); } } }
  void draw() {
    Ptt s = Ptt.on; boolean may = Build.VERSION.SDK_INT < 31 || has(Manifest.permission.BLUETOOTH_CONNECT); String n = s == null ? "" : s.names(); boolean web = s != null && s.link != null && !s.link.peers.isEmpty();
    if (!may) paint("[근처 기기]를 허용해 주세요", 0xffb42318); else if (s == null) paint("꺼져 있어요", 0xff475569); else if (n.isEmpty()) paint("이어폰을 휴대폰에\n연결해 주세요", 0xffb45309); else if (s.due || s.lastPress > 0 && SystemClock.elapsedRealtime() - s.lastPress < 2500) paint("눌림!\n버튼이 잘 와요", 0xff0b7a4b); else if (!s.up) paint("버튼을 준비하는 중이에요…\n잠깐만 기다리세요", 0xff475569); else paint("준비됐어요!\n지금 PTT를 톡 눌러 보세요", 0xff10204a);
    info.setText((n.isEmpty() ? "✕ 이어폰: 없음" : "✓ 이어폰: " + n) + (web ? "\n✓ ON-지기: 이어짐" : "\n… ON-지기: 아직 안 이어짐") + (s != null && s.up ? "\n✓ 버튼: 기다리는 중" : "\n… 버튼: 준비 중") + "\nPTT 누른 횟수: " + Ptt.presses); sw.setText(s == null ? "PTT 켜기" : "PTT 끄기"); list.setText(Ptt.log.isEmpty() ? "아직 없어요" : String.join("\n", Ptt.log));
  }
  void paint(String t, int c) { GradientDrawable g = new GradientDrawable(); g.setColor(c); g.setCornerRadius(dp(22)); big.setBackground(g); big.setText(t); }
  int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
  TextView text(String t, int size, int color, boolean bold) { TextView v = new TextView(this); v.setText(t); v.setTextSize(size); v.setTextColor(color); if (bold) v.setTypeface(android.graphics.Typeface.DEFAULT_BOLD); return v; }
  Button button(String t, int c, View.OnClickListener f) { Button b = new Button(this); b.setText(t); b.setTextSize(18); b.setAllCaps(false); b.setTextColor(0xffffffff); GradientDrawable g = new GradientDrawable(); g.setColor(c); g.setCornerRadius(dp(16)); b.setBackground(g); b.setMinHeight(dp(56)); LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, -2); l.setMargins(0, dp(8), 0, dp(8)); b.setLayoutParams(l); b.setOnClickListener(f); return b; }
  @Override protected void onResume() { super.onResume(); Ptt.front = true; Ptt.changed = () -> runOnUiThread(this::draw); again.post(new Runnable() { public void run() { draw(); again.postDelayed(this, 1000); } }); }
  @Override protected void onPause() { super.onPause(); Ptt.front = false; Ptt.changed = null; again.removeCallbacksAndMessages(null); }
}
