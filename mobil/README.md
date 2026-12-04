# Kinetik Klip — Android uygulaması

Aynı motorun (`engine/` → `wallpaper/kinetik.js`) telefon sürümü. Uygulama tek bir tam ekran sayfadır; motor Wallpaper Engine
için yazıldığından `app/app.js` o API'leri taklit eder ve müziği sağlar:

- **Arama** YouTube Music kataloğunda yapılır; yalnızca zamanlı sözü bulunan şarkılar listelenir (LRCLIB, yoksa lrcmux).
- **Ses** gizli bir YouTube çalarından gelir; video görünmez.
- **Sıra boşalınca** çalan şarkının YouTube Music radyosundan sözlü şarkılar eklenir; gömmeye kapalı olanlar atlanır.
- Ekrana dokununca kontroller açılır: arama, sıra, ayarlar (motorun `project.json` özellikleri), oynat/duraklat, sonraki, konum.
- **Gerçek ses tepkisi:** uygulama telefonun çaldığı sesin spektrumunu okur (Android `Visualizer`, mikrofon izni ister; ses
  kaydedilmez) ve motora verir. İzin yoksa ya da cihaz desteklemiyorsa ritim kelimelerin söylendiği anlardan üretilir (`KK.motor`).
- **Arka planda çalma:** müzik çalarken bir ön plan hizmeti bildirim ve kilit ekranı düğmelerini gösterir (oynat/duraklat, sonraki,
  sarma; kulaklık düğmeleri dahil); ekran kapalıyken ve başka uygulamadayken çalma sürer, şarkı bitince sıradaki başlar.
- **Kitaplık:** favoriler ve çalma listeleri telefonda saklanır; listeden çalınca devamı sıraya girer.
- **Video kaydı:** şarkının 15 / 30 / 60 saniyelik bölümü dikey video (MP4, yoksa WebM) olarak Filmler › Kinetik Klip'e yazılır.
  Müzik de eklenir (Android 10+): telefonun çaldığı ses Android'in ekran kaydı izniyle yakalanır (her kayıtta sorulur) ve
  kayıt bitince videoyla birleştirilir. İzin verilmezse ya da birleştirme olmazsa video sessiz kaydedilir. Kişisel kullanım içindir.

## Yapı

```
app/index.html   sahne (motorun tuvalleri) + dokunmatik arayüz
app/app.js       WE API taklidi, YouTube Music araması/radyosu, söz denetimi, sıra, gizli çalar
src/…/MainActivity.java   WebView kabuğu: sayfayı https://appassets.androidplatform.net/app/ adresinden sunar
                          (YouTube çaları geçerli bir kaynak adresi ister); KKNative köprüsü YouTube Music isteklerini
                          ve kapak resimlerini uygulamadan yollar (tarayıcı CORS'una takılmaz)
res/             simge ve tema
src/…/PlayService.java    çalarken ön plan hizmeti: bildirim, kilit ekranı, kulaklık düğmeleri
build.sh         Gradle'sız derleme (aapt2 + javac + d8 + apksigner)
```

Motor dosyaları depoda iki kez tutulmaz: `build.sh` onları `../wallpaper/`'dan kopyalar.

## Derleme

```bash
node engine/build.js                       # motor değiştiyse
export ANDROID_HOME=…  KK_KEYSTORE=kk.jks  KK_KS_PASS=…
bash mobil/build.sh                        # → mobil/build/KinetikKlip.apk
```

Android 8+ (API 26). İmza anahtarı (`*.jks`) depoya konmaz; güncellemenin eskisinin üstüne kurulabilmesi için hep aynı anahtar kullanılmalıdır.

## Sınırlar

- YouTube Music'in iç arayüzü kullanılır; YouTube değişirse `app.js`'teki arama/radyo ayrıştırması güncellenmelidir.
- Kelime senkronu servisi (WhisperX) telefonda yoktur: sözler kaynağın verdiği zamanlarla (satır ya da kelime) oynar.
- Gerçek ses tepkisi cihazın çıkış karışımını okur; bazı cihazlar buna izin vermez (o zaman sözlerden üretilen ritme dönülür).
- Arka planda çalma ve gizli çalar YouTube'un gömülü çalar koşullarıyla bağdaşmaz; uygulama kişisel kullanım içindir, mağazaya konmaz.
- Kişisel kullanım için tasarlandı.
