import static java.nio.charset.StandardCharsets.UTF_8;

import com.sun.net.httpserver.*;
import java.awt.Desktop;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.KeyStore;
import java.sql.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import javax.net.ssl.*;
import org.postgresql.util.PSQLException;

public class Servis {

  static final java.util.concurrent.atomic.AtomicLong revision = new java.util.concurrent.atomic.AtomicLong();
  static final Map<String, String> types = Map.of(
    "html",
    "text/html; charset=utf-8",
    "css",
    "text/css; charset=utf-8",
    "js",
    "text/javascript; charset=utf-8",
    "jpg",
    "image/jpeg",
    "ttf",
    "font/ttf",
    "svg",
    "image/svg+xml"
  );
  static final Map<String, byte[]> assets = new HashMap<>();
  static final Map<String, Session> sessions = new ConcurrentHashMap<>();
  static final Map<String, ArrayDeque<Long>> failures = new HashMap<>();
  static String host, cookie, origin;
  static boolean tls;

  // Varsayılan kurulum yalnızca bu bilgisayarda dinler. Ağ seçeneği sertifikasız başlamaz.
  static HttpServer listen(String ip, int port) throws Exception {
    InetSocketAddress address = new InetSocketAddress(ip, port);
    if (!tls) return HttpServer.create(address, 32);
    if (
      !ip.matches("[0-9.]{7,15}") ||
      address.isUnresolved() ||
      !(address.getAddress().isLoopbackAddress() || address.getAddress().isSiteLocalAddress())
    ) throw new IOException("Yalnizca yerel bir IPv4 adresi kabul edilir.");
    String path = System.getenv("PISTON_TLS_STORE");
    if (path == null || path.isBlank()) throw new IOException("PISTON_TLS_STORE eksik.");
    char[] key = System.getenv("PISTON_TLS_PASSWORD") != null
      ? System.getenv("PISTON_TLS_PASSWORD").toCharArray()
      : System.console().readPassword("Sertifika parolasi ");
    try (InputStream in = Files.newInputStream(Path.of(path))) {
      KeyStore store = KeyStore.getInstance("PKCS12");
      store.load(in, key);
      KeyManagerFactory factory = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
      factory.init(store, key);
      SSLContext ssl = SSLContext.getInstance("TLS");
      ssl.init(factory.getKeyManagers(), null, null);
      HttpsServer https = HttpsServer.create(address, 32);
      https.setHttpsConfigurator(new HttpsConfigurator(ssl));
      return https;
    } finally {
      Arrays.fill(key, '\0');
    }
  }

  record Session(int id, long until) {}

  static String quote(String s) {
    if (s == null) return "null";
    StringBuilder b = new StringBuilder("\"");
    for (char ch : s.toCharArray()) {
      if (ch == '\\' || ch == '"') b.append('\\').append(ch);
      else if (ch < 32) b.append(' ');
      else b.append(ch);
    }
    return b.append('"').toString();
  }

  public static void main(String[] args) throws Exception {
    boolean demo = !Arrays.asList(args).contains("--live");
    int port = demo ? 8788 : 8789;
    cookie = demo ? "piston_demo" : "piston_live";
    tls = !demo && Arrays.asList(args).contains("--lan");
    String ip = tls ? System.getenv("PISTON_LAN_IP") : "127.0.0.1";
    if (ip == null || ip.isBlank()) throw new IOException("PISTON_LAN_IP eksik.");
    host = ip + ":" + port;
    origin = (tls ? "https://" : "http://") + host;
    String url = origin + "/";
    HttpServer server;
    try {
      server = listen(ip, port);
    } catch (BindException e) {
      System.err.println("Port kullanimda. Piston zaten aciksa bu adrese gidin  " + url);
      System.exit(1);
      return;
    }
    System.out.println("PISTON   /   " + (demo ? "DEMO" : "ISLETME"));
    try {
      Db.configure(demo);
      if (tls) try (Connection c = Db.open()) {
        if (
          Db.one(c, "select 1 from hesap where rol='admin' and aktif limit 1") == null
        ) throw new IOException("Once ISLETME.bat ile yerel yonetici hesabi olusturun.");
      }
      for (String file : List.of(
        "index.html",
        "app.css",
        "app.js",
        "icons.js",
        "garaj.jpg",
        "Inter_400Regular.ttf",
        "Inter_700Bold.ttf",
        "mark.svg"
      ))
        assets.put("/" + file, Files.readAllBytes(Path.of("public", file)));
    } catch (Exception e) {
      System.err.println(e.getMessage());
      System.exit(1);
      return;
    }
    server.createContext("/", Servis::handle);
    server.setExecutor(Executors.newFixedThreadPool(8));
    server.start();
    Runtime.getRuntime().addShutdownHook(new Thread(() -> server.stop(1)));
    System.out.println(
      "Hazir   " + url + "    PostgreSQL / " + Db.database + "\nBu pencereyi acik tutun. Cikis icin Ctrl+C."
    );
    try {
      if (Desktop.isDesktopSupported()) Desktop.getDesktop().browse(URI.create(url));
    } catch (Exception ignored) {}
  }

  static void send(HttpExchange x, int status, String type, byte[] data) throws IOException {
    x.getResponseHeaders().set("Content-Type", type);
    x.sendResponseHeaders(status, data.length);
    x.getResponseBody().write(data);
  }

  static void json(HttpExchange x, int status, String value) throws IOException {
    send(x, status, "application/json; charset=utf-8", value.getBytes(UTF_8));
  }

  static void error(HttpExchange x, int status, String msg) throws IOException {
    json(x, status, "{\"hata\":" + quote(msg) + "}");
  }

  static void handle(HttpExchange x) throws IOException {
    try {
      Headers h = x.getResponseHeaders();
      h.set("X-Content-Type-Options", "nosniff");
      h.set("Referrer-Policy", "no-referrer");
      h.set(
        "Content-Security-Policy",
        "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
      );
      h.set("Cache-Control", "no-store");
      String path = x.getRequestURI().getPath();
      if (!host.equals(x.getRequestHeaders().getFirst("Host"))) {
        error(x, 403, "Yerel adresi kullanın.");
        return;
      }
      if (path.equals("/")) path = "/index.html";
      if (assets.containsKey(path) && x.getRequestMethod().equals("GET")) {
        if (path.endsWith(".jpg") || path.endsWith(".ttf")) h.set("Cache-Control", "private, max-age=86400");
        send(x, 200, types.get(path.substring(path.lastIndexOf('.') + 1)), assets.get(path));
        return;
      }
      if (!path.equals("/api")) {
        error(x, 404, "Sayfa bulunamadı.");
        return;
      }
      if (
        !x.getRequestMethod().equals("POST") ||
        !origin.equals(x.getRequestHeaders().getFirst("Origin")) ||
        !"1".equals(x.getRequestHeaders().getFirst("X-Piston"))
      ) {
        error(x, 403, "İstek kabul edilmedi.");
        return;
      }
      byte[] body = x.getRequestBody().readNBytes(32769);
      if (body.length > 32768) {
        error(x, 413, "Form çok uzun.");
        return;
      }
      Map<String, String> values = new HashMap<>();
      for (String pair : new String(body, UTF_8).split("&")) {
        String[] parts = pair.split("=", 2);
        if (parts.length == 2) values.put(
          URLDecoder.decode(parts[0], UTF_8),
          URLDecoder.decode(parts[1], UTF_8)
        );
      }
      String key = "";
      for (String pair : x.getRequestHeaders().getOrDefault("Cookie", List.of("")))
        for (String item : pair.split(";"))
          if (item.trim().startsWith(cookie + "=")) key = item.trim().substring(cookie.length() + 1);
      String op = values.getOrDefault("op", "");
      if (op.equals("kontrol")) {
        Session seen = sessions.get(key);
        if (
          seen == null ||
          seen.until < System.currentTimeMillis() ||
          !Integer.toString(seen.id).equals(values.get("oturum"))
        ) {
          error(x, 401, "Oturum sona erdi. Yeniden giriş yapın.");
          return;
        }
        json(x, 200, "{\"sira\":" + revision.get() + "}");
        return;
      }
      String out;
      try (Connection c = Db.open()) {
        c.setAutoCommit(false);
        try {
          out = route(c, x, key, values);
          c.commit();
          if (
            Set.of(
              "islem",
              "randevu",
              "musteri",
              "arac",
              "parca",
              "stok",
              "kabul",
              "sil",
              "isletme",
              "hesap",
              "yetki"
            ).contains(op)
          ) revision.incrementAndGet();
        } catch (Exception ex) {
          c.rollback();
          throw ex;
        }
      }
      json(x, 200, out);
    } catch (SecurityException e) {
      error(x, 401, e.getMessage());
    } catch (IllegalArgumentException | DateTimeException e) {
      error(
        x,
        400,
        e instanceof NumberFormatException || e instanceof DateTimeException
          ? "Sayı veya tarih biçimini kontrol edin."
          : e.getMessage()
      );
    } catch (SQLException e) {
      String msg = switch (String.valueOf(e.getSQLState())) {
        case "P0001" -> e instanceof PSQLException p && p.getServerErrorMessage() != null
          ? p.getServerErrorMessage().getMessage()
          : "İşlem reddedildi.";
        case "23505" -> duplicate(e);
        case "23503" -> "Bu kayıt başka işlemlere bağlı. Geçmişin korunması için silinemiyor.";
        case
          "23514",
          "22001",
          "22003",
          "23502",
          "22008" -> "Alan uzunluklarını, telefon, tarih ve sayı sınırlarını kontrol edin.";
        case "55P03", "40P01", "40001" -> "Kayıt başka bir işlemde. Birkaç saniye sonra tekrar deneyin.";
        case "08001", "08006" -> "PostgreSQL bağlantısı kurulamadı. Servisi kontrol edin.";
        default -> {
          System.err.println("SQL " + e.getSQLState() + " " + e.getMessage());
          yield "Veri işlemi tamamlanamadı. Hata kodu " + e.getSQLState();
        }
      };
      error(x, 409, msg);
    } catch (Exception e) {
      e.printStackTrace();
      error(x, 500, "İşlem tamamlanamadı. Lütfen tekrar deneyin.");
    } finally {
      x.close();
    }
  }

  static String duplicate(SQLException ex) {
    String k = ex instanceof PSQLException p && p.getServerErrorMessage() != null
      ? p.getServerErrorMessage().getConstraint()
      : null;
    return switch (String.valueOf(k)) {
      case "arac_plaka_key" -> "Bu plaka zaten kayıtlı. Listeden mevcut aracı seçin.";
      case "musteri_tel_key" -> "Bu numara zaten kayıtlı. Mevcut müşteriyi seçin.";
      case "hesap_kullanici_key", "hesap_kisi_key" -> "Kullanıcı adı veya müşteri hesabı zaten kayıtlı.";
      case "parca_kod_key" -> "Bu stok kodu kullanımda.";
      case "tek_saat", "tek_talep" -> "Bu saatte bir randevu var. Başka saat seçin.";
      case "tek_acik_emir" -> "Bu aracın açık bir iş emri var. Önce o işi tamamlayın.";
      default -> "Kayıt zaten var.";
    };
  }

  static synchronized void limit(String name, boolean failed) {
    long t = System.currentTimeMillis();
    failures.values().removeIf(q -> q.isEmpty() || q.getLast() < t - 60000);
    var q = failures.computeIfAbsent(name, i -> new ArrayDeque<>());
    while (!q.isEmpty() && q.getFirst() < t - 60000) q.removeFirst();
    if (q.size() >= 8) throw new IllegalArgumentException("Çok fazla deneme. Bir dakika bekleyin.");
    if (failed) q.addLast(t);
  }

  static void expire(int uid) {
    sessions.values().removeIf(s -> s.id == uid);
  }

  static String route(Connection c, HttpExchange x, String key, Map<String, String> form) throws Exception {
    Api a = new Api(c, form);
    String op = a.get("op");
    long now = System.currentTimeMillis();
    sessions.values().removeIf(s -> s.until <= now);
    if (op.equals("cikis")) {
      sessions.remove(key);
      x.getResponseHeaders().add("Set-Cookie", cookie + "=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict");
      return "{}";
    }
    if (op.equals("ilk")) {
      Db.one(c, "select pg_advisory_xact_lock(88589237)");
      if (Db.demo || Db.one(c, "select 1 from hesap limit 1") != null) throw new IllegalArgumentException(
        "Kurulum tamamlanmış."
      );
      Db.run(c, "update isletme set ad=?", a.req("isletme"));
      Db.run(
        c,
        "insert into hesap(ad,kullanici,rol,parola) values(?,?,'admin',?)",
        a.req("ad"),
        a.username(),
        a.newPassword()
      );
      return "{}";
    }
    if (op.equals("giris")) {
      String name = a.username();
      limit(name, false);
      String stored = Db.one(c, "select parola from hesap where kullanici=? and aktif", name);
      if (stored == null || !Db.verify(form.getOrDefault("parola", ""), stored)) {
        limit(name, true);
        throw new IllegalArgumentException("Kullanıcı adı veya şifre doğru değil.");
      }
      String uid = Db.one(c, "select id from hesap where kullanici=? and aktif and parola=?", name, stored);
      if (uid == null) throw new IllegalArgumentException("Tekrar giriş yapın.");
      sessions.remove(key);
      key = Db.token();
      sessions.put(key, new Session(Integer.parseInt(uid), now + 3600000));
      x
        .getResponseHeaders()
        .add(
          "Set-Cookie",
          cookie + "=" + key + "; HttpOnly; SameSite=Strict; Path=/" + (tls ? "; Secure" : "")
        );
    }
    Session s = sessions.get(key);
    if (
      s != null && form.containsKey("oturum") && !form.get("oturum").equals(Integer.toString(s.id))
    ) throw new SecurityException("Başka bir hesap açılmış. Uygulamayı yenileyin.");
    if (s != null && a.identify(s.id)) {
      sessions.replace(key, s, new Session(s.id, now + 3600000));
      Db.one(c, "select set_config('piston.kullanici',?,true)", Integer.toString(s.id));
      if (op.equals("giris") || op.equals("durum")) return a.state();
      return a.process(op);
    }
    if (op.equals("durum")) return (
      "{\"demo\":" +
      Db.demo +
      ",\"ilk\":" +
      (!Db.demo && Db.one(c, "select 1 from hesap limit 1") == null) +
      "}"
    );
    throw new SecurityException("Oturum sona erdi. Yeniden giriş yapın.");
  }
}
