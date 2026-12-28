-- Yalnızca piston_demo. Hesapların kişisel tuzlu parolaları Java'da hazırlanır.
UPDATE isletme SET ad='Piston Oto Servis',tel='0312 000 00 00',adres='İvedik OSB, Ankara';
INSERT INTO musteri(ad,tel) VALUES
('Elif Kaya','05000000001'),('Mert Yıldız','05000000002'),('Selin Aydın','05000000003'),
('Efe Kılıç','05000000004'),('Aslı Çetin','05000000005'),('Emre Arslan','05000000006'),
('Ayşe Şahin','05000000007'),('Deniz Güner','05000000008'),('Burak Yalçın','05000000009'),('Oya Eren','05000000010');
INSERT INTO arac(sahibi,plaka,marka,model,yil,km) VALUES
(1,'06EK202','Renault','Clio',2021,40000),(2,'06BK101','Renault','Clio',2020,40000),
(3,'34CN303','Fiat','Egea',2023,30000),(4,'06EF404','Volkswagen','Golf',2019,82500),
(5,'06AC505','Toyota','Corolla',2022,47200),(6,'06EA606','Ford','Focus',2018,98750),
(7,'06AS707','Honda','Civic',2021,61100),(8,'06DG808','Hyundai','i20',2020,19200),
(9,'06BY909','Opel','Astra',2019,80200),(10,'06OE010','Ford','Focus',2019,53200),
(1,'06EK204','Fiat','Egea',2024,10100);
INSERT INTO parca(kod,ad,fiyat,esik,omur_km,gun) VALUES
('FLT-101','Yağ filtresi',350,4,10000,365),('OIL-530','Motor yağı 5W-30 · 4 L',1650,3,10000,365),
('FLT-203','Hava filtresi',450,4,15000,365),('BRK-421','Ön fren balatası',1890,3,40000,730),
('FLT-307','Polen filtresi',380,2,15000,365),('BEL-056','Triger seti',4750,2,90000,1825),
('IGN-017','Ateşleme bujisi',290,6,30000,NULL),('CLN-021','Fren temizleyici',160,4,NULL,NULL),
('BAT-060','Akü 60 Ah',3200,2,NULL,1095),('BRK-207','Fren hidroliği',490,3,NULL,730),
('WIP-112','Silecek takımı',650,3,NULL,365),('FLT-405','Yakıt filtresi',740,3,30000,730);
SELECT fn_stok(id,(ARRAY[24,17,2,6,4,0,20,12,1,8,5,12])[id],'Açılış sayımı') FROM parca;

-- Taslak, tetikleyici ve kapatma gerçek akıştaki gibi kullanılır.
DO $$
DECLARE i integer; n integer; onceki integer; kart integer;
BEGIN
 FOR i IN 1..5 LOOP
   onceki:=(ARRAY[388,220,35,153,72])[i];
   kart:=(ARRAY[1,2,3,4,11])[i];
   INSERT INTO emir(arac_id,usta_id,talep,km,iscilik,isler,acilis,sonuc,onay)
    SELECT id,2,'Periyodik bakım',km,500,'Filtre ve yağ kontrolü',localtimestamp-onceki*interval '1 day'-interval '2 hours',
    'Kontroller tamamlandı. Değişen parçalar fişte listelenmiştir.','Serviste onay' FROM arac WHERE id=kart RETURNING id INTO n;
   INSERT INTO kalem(emir_id,parca_id,adet) VALUES(n,1,1);
   IF i IN (2,4) THEN INSERT INTO kalem(emir_id,parca_id,adet) VALUES(n,2,1); END IF;
   UPDATE emir SET durum='ONAY' WHERE id=n;
   UPDATE emir SET durum='ISLEM' WHERE id=n;
   UPDATE emir SET durum='HAZIR' WHERE id=n;
   UPDATE teklif SET sunum=localtimestamp-onceki*interval '1 day'-interval '90 minutes',
        karar_zamani=localtimestamp-onceki*interval '1 day'-interval '80 minutes' WHERE emir_id=n;
   CALL sp_kapat(n);
   UPDATE emir SET kapanis=localtimestamp-onceki*interval '1 day' WHERE id=n;
   UPDATE fatura SET tarih=localtimestamp-onceki*interval '1 day' WHERE emir_id=n;
   UPDATE olay SET zaman=localtimestamp-onceki*interval '1 day' WHERE emir_id=n;
   UPDATE stok_hareket SET zaman=localtimestamp-onceki*interval '1 day' WHERE emir_id=n;
   INSERT INTO odeme(emir_id,miktar,yontem,zaman) SELECT n,tutar-CASE WHEN i=3 THEN 250 ELSE 0 END,'KART',tarih FROM fatura WHERE emir_id=n;
 END LOOP;
END $$;
UPDATE stok_hareket SET zaman=localtimestamp-interval '400 days' WHERE emir_id IS NULL;
UPDATE arac SET km=km+(ARRAY[4100,8500,1200,6400,0,0,0,0,0,0,2300])[id];

INSERT INTO emir(arac_id,usta_id,talep,km,teslim,acilis)
 SELECT id,CASE WHEN id IN (4,6) THEN 3 ELSE 2 END,
 (ARRAY['Yıllık bakım ve yağ değişimi','Frenlerden ses geliyor','Motor arıza ışığı yanıyor',
 'Klima ve polen filtresi kontrolü','Akü ve şarj sistemi kontrolü','Ön takımda titreşim var'])[id],
 km,current_date+time '11:30'+id*interval '1 hour',localtimestamp-(7-id)*interval '40 minutes'
 FROM arac WHERE id<=6 ORDER BY id;
INSERT INTO kalem(emir_id,parca_id,adet) VALUES (6,1,1),(6,2,1),(7,4,1),(9,5,1),(10,9,1);
UPDATE emir SET durum='ONAY',iscilik=650,isler='Motor yağı ve yağ filtresinin değişimi, sıvı seviyelerinin kontrolü' WHERE id=6;
UPDATE emir SET durum='ONAY',iscilik=850,isler='Ön balata değişimi ve fren testi',onay='Serviste onay' WHERE id=7;
UPDATE emir SET durum='ONAY',iscilik=450,isler='Klima bakımı',sonuc='Polen filtresi yenilendi ve klima kontrol edildi.',onay='Telefonla onay' WHERE id=9;
UPDATE emir SET durum='ONAY',iscilik=350,isler='Akü değişimi',onay='Serviste onay' WHERE id=10;
UPDATE emir SET durum='ISLEM' WHERE id IN (7,9,10);
UPDATE emir SET durum='HAZIR' WHERE id=9;
INSERT INTO olay(emir_id,yapan,aciklama,zaman) SELECT id,1,'Araç kabul edildi.',acilis FROM emir WHERE kapanis IS NULL;
INSERT INTO olay(emir_id,yapan,aciklama) VALUES(6,2,'Teklif müşteriye iletildi.'),(7,1,'Serviste onay alındı.'),(9,3,'Araç teslimata hazır.'),(10,1,'Telefonla onay alındı.');
INSERT INTO randevu(arac_id,zaman,talep,durum) VALUES
 (7,current_date+time '10:30','Periyodik bakım','PLAN'),
 (8,current_date+time '13:00','Yağ değişimi','PLAN'),
 (9,current_date+time '14:30','Fren kontrolü','TALEP'),
 (10,current_date+time '16:00','Lastik değişimi','PLAN'),
 (11,current_date+1+time '11:00','Yıllık bakım','TALEP');
