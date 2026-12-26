package onjigi.ptt;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;

/** 이 휴대폰 안에서만 듣는 작은 연결(웹소켓). ON-지기 화면에서 온 것만 받고, '눌렀다'는 말만 건넨다. */
class Link {
  static final int PORT = 47811, MAX = 8;
  static final Set<String> OK = new HashSet<>(Arrays.asList("https://dyh7602-sketch.github.io"));
  interface Heard { void on(Peer p, String text); void gone(Peer p); }
  class Peer { final Socket s; final OutputStream out; volatile boolean shown = false, listening = false; Peer(Socket s) throws IOException { this.s = s; out = s.getOutputStream(); } void close() { try { s.close(); } catch (IOException e) { /* 이미 닫혔다 */ } } }
  final Set<Peer> peers = ConcurrentHashMap.newKeySet(); final Heard heard; private final ExecutorService send = Executors.newSingleThreadExecutor(); private volatile ServerSocket server; private volatile boolean stop;
  Link(Heard h) { heard = h; }
  void open() { new Thread(() -> { while (!stop) try (ServerSocket s = new ServerSocket()) { s.setReuseAddress(true); s.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), PORT)); server = s; while (!stop) { Socket c = s.accept(); if (peers.size() >= MAX) { c.close(); continue; } Thread t = new Thread(() -> serve(c)); t.setDaemon(true); t.start(); } } catch (IOException e) { if (!stop) try { Thread.sleep(1500); } catch (InterruptedException x) { return; } } }).start(); }
  void shut() { stop = true; try { if (server != null) server.close(); } catch (IOException e) { /* 이미 닫혔다 */ } for (Peer p : peers) p.close(); send.shutdown(); }
  void say(String t) { byte[] b = t.getBytes(StandardCharsets.UTF_8), f = new byte[b.length + 2]; f[0] = (byte) 0x81; f[1] = (byte) b.length; System.arraycopy(b, 0, f, 2, b.length); for (Peer p : peers) if (p.shown) put(p, f); }
  private void put(Peer p, byte[] f) { try { send.execute(() -> { try { p.out.write(f); p.out.flush(); } catch (IOException e) { p.close(); } }); } catch (RejectedExecutionException e) { /* 끄는 중이다 */ } }
  private void serve(Socket c) {
    Peer p = null; try { c.setTcpNoDelay(true); c.setSoTimeout(6000); BufferedInputStream in = new BufferedInputStream(c.getInputStream()); Map<String, String> h = new HashMap<>(); String l = line(in); if (l == null || !l.startsWith("GET ")) return; for (int n = 0; (l = line(in)) != null && !l.isEmpty() && n < 60; n++) { int i = l.indexOf(':'); if (i > 0) h.put(l.substring(0, i).trim().toLowerCase(Locale.ROOT), l.substring(i + 1).trim()); }
      String key = h.get("sec-websocket-key"); /* 다른 웹사이트가 엿보지 못하게 */ if (key == null || !OK.contains(h.get("origin"))) { c.getOutputStream().write("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.US_ASCII)); return; }
      c.getOutputStream().write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept(key) + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII)); c.getOutputStream().flush(); p = new Peer(c); peers.add(p); c.setSoTimeout(40000); DataInputStream d = new DataInputStream(in);
      while (true) { int a = d.readUnsignedByte(), b = d.readUnsignedByte(), n = b & 127, op = a & 15; if ((b & 128) == 0 || n > 125) return; byte[] m = new byte[4], x = new byte[n]; d.readFully(m); d.readFully(x); for (int i = 0; i < n; i++) x[i] ^= m[i & 3]; if (op == 8) return; if (op == 9) { byte[] f = new byte[n + 2]; f[0] = (byte) 0x8A; f[1] = (byte) n; System.arraycopy(x, 0, f, 2, n); put(p, f); } else if (op == 1) heard.on(p, new String(x, StandardCharsets.UTF_8)); }
    } catch (Exception e) { /* 화면이 닫혔다 */ } finally { try { c.close(); } catch (IOException e) { /* 이미 닫혔다 */ } if (p != null) { peers.remove(p); heard.gone(p); } }
  }
  static String accept(String key) throws Exception { return Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-1").digest((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII))); }
  private static String line(InputStream in) throws IOException { StringBuilder s = new StringBuilder(); int c; while ((c = in.read()) >= 0 && s.length() < 4096) { if (c == '\n') return s.toString(); if (c != '\r') s.append((char) c); } return null; }
}
