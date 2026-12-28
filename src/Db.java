import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.sql.*;
import java.util.*;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

final class Db {

  static String port, user, password, database;
  static boolean demo;
  static final SecureRandom random = new SecureRandom();

  static String token() {
    byte[] data = new byte[32];
    random.nextBytes(data);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(data);
  }

  static String hash(String value, String salt) throws Exception {
    PBEKeySpec key = new PBEKeySpec(
      value.toCharArray(),
      salt.getBytes(StandardCharsets.US_ASCII),
      600000,
      256
    );
    try {
      return (
        salt +
        ":" +
        Base64.getEncoder().encodeToString(
          SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(key).getEncoded()
        )
      );
    } finally {
      key.clearPassword();
    }
  }

  static boolean verify(String raw, String stored) throws Exception {
    return MessageDigest.isEqual(
      stored.getBytes(StandardCharsets.US_ASCII),
      hash(raw, stored.split(":")[0]).getBytes(StandardCharsets.US_ASCII)
    );
  }

  static Connection connect(String name) throws SQLException {
    Connection c = DriverManager.getConnection(
      "jdbc:postgresql://127.0.0.1:" +
        port +
        "/" +
        name +
        "?connectTimeout=4&socketTimeout=30&ApplicationName=Piston",
      user,
      password
    );
    try (Statement s = c.createStatement()) {
      s.execute("SET TIME ZONE 'Europe/Istanbul'; SET lock_timeout='6s'; SET statement_timeout='20s'");
    } catch (SQLException ex) {
      c.close();
      throw ex;
    }
    return c;
  }

  static Connection open() throws SQLException {
    return connect(database);
  }

  static PreparedStatement prepare(Connection c, String sql, Object... args) throws SQLException {
    PreparedStatement p = c.prepareStatement(sql);
    for (int i = 0; i < args.length; i++) p.setObject(i + 1, args[i]);
    return p;
  }

  static String one(Connection c, String sql, Object... args) throws SQLException {
    try (PreparedStatement p = prepare(c, sql, args); ResultSet r = p.executeQuery()) {
      return r.next() ? r.getString(1) : null;
    }
  }

  static int run(Connection c, String sql, Object... args) throws SQLException {
    try (PreparedStatement p = prepare(c, sql, args)) {
      return p.executeUpdate();
    }
  }

  static String rows(Connection c, String sql, Object... args) throws SQLException {
    return one(c, "select coalesce(json_agg(q),'[]')::text from (" + sql + ") q", args);
  }

  static void setup(boolean example) throws Exception {
    demo = example;
    database = demo ? "piston_demo" : "piston_servis";
    try (Connection maintenance = connect("postgres")) {
      one(maintenance, "select pg_advisory_lock(88589236)");
      if (one(maintenance, "select 1 from pg_database where datname=?", database) == null) run(
        maintenance,
        "CREATE DATABASE " + database + " TEMPLATE template0 ENCODING 'UTF8'"
      );
      try (Connection c = open(); Statement s = c.createStatement()) {
        c.setAutoCommit(false);
        if (one(c, "select to_regclass('public.kurulum')") == null) {
          if (
            one(c, "select 1 from pg_tables where schemaname='public' limit 1") != null
          ) throw new IOException("Bu veritabanında farklı tablolar var. Kurulum durduruldu.");
          s.execute(Files.readString(Path.of("sql", "01_sema.sql")));
          run(c, "insert into kurulum values(1,?)", demo);
          if (demo) {
            String seed = Files.readString(Path.of("sql", "02_ornek.sql"));
            int split = seed.indexOf("INSERT INTO arac(");
            s.execute(seed.substring(0, split));
            for (String[] r : new String[][] {
              { "admin", "Berkay Koçulu", "admin" },
              { "usta", "Can Demir", "usta" },
              { "usta2", "Ali Yılmaz", "usta" },
              { "musteri", null, "musteri" },
            })
              run(
                c,
                "insert into hesap(kullanici,ad,rol,kisi,parola) values(?,?,?,?,?)",
                r[0],
                r[1],
                r[2],
                r[1] == null ? 1 : null,
                hash("Servis123", token())
              );
            s.execute(seed.substring(split));
          }
        }
        if (one(c, "select 1 from kurulum where surum=1 and demo=?", demo) == null) throw new IOException(
          "Bu veritabanı seçilen sürümle eşleşmiyor."
        );
        c.commit();
      }
    }
  }

  static void configure(boolean demo) throws Exception {
    Console console = System.console();
    port = System.getenv("PGPORT");
    user = System.getenv("PGUSER");
    password = System.getenv("SERVIS_DB_PASSWORD");
    if (password == null && console != null) {
      System.out.println("PostgreSQL | Yerel sunucu 127.0.0.1 | Varsayilan icin Enter");
      user = console.readLine("PostgreSQL kullanicisi [postgres] ").strip();
      port = console.readLine("Port [5432] ").strip();
      char[] secret = console.readPassword("PostgreSQL parolasi (yazarken gorunmez) ");
      if (secret == null) throw new EOFException();
      password = new String(secret);
      Arrays.fill(secret, '\0');
    }
    if (password == null) throw new IOException("BASLAT.bat dosyasini bir terminalde acin.");
    if (port == null || port.isBlank()) port = "5432";
    if (user == null || user.isBlank()) user = "postgres";
    if (!port.matches("[0-9]{1,5}") || Integer.parseInt(port) > 65535) throw new IOException(
      "Gecersiz port."
    );
    try {
      setup(demo);
    } catch (SQLException ex) {
      String msg = switch (String.valueOf(ex.getSQLState())) {
        case
          "28P01",
          "28000" -> "PostgreSQL kullanicisi veya parola hatali. Uygulama sifresini degil PostgreSQL parolasini girin.";
        case "08001", "08006" -> "PostgreSQL servisini ve port numarasini kontrol edin.";
        case "42501" -> "Veritabani olusturma yetkisi gerekli. Kurulumu postgres ile deneyin.";
        default -> "Kurulum hatasi " + ex.getSQLState() + " " + ex.getMessage();
      };
      throw new IOException(msg);
    }
  }
}
