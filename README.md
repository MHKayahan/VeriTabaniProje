# Piston — Akıllı Oto Servis Yönetim Sistemi

Java 21, PostgreSQL ve web tabanlı Türkçe arayüz ile geliştirilmiş oto servis yönetim sistemi. Araç kabul, randevu, stok/yedek parça takibi, teklif-onay süreci, servis fişi, tahsilat ve parça ömrü tabanlı araç sağlık puanı takibini tek çatı altında yönetir.

## Gereksinimler

- **Java 21** (JDK 21 veya JRE 21)
- **PostgreSQL 16+** (yerel servisin çalışır durumda olması gerekir; pgAdmin'in açık olması gerekmez)

## Hızlı Başlangıç (Demo Modu)

1. Proje klasöründeki **`BASLAT.bat`** dosyasına çift tıklayın *(veya terminalde `java -jar Piston.jar` çalıştırın)*.
2. Açılan terminalde PostgreSQL bilgilerini girin:
   - Kullanıcı adı: `postgres` *(varsayılan için Enter)*
   - Port: `5432` *(varsayılan için Enter)*
   - Parola: PostgreSQL kurulum parolanız *(yazarken ekranda görünmez)*
3. İlk açılışta `piston_demo` veritabanı, tablolar, trigger/prosedürler ve örnek veriler **otomatik kurulur**.
4. Tarayıcı otomatik olarak **`http://127.0.0.1:8788/`** adresinde açılır.

### Demo Hesapları

Giriş ekranında tek tıkla **Yönetici**, **Usta** veya **Müşteri** olarak giriş yapabilirsiniz. Elle giriş için:

| Rol | Kullanıcı Adı | Şifre |
| :--- | :--- | :--- |
| Yönetici | `admin` | `Servis123` |
| Servis Ustası | `usta` / `usta2` | `Servis123` |
| Müşteri | `musteri` | `Servis123` |

> Uygulama çalışırken siyah terminal penceresini açık tutun. Kapatmak için terminalde `Ctrl + C` tuşlarına basın.

## Diğer Modlar ve Betikler

- **`BASLAT.bat`** — Örnek verilerle demo modunu başlatır (`piston_demo`, port `8788`).
- **`ISLETME.bat`** — Sıfır/boş veritabanıyla gerçek işletme modunu başlatır (`piston_servis`, port `8789`).
- **`AG_ISLETME.bat`** — Yerel ağ (LAN) üzerinde PKCS12 sertifikasıyla HTTPS işletme modunu başlatır.
- **`TEST.bat`** — Demo veritabanında 13 otomatik SQL doğrulama testini çalıştırır (`ROLLBACK` ile temizler).
- **`DERLE.bat`** — `src/` altındaki Java kodları değiştirildiyse `Piston.jar` dosyasını yeniden derler.
- **`YEDEKLE.bat`** — `pg_dump` ile veritabanının `.backup` yedeğini alır.

## Proje Yapısı

```text
├── src/            # Java 21 sunucu, veritabanı bağlantısı ve API katmanı
├── sql/            # PostgreSQL şeması (tablolar, trigger, procedure, view) ve örnek veri
├── public/         # Çevrimdışı çalışan HTML/CSS/JS web arayüzü
├── tests/          # Otomatik veritabanı doğrulama testleri (SqlTest.java)
├── docs/           # ER/UML diyagramları, kullanım kılavuzu ve ekran görüntüleri
├── lib/            # PostgreSQL JDBC sürücüsü
└── Piston.jar      # Derlenmiş çalıştırılabilir uygulama paketi
```
