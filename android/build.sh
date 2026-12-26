#!/bin/bash
# 시험 앱 만들기: bash android/build.sh  → $OUT/onjigi-ptt-test.apk. 서명 열쇠는 저장소에 넣지 않는다($KEY)
set -e; cd "$(dirname "$0")"; SDK=${ANDROID_HOME:-/opt/asdk}; B=$SDK/build-tools/35.0.0; J=$SDK/platforms/android-34/android.jar; OUT=${OUT:-/tmp/onj-apk}; KEY=${KEY:-$HOME/.onjigi/ptt.jks}; W=$(mktemp -d); mkdir -p "$OUT" "$(dirname "$KEY")"
[ -f "$KEY" ] || keytool -genkeypair -keystore "$KEY" -alias ptt -storepass onjigi-ptt -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=ON-jigi" 2>/dev/null; chmod 600 "$KEY"
$B/aapt2 compile --dir res -o $W/res.zip; $B/aapt2 link -o $W/a.apk -I $J --manifest AndroidManifest.xml --java $W/gen $W/res.zip
javac -nowarn -source 11 -target 11 -encoding UTF-8 -classpath $J -d $W/c src/onjigi/ptt/*.java $W/gen/onjigi/ptt/R.java 2>&1 | grep -v "^Picked\|^Note\|warning" || true
$B/d8 --release --min-api 26 --lib $J --output $W $(find $W/c -name '*.class') 2>&1 | grep -v ^Picked || true
(cd $W && zip -qj a.apk classes.dex); $B/zipalign -f 4 $W/a.apk $W/b.apk; $B/apksigner sign --ks "$KEY" --ks-pass pass:onjigi-ptt --out "$OUT/onjigi-ptt-test.apk" $W/b.apk; rm -rf $W; $B/apksigner verify --verbose "$OUT/onjigi-ptt-test.apk" 2>/dev/null | head -4; ls -la "$OUT"
