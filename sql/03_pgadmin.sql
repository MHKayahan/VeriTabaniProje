-- pgAdmin 4 | piston_demo > Query Tool
-- Sunumda her sorguyu ayrı seçip F5 ile çalıştırın. İşlemler veri değiştirmez.
SELECT current_database() AS veritabani, current_user AS kullanici, inet_server_port() AS port;

-- Uygulamada müşteri, araç veya iş emri ekledikten sonra ilgili sorguyu tekrar çalıştırın.
SELECT id,ad,tel FROM musteri ORDER BY id DESC LIMIT 15;
SELECT id,plaka,marka,model,musteri,km,puan FROM v_arac ORDER BY id DESC;
SELECT id,plaka,usta,durum,parca_toplam,iscilik,toplam,odenen,bakiye FROM v_emir ORDER BY id DESC LIMIT 25;

-- Stokta önceki ve sonraki adedi izleyin.
SELECT id,kod,ad,stok,esik,fiyat,omur_km,gun FROM parca ORDER BY id;
SELECT h.id,p.kod,h.emir_id,h.fark,h.kalan,h.neden,h.zaman
FROM stok_hareket h JOIN parca p ON p.id=h.parca_id ORDER BY h.id DESC LIMIT 15;
SELECT e.id,e.plaka,k.parca_ad,k.adet,k.birim,k.erken FROM v_emir e
JOIN kalem k ON k.emir_id=e.id ORDER BY e.id DESC;

-- Sağlık puanı, kalan ömür ve teklif geçmişi.
SELECT a.plaka,b.parca_ad,b.ilk_km,a.km,b.tarih,b.kalan_km,b.kalan_gun,
  round(100*b.oran,1) AS kullanim_yuzdesi,fn_saglik(a.id) AS puan
FROM v_bakim b JOIN arac a ON a.id=b.arac_id ORDER BY a.id;
SELECT id,emir_id,sunum,toplam,karar,kaynak FROM v_teklif ORDER BY id DESC;
SELECT * FROM fatura ORDER BY tarih DESC;
SELECT * FROM odeme ORDER BY id DESC;

-- BEGIN, CALL ve SELECT satırlarını birlikte çalıştırın. Sonucu inceledikten sonra
-- COMMIT satırını ayrıca çalıştırın. Geçici tablolar işlem sonunda silinir.
BEGIN;
CALL sp_riskli();
SELECT * FROM pg_temp.risk_sonuc ORDER BY oran DESC;
COMMIT;

BEGIN;
CALL sp_maliyet(current_date-365,current_date);
SELECT * FROM pg_temp.maliyet_sonuc ORDER BY marka,model,toplam;
COMMIT;

-- Sunumda gerçek tetikleyici, prosedür ve fonksiyonları gösterin.
SELECT tgname,pg_get_triggerdef(oid,true) FROM pg_trigger
WHERE NOT tgisinternal AND tgrelid IN ('arac'::regclass,'emir'::regclass,'kalem'::regclass,'odeme'::regclass);
SELECT pg_get_functiondef('trg_kalem()'::regprocedure);
SELECT pg_get_functiondef('sp_kapat(integer)'::regprocedure);
SELECT pg_get_functiondef('fn_saglik(integer)'::regprocedure);
