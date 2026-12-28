import java.sql.*;
import java.util.*;

/** Demo veritabanında ayrı kayıtlar oluşturur. Sonunda daima ROLLBACK çalışır. */
public class SqlTest {

  static Connection c;

  static String scalar(String sql, Object... args) throws SQLException {
    try (PreparedStatement p = c.prepareStatement(sql)) {
      for (int i = 0; i < args.length; i++) p.setObject(i + 1, args[i]);
      boolean result = p.execute();
      if (!result) return null;
      try (ResultSet r = p.getResultSet()) {
        return r.next() ? r.getString(1) : null;
      }
    }
  }

  static int id(String sql, Object... args) throws SQLException {
    return Integer.parseInt(scalar(sql + " returning id", args));
  }

  static void ok(boolean test, String label) {
    if (!test) throw new AssertionError(label);
    System.out.println("OK  " + label);
  }

  static void reject(String msg, String sql, Object... args) throws Exception {
    Savepoint s = c.setSavepoint();
    try {
      scalar(sql, args);
      throw new AssertionError(msg);
    } catch (SQLException ex) {
      c.rollback(s);
      ok(ex.getMessage().contains(msg), msg);
    }
  }

  static void run() throws Exception {
    String code = "T" + (100000000L + new java.security.SecureRandom().nextInt(899999999));
    int u = Integer.parseInt(scalar("select min(id) from hesap where rol='usta'"));
    scalar("select set_config('piston.kullanici',?,true)", String.valueOf(u));
    int m = id("insert into musteri(ad,tel) values(?,?)", code, "05" + code.substring(1));
    int a = id("insert into arac(sahibi,plaka,marka,model,km) values(?,?,'Test','Deneme',10000)", m, code);
    int p = id("insert into parca(kod,ad,fiyat,omur_km,gun) values(?,'Test filtresi',120,10000,365)", code);
    scalar("select fn_stok(?,2,'Test')", p);
    int e = id(
      "insert into emir(arac_id,usta_id,talep,km,iscilik,isler) values(?,?,'Test',10000,250,'Filtre')",
      a,
      u
    );
    ok(scalar("select fn_saglik(?)", a) == null, "Gecmis yoksa puan yok");
    String add = "insert into kalem(emir_id,parca_id,adet) values(?,?,?)";
    reject("Stok yetersiz", add, e, p, 3);
    scalar(add, e, p, 1);
    ok("1".equals(scalar("select stok from parca where id=?", p)), "Stok tetikleyicisi");
    scalar("update emir set durum='ONAY' where id=?", e);
    scalar("update emir set durum='ISLEM',onay='Test' where id=?", e);
    ok("ONAY".equals(scalar("select karar from teklif where emir_id=?", e)), "Teklif arsivi");
    reject("Sadece teslimata", "call sp_kapat(?)", e);
    scalar("update emir set durum='HAZIR',sonuc='Test' where id=?", e);
    scalar("call sp_kapat(?)", e);
    ok("370.00".equals(scalar("select tutar from fatura where emir_id=?", e)), "Servis fisi ve tutar");
    reject("aşıyor", "insert into odeme(emir_id,miktar,yontem) values(?,400,'NAKIT')", e);
    reject("geri alınamaz", "update arac set km=5000 where id=?", a);
    scalar("update arac set km=12000 where id=?", a);
    ok("80".equals(scalar("select puan from saglik where arac_id=?", a)), "Kilometre ve puan");
    int yeni = id("insert into emir(arac_id,usta_id,talep,km) values(?,?,'Tekrar',12000)", a, u);
    scalar(add, yeni, p, 1);
    ok("t".equals(scalar("select erken from kalem where emir_id=?", yeni)), "Erken degisim");
    scalar("call sp_iptal(?,'Deneme')", yeni);
    ok("1".equals(scalar("select stok from parca where id=?", p)), "Iptal iadesi");
    scalar("update arac set km=18000 where id=?", a);
    scalar("call sp_riskli()");
    ok("20".equals(scalar("select puan from pg_temp.risk_sonuc where id=?", a)), "Risk esigi");
    scalar("call sp_maliyet(current_date,current_date)");
    ok("370.00".equals(scalar("select toplam from pg_temp.maliyet_sonuc where id=?", a)), "Maliyet raporu");
  }

  public static void main(String[] args) throws Exception {
    String port = System.getenv().getOrDefault("PGPORT", "5432"),
      user = System.getenv().getOrDefault("PGUSER", "postgres");
    String pass = System.getenv("SERVIS_DB_PASSWORD");
    if (pass == null) pass = new String(System.console().readPassword("PostgreSQL parolasi "));
    if (!port.matches("[0-9]{1,5}")) throw new IllegalArgumentException("Port");
    try (
      Connection test = DriverManager.getConnection(
        "jdbc:postgresql://127.0.0.1:" + port + "/piston_demo",
        user,
        pass
      )
    ) {
      c = test;
      c.setAutoCommit(false);
      try {
        scalar("set time zone 'Europe/Istanbul'");
        run();
      } finally {
        c.rollback();
        System.out.println("ROLLBACK");
      }
    }
  }
}
