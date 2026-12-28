-- Piston | PostgreSQL 16+ | Uygulama bu betiği ilk kurulumda tek işlem içinde çalıştırır.
CREATE TABLE kurulum(surum integer PRIMARY KEY, demo boolean NOT NULL);
CREATE TABLE isletme(id integer PRIMARY KEY CHECK(id=1), ad varchar(100) NOT NULL,
  tel varchar(30) NOT NULL DEFAULT '', adres varchar(220) NOT NULL DEFAULT '');
INSERT INTO isletme(id,ad) VALUES (1,'Oto Servis');

CREATE TABLE musteri(
  id serial PRIMARY KEY, ad varchar(90) NOT NULL CHECK(length(trim(ad))>=2),
  tel varchar(16) NOT NULL UNIQUE CHECK(tel ~ '^[0-9]{10,15}$'),
  surum integer NOT NULL DEFAULT 1
);
CREATE TABLE hesap(
  id serial PRIMARY KEY, kullanici varchar(40) NOT NULL UNIQUE CHECK(kullanici ~ '^[a-z0-9_.-]{3,40}$'),
  ad varchar(90), rol varchar(10) NOT NULL CHECK(rol IN ('admin','usta','musteri')),
  kisi integer UNIQUE REFERENCES musteri ON DELETE CASCADE,
  parola text NOT NULL, aktif boolean NOT NULL DEFAULT true,
  CHECK ((rol='musteri' AND kisi IS NOT NULL AND ad IS NULL)
      OR (rol<>'musteri' AND kisi IS NULL AND length(trim(ad))>=2 AND ad IS NOT NULL))
);
CREATE TABLE arac(
  id serial PRIMARY KEY, sahibi integer NOT NULL REFERENCES musteri,
  plaka varchar(12) UNIQUE NOT NULL CHECK(plaka ~ '^[0-9A-Z]{5,12}$'),
  marka varchar(45) NOT NULL, model varchar(60) NOT NULL,
  yil integer CHECK(yil BETWEEN 1900 AND 2100),
  km integer NOT NULL CHECK(km BETWEEN 0 AND 9999999),
  surum integer NOT NULL DEFAULT 1
);
CREATE INDEX arac_sahibi_idx ON arac(sahibi);
CREATE TABLE parca(
  id serial PRIMARY KEY, kod varchar(40) UNIQUE NOT NULL, ad varchar(90) NOT NULL,
  fiyat numeric(12,2) NOT NULL CHECK(fiyat>=0), stok integer NOT NULL DEFAULT 0 CHECK(stok BETWEEN 0 AND 1000000),
  esik integer NOT NULL DEFAULT 3 CHECK(esik BETWEEN 0 AND 1000000),
  omur_km integer CHECK(omur_km>0), gun integer CHECK(gun>0), surum integer NOT NULL DEFAULT 1
);
CREATE TABLE randevu(
  id serial PRIMARY KEY, arac_id integer NOT NULL REFERENCES arac,
  zaman timestamp NOT NULL, talep varchar(450) NOT NULL,
  durum text NOT NULL DEFAULT 'TALEP' CHECK(durum IN ('TALEP','PLAN','IPTAL','KABUL')),
  notu varchar(250), surum integer NOT NULL DEFAULT 1
);
-- Tek kabul masası, her yarım saatte bir kesinleşmiş araç kabulü.
CREATE UNIQUE INDEX tek_saat ON randevu(zaman) WHERE durum='PLAN';
CREATE UNIQUE INDEX tek_talep ON randevu(arac_id,zaman) WHERE durum IN ('TALEP','PLAN');
CREATE TABLE emir(
  id serial PRIMARY KEY, arac_id integer NOT NULL REFERENCES arac, usta_id integer NOT NULL REFERENCES hesap,
  randevu_id integer UNIQUE REFERENCES randevu, talep varchar(450) NOT NULL,
  km integer NOT NULL CHECK(km>=0), iscilik numeric(12,2) NOT NULL DEFAULT 0 CHECK(iscilik>=0),
  isler varchar(800) NOT NULL DEFAULT '', sonuc varchar(800), onay varchar(250),
  teslim timestamp, acilis timestamp NOT NULL DEFAULT localtimestamp, kapanis timestamp,
  durum text NOT NULL DEFAULT 'TASLAK' CHECK(durum IN ('TASLAK','ONAY','ISLEM','HAZIR','KAPALI','IPTAL')),
  surum integer NOT NULL DEFAULT 1,
  CHECK((durum IN ('KAPALI','IPTAL'))=(kapanis IS NOT NULL))
);
CREATE UNIQUE INDEX tek_acik_emir ON emir(arac_id) WHERE kapanis IS NULL;
CREATE INDEX emir_usta_idx ON emir(usta_id,durum);
CREATE INDEX emir_gecmis_idx ON emir(arac_id,kapanis DESC);
CREATE TABLE kalem(
  emir_id integer REFERENCES emir, parca_id integer REFERENCES parca, adet integer NOT NULL CHECK(adet BETWEEN 1 AND 100000),
  birim numeric(12,2) NOT NULL, parca_ad varchar(90) NOT NULL, kod varchar(40) NOT NULL,
  omur_km integer, gun integer, erken boolean NOT NULL DEFAULT false,
  PRIMARY KEY(emir_id,parca_id)
);
CREATE TABLE stok_hareket(
  id serial PRIMARY KEY, parca_id integer NOT NULL REFERENCES parca,
  emir_id integer REFERENCES emir, fark integer NOT NULL CHECK(fark<>0),
  kalan integer NOT NULL CHECK(kalan>=0), neden varchar(220) NOT NULL,
  yapan integer REFERENCES hesap, zaman timestamp NOT NULL DEFAULT localtimestamp
);
CREATE INDEX stok_idx ON stok_hareket(parca_id,id DESC);
CREATE TABLE ihtiyac(
  emir_id integer REFERENCES emir, parca_id integer REFERENCES parca,
  adet integer NOT NULL CHECK(adet>0), zaman timestamp NOT NULL DEFAULT localtimestamp,
  PRIMARY KEY(emir_id,parca_id)
);
CREATE TABLE olay(
  id serial PRIMARY KEY, emir_id integer NOT NULL REFERENCES emir ON DELETE CASCADE,
  yapan integer REFERENCES hesap, aciklama varchar(500) NOT NULL, zaman timestamp NOT NULL DEFAULT localtimestamp
);
CREATE INDEX olay_idx ON olay(emir_id,id);
-- Belge ve satır değerleri düzenlendiği andaki ticari bilgileri saklar.
CREATE TABLE fatura(
  emir_id integer PRIMARY KEY REFERENCES emir,
  tutar numeric(15,2) NOT NULL CHECK(tutar>=0),
  musteri_ad text NOT NULL, tel text NOT NULL, arac_bilgi text NOT NULL, servis text NOT NULL,
  iletisim text NOT NULL, tarih timestamp NOT NULL DEFAULT localtimestamp
);
CREATE TABLE odeme(
  id serial PRIMARY KEY, emir_id integer NOT NULL REFERENCES fatura,
  miktar numeric(15,2) NOT NULL CHECK(miktar>0),
  yontem text NOT NULL CHECK(yontem IN ('NAKIT','KART','EFT')),
  yapan integer REFERENCES hesap, zaman timestamp NOT NULL DEFAULT localtimestamp
);
CREATE INDEX odeme_idx ON odeme(emir_id);
CREATE TABLE saglik(
  arac_id integer PRIMARY KEY REFERENCES arac ON DELETE CASCADE,
  puan integer CHECK(puan BETWEEN 0 AND 100), hesap_gunu date NOT NULL DEFAULT current_date
);

-- En son tamamlanmış bakım esas alınır. Aynı stok kartı aynı bakım kalemini temsil eder.
CREATE VIEW v_son_bakim AS
  SELECT DISTINCT ON(e.arac_id,k.parca_id) e.arac_id,k.parca_id,k.parca_ad,e.id AS emir_id,
    e.km AS ilk_km,e.kapanis::date AS tarih,k.omur_km,k.gun
  FROM emir e JOIN kalem k ON k.emir_id=e.id
  WHERE e.durum='KAPALI'
  ORDER BY e.arac_id,k.parca_id,e.kapanis DESC,e.id DESC;

CREATE FUNCTION fn_oran(yol integer, sure integer, sinir integer, gun integer) RETURNS numeric
LANGUAGE sql IMMUTABLE AS $$
  SELECT greatest(yol::numeric/nullif(sinir,0),sure::numeric/nullif(gun,0))
$$;
CREATE VIEW v_bakim AS
  SELECT b.*, b.ilk_km+b.omur_km-a.km AS kalan_km,b.tarih+b.gun-current_date AS kalan_gun,
    fn_oran(a.km-b.ilk_km,current_date-b.tarih,b.omur_km,b.gun) AS oran
  FROM v_son_bakim b JOIN arac a ON a.id=b.arac_id
  WHERE b.omur_km IS NOT NULL OR b.gun IS NOT NULL;

CREATE FUNCTION fn_saglik(aid integer) RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN max(oran) IS NOT NULL THEN greatest(0,100-floor(max(oran)*100)::integer) END
  FROM v_bakim WHERE arac_id=aid
$$;
CREATE FUNCTION fn_puan_yaz(aid integer) RETURNS void LANGUAGE sql AS $$
  INSERT INTO saglik(arac_id,puan) VALUES(aid,fn_saglik(aid))
  ON CONFLICT(arac_id) DO UPDATE SET puan=excluded.puan,hesap_gunu=current_date
$$;
CREATE FUNCTION trg_km() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' AND NEW.km<OLD.km THEN RAISE EXCEPTION 'Kilometre geri alınamaz. Mevcut değer % km.', OLD.km; END IF;
  PERFORM fn_puan_yaz(NEW.id);
  RETURN NEW;
END $$;
CREATE TRIGGER arac_km_saglik AFTER INSERT OR UPDATE OF km ON arac FOR EACH ROW EXECUTE FUNCTION trg_km();

-- Gün değişmişse sorgu anında tazelenir. Bakım kaydı yoksa puan NULL kalır.
CREATE VIEW v_arac AS SELECT a.*,m.ad AS musteri,m.tel,
   CASE WHEN s.hesap_gunu=current_date THEN s.puan ELSE fn_saglik(a.id) END AS puan
   FROM arac a JOIN musteri m ON m.id=a.sahibi LEFT JOIN saglik s ON s.arac_id=a.id;

CREATE FUNCTION fn_yapan() RETURNS integer LANGUAGE sql STABLE AS $$
 SELECT nullif(current_setting('piston.kullanici',true),'')::integer
$$;
-- Satırı kilitle ve defter kaydını stok değişimiyle birlikte yaz.
CREATE FUNCTION fn_stok(pid integer, degisim integer, sebep text,eid integer DEFAULT NULL) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE elde integer;
BEGIN
  SELECT stok INTO STRICT elde FROM parca WHERE id=pid FOR UPDATE;
  IF elde+degisim<0 THEN
    RAISE EXCEPTION 'Stok yetersiz. Elde % adet var, bu işlem için % adet gerekiyor. Miktarı değiştirin veya stok girişi yapın.',elde,-degisim;
  END IF;
  IF degisim=0 THEN RETURN; END IF;
  UPDATE parca SET stok=stok+degisim,surum=surum+1 WHERE id=pid;
  INSERT INTO stok_hareket(parca_id,emir_id,fark,kalan,neden,yapan)
   VALUES(pid,eid,degisim,elde+degisim,sebep,fn_yapan());
END $$;

CREATE FUNCTION trg_kalem() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE e emir; p parca; fark integer; eski v_son_bakim; kullanim numeric;
BEGIN
  SELECT * INTO STRICT e FROM emir WHERE id=coalesce(NEW.emir_id,OLD.emir_id) FOR UPDATE;
  IF e.durum<>'TASLAK' THEN RAISE EXCEPTION 'Parça değişikliği için önce teklifi taslağa alın.'; END IF;
  IF TG_OP='DELETE' THEN
    PERFORM fn_stok(OLD.parca_id,OLD.adet,'İş emrinden çıkarıldı',e.id);
    RETURN OLD;
  END IF;
  IF TG_OP='UPDATE' AND (NEW.parca_id,NEW.emir_id)<>(OLD.parca_id,OLD.emir_id) THEN
    RAISE EXCEPTION 'Satır anahtarı değiştirilemez.';
  END IF;
  SELECT * INTO STRICT p FROM parca WHERE id=NEW.parca_id FOR UPDATE;
  IF TG_OP='INSERT' THEN
    NEW.birim:=p.fiyat; NEW.kod:=p.kod; NEW.parca_ad:=p.ad;
    NEW.omur_km:=p.omur_km; NEW.gun:=p.gun; fark:=NEW.adet;
  ELSE
    NEW.birim:=OLD.birim; NEW.kod:=OLD.kod; NEW.parca_ad:=OLD.parca_ad;
    NEW.omur_km:=OLD.omur_km; NEW.gun:=OLD.gun; fark:=NEW.adet-OLD.adet;
  END IF;
  PERFORM fn_stok(p.id,-fark,CASE WHEN fark>0 THEN 'İş emrine ayrıldı' ELSE 'Adet azaltıldı' END,e.id);
  SELECT * INTO eski FROM v_son_bakim WHERE arac_id=e.arac_id AND parca_id=p.id;
  kullanim:=fn_oran(e.km-eski.ilk_km,current_date-eski.tarih,eski.omur_km,eski.gun);
  NEW.erken:=coalesce(kullanim<0.50,false);
  DELETE FROM ihtiyac WHERE emir_id=e.id AND parca_id=p.id;
  RETURN NEW;
END $$;
CREATE TRIGGER kalem_stok_ve_erken BEFORE INSERT OR UPDATE OR DELETE ON kalem FOR EACH ROW EXECUTE FUNCTION trg_kalem();

CREATE VIEW v_emir AS SELECT e.*,a.plaka,a.marka,a.model,a.musteri,a.tel,a.sahibi,u.ad AS usta,
  coalesce(k.toplam,0) AS parca_toplam,e.iscilik+coalesce(k.toplam,0) AS toplam,coalesce(k.erken,false) AS erken,
  coalesce(o.odenen,0) AS odenen,f.tutar-coalesce(o.odenen,0) AS bakiye
  FROM emir e JOIN v_arac a ON a.id=e.arac_id JOIN hesap u ON u.id=e.usta_id
  LEFT JOIN (SELECT emir_id,sum(adet*birim) AS toplam,bool_or(erken) AS erken FROM kalem GROUP BY emir_id) k ON k.emir_id=e.id
  LEFT JOIN fatura f ON f.emir_id=e.id
  LEFT JOIN (SELECT emir_id,sum(miktar) AS odenen FROM odeme GROUP BY emir_id) o ON o.emir_id=e.id;

CREATE PROCEDURE sp_kapat(eid integer) LANGUAGE plpgsql AS $$
DECLARE e emir;
BEGIN
  SELECT * INTO STRICT e FROM emir WHERE id=eid FOR UPDATE;
  IF e.durum<>'HAZIR' THEN RAISE EXCEPTION 'Sadece teslimata hazır iş emri kapatılabilir.'; END IF;
  PERFORM 1 FROM arac WHERE id=e.arac_id FOR UPDATE;
  UPDATE emir SET kapanis=localtimestamp,durum='KAPALI',surum=surum+1 WHERE id=eid;
  INSERT INTO fatura(emir_id,tutar,musteri_ad,tel,arac_bilgi,servis,iletisim)
    SELECT v.id,v.toplam,v.musteri,v.tel,concat_ws(' · ',v.plaka,v.marka||' '||v.model),i.ad,
           concat_ws(' · ',nullif(i.tel,''),nullif(i.adres,'')) FROM v_emir v CROSS JOIN isletme i WHERE v.id=eid;
  PERFORM fn_puan_yaz(e.arac_id);
  INSERT INTO olay(emir_id,yapan,aciklama) VALUES(eid,fn_yapan(),'Araç teslim edildi ve servis fişi oluşturuldu.');
END $$;

CREATE PROCEDURE sp_iptal(eid integer,sebep text) LANGUAGE plpgsql AS $$
DECLARE e emir; k kalem;
BEGIN
  SELECT * INTO STRICT e FROM emir WHERE id=eid FOR UPDATE;
  IF e.durum NOT IN ('TASLAK','ONAY') THEN RAISE EXCEPTION 'Yalnızca onarım öncesinde iptal yapılabilir.'; END IF;
  FOR k IN SELECT * FROM kalem WHERE emir_id=eid ORDER BY parca_id LOOP
    PERFORM fn_stok(k.parca_id,k.adet,'İptal iadesi',eid);
  END LOOP;
  DELETE FROM ihtiyac WHERE emir_id=eid;
  UPDATE emir SET durum='IPTAL',kapanis=localtimestamp,surum=surum+1 WHERE id=eid;
  INSERT INTO olay(emir_id,yapan,aciklama) VALUES(eid,fn_yapan(),'İptal · '||sebep);
END $$;
CREATE FUNCTION trg_tahsilat() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE kalan numeric;
BEGIN
  PERFORM 1 FROM fatura WHERE emir_id=NEW.emir_id FOR UPDATE;
  SELECT bakiye INTO STRICT kalan FROM v_emir WHERE id=NEW.emir_id;
  IF NEW.miktar>kalan THEN RAISE EXCEPTION 'Ödeme kalan tutarı aşıyor. Kalan % TL.',kalan; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER tahsilat_limit BEFORE INSERT ON odeme FOR EACH ROW EXECUTE FUNCTION trg_tahsilat();

-- Raporlar işlem süresince geçerli geçici sonuçlar üretir. Aynı oturumda SELECT ile okunur.
CREATE PROCEDURE sp_riskli() LANGUAGE plpgsql AS $$
BEGIN
 CREATE TEMP TABLE risk_sonuc ON COMMIT DROP AS
 SELECT a.id,a.plaka,a.marka,a.model,a.musteri,a.tel,a.puan,b.parca_ad,b.kalan_km,b.kalan_gun,b.oran
 FROM v_arac a JOIN v_bakim b ON b.arac_id=a.id WHERE b.oran>=0.80;
END $$;
CREATE PROCEDURE sp_maliyet(bas date,son date) LANGUAGE plpgsql AS $$
BEGIN
 IF son<bas THEN RAISE EXCEPTION 'Tarih aralığı geçersiz.'; END IF;
 CREATE TEMP TABLE maliyet_sonuc ON COMMIT DROP AS
 WITH tutarlar AS (
  SELECT a.id,a.plaka,a.marka,a.model,count(*) AS ziyaret,sum(f.tutar) AS toplam
  FROM arac a JOIN emir e ON e.arac_id=a.id JOIN fatura f ON f.emir_id=e.id
  WHERE f.tarih>=bas AND f.tarih<son+1 GROUP BY a.id
 )
 SELECT *,round(avg(toplam) OVER grup,2) AS ortalama,count(*) OVER grup AS sayi FROM tutarlar
 WINDOW grup AS (PARTITION BY lower(trim(marka)),lower(trim(model)));
END $$;

-- Revizyon olsa da müşteriye hangi tutarın sunulduğu ve kabul kaynağı korunur.
CREATE TABLE teklif(
 id serial PRIMARY KEY, emir_id integer NOT NULL REFERENCES emir,
 isler varchar(800) NOT NULL, iscilik numeric(12,2) NOT NULL, sunan integer REFERENCES hesap,
 sunum timestamp NOT NULL DEFAULT localtimestamp, karar text NOT NULL DEFAULT 'BEKLIYOR'
   CHECK(karar IN ('BEKLIYOR','ONAY','REVIZE','IPTAL')),
 kaynak varchar(250), karar_zamani timestamp, kaydeden integer REFERENCES hesap
);
CREATE UNIQUE INDEX tek_bekleyen ON teklif(emir_id) WHERE karar='BEKLIYOR';
CREATE TABLE teklif_kalem(
 teklif_id integer REFERENCES teklif, parca_id integer REFERENCES parca,
 ad varchar(90) NOT NULL, birim numeric(12,2) NOT NULL, adet integer NOT NULL,
 PRIMARY KEY(teklif_id,parca_id)
);
CREATE FUNCTION trg_teklif() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE tid integer;
BEGIN
 IF NEW.durum='ONAY' THEN
   INSERT INTO teklif(emir_id,isler,iscilik,sunan) VALUES(NEW.id,NEW.isler,NEW.iscilik,fn_yapan()) RETURNING id INTO tid;
   INSERT INTO teklif_kalem SELECT tid,parca_id,parca_ad,birim,adet FROM kalem WHERE emir_id=NEW.id;
 ELSIF OLD.durum='ONAY' THEN
   UPDATE teklif SET karar=CASE NEW.durum WHEN 'ISLEM' THEN 'ONAY' WHEN 'IPTAL' THEN 'IPTAL' ELSE 'REVIZE' END,
     kaynak=NEW.onay,karar_zamani=localtimestamp,kaydeden=fn_yapan()
     WHERE emir_id=NEW.id AND karar='BEKLIYOR';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER teklif_arsivi AFTER UPDATE OF durum ON emir
 FOR EACH ROW WHEN (NEW.durum IS DISTINCT FROM OLD.durum) EXECUTE FUNCTION trg_teklif();

CREATE VIEW v_teklif AS
 SELECT t.*,t.iscilik+coalesce(sum(k.adet*k.birim),0) AS toplam,
   string_agg(k.ad||' × '||k.adet||' ('||k.birim||' TL)',', ' ORDER BY k.parca_id) AS parcalar
 FROM teklif t LEFT JOIN teklif_kalem k ON k.teklif_id=t.id GROUP BY t.id;
