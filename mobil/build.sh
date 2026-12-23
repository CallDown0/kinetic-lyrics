#!/usr/bin/env bash
# Kinetik Klip Android uygulamasını derler: mobil/build/KinetikKlip.apk
# Motor dosyaları (kinetik.js, three.bundle.js, gsap, fontlar, project.json) ../wallpaper'dan alınır; önce `node engine/build.js`.
# Gerekenler: JDK 11+, Android SDK (build-tools ve bir platform), zip.
#   ANDROID_HOME   SDK klasörü (ör. C:/Users/<ad>/AppData/Local/Android/Sdk)
#   KK_KEYSTORE    imza anahtarı (.jks); KK_KS_PASS parolası. Güncelleme olarak kurulabilmesi için hep aynı anahtar kullanılmalı.
#   yoksa: keytool -genkeypair -keystore kk.jks -alias kk -keyalg RSA -keysize 2048 -validity 10000
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_HOME:?ANDROID_HOME ayarlı değil}"; : "${KK_KEYSTORE:?KK_KEYSTORE ayarlı değil}"; : "${KK_KS_PASS:?KK_KS_PASS ayarlı değil}"
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
AJ=$(ls -d "$ANDROID_HOME"/platforms/android-* | sort -V | tail -1)/android.jar
PKG=com/ferhat/kinetikklip
rm -rf build; mkdir -p build/assets/app build/gen build/classes build/dex
cp app/index.html app/app.js build/assets/app/
for f in kinetik.js three.bundle.js gsap.min.js fonts.js hece.js project.json; do cp "../wallpaper/$f" build/assets/app/; done
[ -f ../wallpaper/mcdoku.js ] && cp ../wallpaper/mcdoku.js build/assets/app/ || true   # kişisel: orijinal MC dokuları (depoda yok)
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/base.apk -I "$AJ" --manifest AndroidManifest.xml -A build/assets --java build/gen \
  --min-sdk-version 26 --target-sdk-version 34 --version-code "${KK_VERSION_CODE:-1}" --version-name "${KK_VERSION:-1.0}" build/res.zip
javac -nowarn -source 11 -target 11 -cp "$AJ" -d build/classes build/gen/$PKG/R.java src/$PKG/MainActivity.java
"$BT/d8" --lib "$AJ" --min-api 26 --release --output build/dex $(find build/classes -name '*.class')
cp build/base.apk build/unsigned.apk
(cd build/dex && zip -q ../unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk
"$BT/apksigner" sign --ks "$KK_KEYSTORE" --ks-pass "pass:$KK_KS_PASS" --out build/KinetikKlip.apk build/aligned.apk
"$BT/apksigner" verify build/KinetikKlip.apk
echo "tamam: mobil/build/KinetikKlip.apk"
