import java.math.*;
import java.sql.*;
import java.time.*;
import java.util.*;

final class Api {

  private final Connection c;
  private final Map<String, String> f;
  private String role, name, login;
  private int uid, person;
  private boolean admin, tech, customer;

  Api(Connection c, Map<String, String> f) {
    this.c = c;
    this.f = f;
  }

  String get(String k) {
    return f.getOrDefault(k, "").strip();
  }

  static void check(boolean condition, String msg) {
    if (!condition) throw new IllegalArgumentException(msg);
  }

  String req(String k) {
    String value = get(k);
    check(!value.isEmpty(), "Zorunlu alanları doldurun.");
    return value;
  }

  int num(String k) {
    return get(k).isEmpty() ? 0 : Integer.parseInt(get(k));
  }

  int pos(String k) {
    int n = num(k);
    check(n > 0 && n <= 1000000, "Pozitif bir adet veya geçerli bir kayıt seçin.");
    return n;
  }

  Integer opt(String k) {
    return get(k).isBlank() ? null : pos(k);
  }

  int mileage() {
    int n = Integer.parseInt(req("km"));
    check(n >= 0 && n <= 9999999, "Kilometre 0 ile 9.999.999 arasında olmalı.");
    return n;
  }

  BigDecimal money(String k) {
    BigDecimal v = new BigDecimal(req(k).replace(',', '.'));
    check(
      v.signum() >= 0 && v.scale() >= 0 && v.scale() <= 2 && v.precision() <= 15,
      "Geçerli bir TL tutarı girin. En fazla iki ondalık basamak kullanılabilir."
    );
    return v;
  }

  LocalDateTime date(String k) {
    return get(k).isEmpty() ? null : LocalDateTime.parse(get(k));
  }

  String username() {
    String n = req("kullanici").toLowerCase(Locale.ROOT);
    check(
      n.matches("[a-z0-9_.-]{3,40}"),
      "Kullanıcı adı için 3–40 İngilizce harf, rakam, nokta, alt çizgi veya tire kullanın."
    );
    return n;
  }

  String newPassword() throws Exception {
    String p = f.getOrDefault("parola", "");
    check(p.strip().length() >= 10 && p.length() <= 128, "Şifreniz 10–128 karakter olmalı.");
    return Db.hash(p, Db.token());
  }

  String one(String sql, Object... args) throws SQLException {
    return Db.one(c, sql, args);
  }

  String rows(String sql, Object... args) throws SQLException {
    return Db.rows(c, sql, args);
  }

  int run(String sql, Object... args) throws SQLException {
    return Db.run(c, sql, args);
  }

  int insert(String sql, Object... args) throws SQLException {
    return Integer.parseInt(one(sql + " returning id", args));
  }

  static String ok(int id) {
    return "{\"id\":" + id + "}";
  }

  static String object(String... pairs) {
    StringJoiner j = new StringJoiner(",", "{", "}");
    for (int i = 0; i < pairs.length; i += 2) j.add(Servis.quote(pairs[i]) + ":" + pairs[i + 1]);
    return j.toString();
  }

  boolean identify(int id) throws SQLException {
    try (
      PreparedStatement p = Db.prepare(
        c,
        "select h.rol,coalesce(m.ad,h.ad),h.kisi,h.kullanici from hesap h left join musteri m on m.id=h.kisi where h.id=? and h.aktif",
        id
      );
      ResultSet r = p.executeQuery()
    ) {
      if (!r.next()) return false;
      uid = id;
      role = r.getString(1);
      name = r.getString(2);
      person = r.getInt(3);
      login = r.getString(4);
      admin = role.equals("admin");
      tech = role.equals("usta");
      customer = role.equals("musteri");
      return true;
    }
  }

  String state() {
    return object(
      "id",
      "" + uid,
      "rol",
      Servis.quote(role),
      "ad",
      Servis.quote(name),
      "kullanici",
      Servis.quote(login),
      "demo",
      "" + Db.demo
    );
  }

  void allow(boolean value) {
    check(value, "Bu işlemi yapmaya yetkiniz yok.");
  }

  // Yetki koşulları yalnızca oturumdan gelen tamsayılara dayanır.
  String scope() {
    return customer ? "sahibi=" + person + " and durum<>'TASLAK'" : tech ? "usta_id=" + uid : "true";
  }

  String cars() {
    return customer
      ? "sahibi=" + person
      : tech
        ? "id in (select arac_id from emir where usta_id=" + uid + ")"
        : "true";
  }

  String list() throws SQLException {
    String vehicleScope = cars();
    return object(
      "sira",
      "" + Servis.revision.get(),
      "isletme",
      one("select row_to_json(i) from isletme i"),
      "arac",
      rows("select * from v_arac where " + vehicleScope + " order by id desc"),
      "musteri",
      admin
        ? rows(
          "select m.*,h.kullanici,h.id as hesap,h.aktif from musteri m left join hesap h on h.kisi=m.id order by m.ad"
        )
        : "[]",
      "parca",
      customer ? "[]" : rows("select * from parca order by ad"),
      "usta",
      admin ? rows("select id,ad from hesap where aktif and rol='usta' order by ad") : "[]",
      "emir",
      rows(
        "select id,arac_id,plaka,marka,model,musteri,usta_id,usta,talep,acilis,kapanis,durum,teslim,toplam,odenen,bakiye from v_emir where " +
          scope() +
          " order by id desc"
      ),
      "randevu",
      tech
        ? "[]"
        : rows(
          "select r.*,a.plaka,a.marka,a.model,a.musteri,a.tel from randevu r join v_arac a on a.id=r.arac_id " +
            (customer ? "where a.sahibi=" + person : "") +
            " order by zaman"
        ),
      "bakim",
      rows(
        "select * from v_bakim where arac_id in(select id from arac where " +
          vehicleScope +
          ") order by oran desc"
      ),
      "ihtiyac",
      customer
        ? "[]"
        : rows(
          "select i.*,p.ad,p.stok,a.plaka from ihtiyac i join emir e on e.id=i.emir_id join parca p on p.id=i.parca_id join arac a on a.id=e.arac_id " +
            (tech ? "where e.usta_id=" + uid : "") +
            " order by i.zaman"
        ),
      "bugun",
      Servis.quote(one("select current_date"))
    );
  }

  String detail(int id) throws SQLException {
    String e = one("select row_to_json(v) from v_emir v where id=? and " + scope(), id);
    check(e != null, "Bu iş emri artık açık değil veya görüntüleme yetkiniz yok.");
    return object(
      "e",
      e,
      "teklifler",
      rows(
        "select id,sunum,karar,karar_zamani,kaynak,isler,iscilik,toplam,parcalar from v_teklif where emir_id=? order by id desc",
        id
      ),
      "satir",
      rows("select * from kalem where emir_id=? order by parca_id", id),
      "olay",
      customer
        ? "[]"
        : rows(
          "select o.*,coalesce(h.ad,m.ad,'Sistem') yapan_ad from olay o left join hesap h on h.id=o.yapan left join musteri m on m.id=h.kisi where emir_id=? order by o.id desc",
          id
        ),
      "odeme",
      tech ? "[]" : rows("select * from odeme where emir_id=? order by id desc", id),
      "fis",
      one("select row_to_json(k) from fatura k where emir_id=?", id)
    );
  }

  String process(String op) throws Exception {
    int id = num("id");
    switch (op) {
      case "liste":
        return list();
      case "detay":
        return detail(id);
      case "sifre": {
        check(
          Db.verify(f.getOrDefault("eski", ""), one("select parola from hesap where id=? for update", uid)),
          "Mevcut şifre yanlış."
        );
        run("update hesap set parola=? where id=?", newPassword(), uid);
        Servis.expire(uid);
        return "{}";
      }
      case "gecmis": {
        check(one("select 1 from arac where id=? and " + cars(), id) != null, "Araç bulunamadı.");
        return rows(
          "select e.id,e.km,e.kapanis,e.talep,e.sonuc,(select string_agg(k.parca_ad||' × '||k.adet,', ') from kalem k where k.emir_id=e.id) parcalar from emir e where e.durum='KAPALI' and e.arac_id=? order by e.kapanis desc",
          id
        );
      }
      case "randevu":
        return booking(id);
      case "islem":
        return job(id);
      case "hesaplar":
        allow(admin);
        return rows("select id,ad,kullanici,rol,aktif from hesap where rol<>'musteri' order by id");
      case "rapor": {
        allow(admin);
        run("call sp_riskli()");
        run("call sp_maliyet(?,?)", LocalDate.parse(req("bas")), LocalDate.parse(req("son")));
        return object(
          "risk",
          rows("select * from pg_temp.risk_sonuc order by oran desc"),
          "maliyet",
          rows("select * from pg_temp.maliyet_sonuc order by sayi desc,lower(marka),lower(model),toplam desc")
        );
      }
      case "hareket":
        allow(!customer);
        return rows(
          "select s.*,h.ad yapan_ad from stok_hareket s left join hesap h on h.id=s.yapan where parca_id=? order by s.id desc limit 100",
          id
        );
    }
    allow(admin);
    switch (op) {
      case "hesap": {
        String r = req("rol");
        check(Set.of("admin", "usta", "musteri").contains(r), "Rolü kontrol edin.");
        Integer kisi = r.equals("musteri") ? pos("kisi") : null;
        int h = insert(
          "insert into hesap(ad,kullanici,rol,kisi,parola) values(?,?,?,?,?)",
          kisi == null ? req("ad") : null,
          username(),
          r,
          kisi,
          newPassword()
        );
        return ok(h);
      }
      case "yetki": {
        check(uid != id, "Kendi hesabınızı kapatamazsınız.");
        check(one("select 1 from hesap where id=? for update", id) != null, "Hesap bulunamadı.");
        if (get("eylem").equals("sifre")) run("update hesap set parola=? where id=?", newPassword(), id);
        else {
          check(
            one("select 1 from emir where usta_id=? and kapanis is null", id) == null,
            "Ustanın açık işleri var. Önce başka bir ustaya atayın."
          );
          run("update hesap set aktif=not aktif where id=?", id);
        }
        Servis.expire(id);
        return ok(id);
      }
      case "isletme":
        run("update isletme set ad=?,tel=?,adres=? where id=1", req("ad"), get("tel"), get("adres"));
        return "{}";
      case "musteri":
        return ok(client(id));
      case "arac":
        return ok(car(id));
      case "parca":
        return ok(part(id));
      case "stok": {
        version("parca", id);
        int change = pos("adet") * (get("yon").equals("eksi") ? -1 : 1);
        one("select fn_stok(?,?,?)", id, change, req("neden"));
        return ok(id);
      }
      case "sil": {
        String table = req("tablo");
        check(Set.of("musteri", "arac", "parca").contains(table), "Tablo geçersiz.");
        version(table, id);
        if (table.equals("parca")) check(
          one("select id from stok_hareket where parca_id=? limit 1", id) == null,
          "Stok hareketi olan kart silinemez."
        );
        run("delete from " + table + " where id=?", id);
        return ok(id);
      }
      case "kabul":
        return accept();
      default:
        throw new IllegalArgumentException("Bilinmeyen işlem.");
    }
  }

  void version(String table, int id) throws SQLException {
    String old = one("select surum from " + table + " where id=? for update", id);
    check(
      old != null && old.equals(get("surum")),
      "Bu kayıt başka bir işlemde değişti. Listeyi yenileyip son halini kontrol edin."
    );
  }

  int client(int id) throws SQLException {
    String tel = req("tel").replaceAll("[() +\\-]", "");
    if (tel.startsWith("90") && tel.length() == 12) tel = "0" + tel.substring(2);
    if (tel.length() == 10) tel = "0" + tel;
    check(tel.matches("[0-9]{10,15}"), "Telefonu alan koduyla birlikte girin.");
    if (id == 0) return insert("insert into musteri(ad,tel) values(?,?)", req("ad"), tel);
    version("musteri", id);
    run("update musteri set ad=?,tel=?,surum=surum+1 where id=?", req("ad"), tel, id);
    return id;
  }

  int car(int id) throws SQLException {
    String plate = req("plaka").toUpperCase(Locale.ROOT).replaceAll("[ -]", "");
    check(plate.matches("[A-Z0-9]{5,12}"), "Plakayı harf ve rakamlarla girin.");
    Integer year = opt("yil");
    check(
      year == null || (year >= 1900 && year <= LocalDate.now().getYear() + 1),
      "Model yılını kontrol edin."
    );
    if (id == 0) {
      int owner = num("sahibi") == 0 ? client(0) : pos("sahibi");
      return insert(
        "insert into arac(sahibi,plaka,marka,model,yil,km) values(?,?,?,?,?,?)",
        owner,
        plate,
        req("marka"),
        req("model"),
        year,
        mileage()
      );
    }
    version("arac", id);
    check(
      one("select 1 from emir where arac_id=? and kapanis is null", id) == null,
      "Araç servisteyken bilgileri değiştirilemez. Önce iş emrini sonuçlandırın."
    );
    run(
      "update arac set plaka=?,marka=?,model=?,yil=?,km=?,surum=surum+1 where id=?",
      plate,
      req("marka"),
      req("model"),
      year,
      mileage(),
      id
    );
    return id;
  }

  int part(int id) throws SQLException {
    String code = req("kod").toUpperCase(Locale.ROOT);
    if (id == 0) {
      id = insert(
        "insert into parca(kod,ad,fiyat,esik,omur_km,gun) values(?,?,?,?,?,?)",
        code,
        req("ad"),
        money("fiyat"),
        num("esik"),
        opt("omur_km"),
        opt("gun")
      );
      int stock = num("stok");
      check(stock >= 0, "Stok negatif olamaz.");
      if (stock > 0) one("select fn_stok(?,?,'Açılış sayımı')", id, stock);
    } else {
      version("parca", id);
      run(
        "update parca set kod=?,ad=?,fiyat=?,esik=?,omur_km=?,gun=?,surum=surum+1 where id=?",
        code,
        req("ad"),
        money("fiyat"),
        num("esik"),
        opt("omur_km"),
        opt("gun"),
        id
      );
    }
    return id;
  }

  String booking(int id) throws SQLException {
    allow(!tech);
    if (id == 0) {
      int a = pos("arac_id");
      allow(one("select 1 from arac where id=? and " + cars(), a) != null);
      LocalDateTime time = LocalDateTime.parse(req("zaman"));
      check(
        time.isAfter(LocalDateTime.now(ZoneId.of("Europe/Istanbul"))) &&
          time.getMinute() % 30 == 0 &&
          time.getSecond() == 0 &&
          time.getNano() == 0,
        "Gelecek bir tarih ve tam veya buçuk saat seçin."
      );
      check(time.getHour() >= 8 && time.getHour() < 19, "Kabul saati 08.00–18.30 arasında olmalı.");
      check(
        one("select 1 from randevu where zaman=? and durum='PLAN'", time) == null,
        "Bu saat dolu. Başka bir saat seçin."
      );
      return ok(
        insert(
          "insert into randevu(arac_id,zaman,talep,durum) values(?,?,?,?)",
          a,
          time,
          req("talep"),
          customer ? "TALEP" : "PLAN"
        )
      );
    }
    version("randevu", id);
    String was = one(
      "select durum from randevu r join arac a on a.id=r.arac_id where r.id=?" +
        (customer ? " and a.sahibi=" + person : ""),
      id
    );
    check("PLAN".equals(was) || "TALEP".equals(was), "Bu randevu değiştirilemiyor.");
    if ("iptal".equals(req("eylem"))) run(
      "update randevu set durum='IPTAL',notu=?,surum=surum+1 where id=?",
      req("notu"),
      id
    );
    else {
      allow(admin && was.equals("TALEP"));
      run("update randevu set durum='PLAN',surum=surum+1 where id=?", id);
    }
    return ok(id);
  }

  int mechanic() throws SQLException {
    int user = num("usta_id");
    check(user > 0, "Sorumlu ustayı seçin.");
    check(
      one("select 1 from hesap where id=? and rol='usta' and aktif for share", user) != null,
      "Aktif bir usta seçin."
    );
    return user;
  }

  String accept() throws SQLException {
    int a = num("arac_id") == 0 ? car(0) : pos("arac_id");
    Integer b = opt("randevu_id");
    if (b != null) check(
      run(
          "update randevu set durum='KABUL',surum=surum+1 where id=? and arac_id=? and durum in ('PLAN','TALEP')",
          b,
          a
        ) ==
        1,
      "Randevu kabul edilemiyor."
    );
    int u = mechanic();
    run("update arac set km=?,surum=surum+1 where id=?", mileage(), a);
    int id = insert(
      "insert into emir(arac_id,usta_id,km,talep,teslim,randevu_id) values(?,?,?,?,?,?)",
      a,
      u,
      mileage(),
      req("talep"),
      date("teslim"),
      b
    );
    log(id, "Araç kabul edildi.");
    return ok(id);
  }

  void log(int id, String msg) throws SQLException {
    run("insert into olay(emir_id,yapan,aciklama) values(?,?,?)", id, uid, msg);
  }

  String job(int id) throws SQLException {
    version("emir", id);
    String status = one("select durum from v_emir where id=? and " + scope(), id);
    allow(status != null);
    String act = req("eylem");
    boolean draft = status.equals("TASLAK"),
      offer = status.equals("ONAY"),
      work = status.equals("ISLEM"),
      ready = status.equals("HAZIR");
    boolean staff = !customer;
    String msg;
    switch (act) {
      case "sil": {
        allow(admin && draft);
        check(
          one(
              "select 1 from emir e where id=? and randevu_id is null and not exists(select 1 from teklif where emir_id=e.id) and not exists(select 1 from stok_hareket where emir_id=e.id) and not exists(select 1 from ihtiyac where emir_id=e.id)",
              id
            ) !=
            null,
          "Teklif veya stok geçmişi olan taslak silinemez. İptal seçeneğini kullanın."
        );
        run("delete from emir where id=?", id);
        return ok(id);
      }
      case "duzenle": {
        allow(staff && draft);
        run("update emir set isler=?,iscilik=? where id=?", get("isler"), money("iscilik"), id);
        if (admin) run(
          "update emir set talep=?,teslim=?,usta_id=? where id=?",
          req("talep"),
          date("teslim"),
          mechanic(),
          id
        );
        msg = "Teklif bilgileri düzenlendi.";
        break;
      }
      case "ata": {
        allow(admin && (draft || offer || work || ready));
        int u = mechanic();
        run("update emir set usta_id=?,teslim=? where id=?", u, date("teslim"), id);
        msg = "Teslim planı güncellendi · " + one("select ad from hesap where id=?", u);
        break;
      }
      case "ekle":
      case "adet":
      case "cikar":
      case "iste":
      case "vazgec": {
        allow(staff && draft);
        int p = pos("parca_id");
        String label = one("select ad from parca where id=?", p);
        check(label != null, "Parça bulunamadı.");
        String old = one("select adet from kalem where emir_id=? and parca_id=?", id, p);
        if (act.equals("adet")) check(old != null, "Parça satırı bulunamadı.");
        if (act.equals("cikar")) {
          check(run("delete from kalem where emir_id=? and parca_id=?", id, p) > 0, "Satır bulunamadı.");
          msg = "Çıkarıldı · " + label;
        } else if (act.equals("vazgec")) {
          run("delete from ihtiyac where emir_id=? and parca_id=?", id, p);
          msg = "Stok talebi kapatıldı · " + label;
        } else {
          int amount = pos("adet");
          check(amount <= 100000, "Adet en fazla 100.000 olabilir.");
          if (act.equals("iste")) {
            run(
              "insert into ihtiyac(emir_id,parca_id,adet) values(?,?,?) on conflict(emir_id,parca_id) do update set adet=excluded.adet,zaman=localtimestamp",
              id,
              p,
              amount
            );
            msg = "Stok talebi · " + label + " × " + amount;
          } else {
            if (old == null) run("insert into kalem(emir_id,parca_id,adet) values(?,?,?)", id, p, amount);
            else {
              int n = act.equals("adet") ? amount : Integer.parseInt(old) + amount;
              run("update kalem set adet=? where emir_id=? and parca_id=?", n, id, p);
            }
            msg = (act.equals("adet") ? "Adet değişti · " : "Eklendi · ") + label + " × " + amount;
          }
        }
        break;
      }
      case "teklif": {
        allow(staff && draft);
        check(
          one("select 1 from ihtiyac where emir_id=?", id) == null,
          "Bekleyen parça talebi var. Parçayı ekleyin veya talebi kaldırın."
        );
        check(
          one("select 1 from emir where id=? and length(trim(isler))>0", id) != null,
          "Önce yapılacak işleri ve işçilik tutarını kaydedin."
        );
        run("update emir set durum='ONAY' where id=?", id);
        msg = "Teklif müşteri onayına sunuldu · " + one("select toplam from v_emir where id=?", id) + " TL";
        break;
      }
      case "revize": {
        allow(offer || (admin && work));
        run("update emir set durum='TASLAK',onay=null where id=?", id);
        msg = "Revizyon istendi · " + req("neden");
        break;
      }
      case "onay": {
        allow((admin || customer) && offer);
        String channel = customer ? "Müşteri paneli" : req("kanal");
        if (admin) check(List.of("Telefon", "Serviste").contains(channel), "Onay kanalını seçin.");
        String proof = channel + (admin ? " · " + req("neden") : "");
        run("update emir set durum='ISLEM',onay=? where id=?", proof, id);
        msg = "Teklif onaylandı · " + proof;
        break;
      }
      case "hazir": {
        allow(staff && work);
        run("update emir set durum='HAZIR',sonuc=? where id=?", req("sonuc"), id);
        msg = "İş tamamlandı. Teslime hazır.";
        break;
      }
      case "geri": {
        allow(staff && ready);
        run("update emir set durum='ISLEM',sonuc=null where id=?", id);
        msg = "Tekrar işleme alındı.";
        break;
      }
      case "iptal": {
        allow(admin && (draft || offer));
        run("call sp_iptal(?,?)", id, req("neden"));
        return ok(id);
      }
      case "teslim":
      case "odeme": {
        allow(admin && (act.equals("teslim") ? ready : status.equals("KAPALI")));
        if (ready) run("call sp_kapat(?)", id);
        BigDecimal amount = money("miktar");
        if (amount.signum() == 0) {
          check(ready, "Tahsilat sıfır olamaz.");
          return ok(id);
        }
        run("insert into odeme(emir_id,miktar,yontem,yapan) values(?,?,?,?)", id, amount, req("yontem"), uid);
        msg = "Tahsil edildi · " + amount.toPlainString() + " TL";
        break;
      }
      default:
        throw new IllegalArgumentException("İşlem tanınmadı.");
    }
    run("update emir set surum=surum+1 where id=?", id);
    log(id, msg);
    return ok(id);
  }
}
