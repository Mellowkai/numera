#!/system/bin/sh
set -e

ROOT=/data/data/com.dsharnessmobile.shell/files/home/.dsh/workspaces/incoming/app
TOOLS=/data/data/com.dsharnessmobile.shell/files/home/.dsh/workspaces/incoming/tools/bin
SDK=/data/data/com.dsharnessmobile.shell/files/home/.dsh/workspaces/incoming/sdk/android-35/android.jar
OUT=$ROOT/build

export PATH="$TOOLS:/data/data/com.dsharnessmobile.shell/files/usr/bin:/system/bin"
export LD_LIBRARY_PATH="/data/data/com.dsharnessmobile.shell/files/usr/lib"

rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex" "$OUT/res"

echo "[1/6] aapt2 compile"
aapt2 compile --dir "$ROOT/res" -o "$OUT/res.zip"

echo "[2/6] aapt2 link"
aapt2 link \
  -o "$OUT/unsigned.apk" \
  -I "$SDK" \
  --manifest "$ROOT/AndroidManifest.xml" \
  -A "$ROOT/assets" \
  --java "$OUT/gen" \
  --min-sdk-version 23 \
  --target-sdk-version 34 \
  --version-code 32 \
  --version-name 5.0 \
  "$OUT/res.zip"

echo "[3/6] javac"
javac -source 8 -target 8 -encoding UTF-8 \
  -classpath "$SDK" \
  -d "$OUT/classes" \
  $(find "$ROOT/java" -name "*.java") 2>&1 | grep -v "bootstrap class path" || true

echo "[4/6] d8"
find "$OUT/classes" -name '*.class' > "$OUT/classlist.txt"
echo "    classes: $(wc -l < "$OUT/classlist.txt")"
d8 --lib "$SDK" --min-api 23 --output "$OUT/dex" $(cat "$OUT/classlist.txt")

echo "[5/6] package dex"
(cd "$OUT/dex" && zip -q "$OUT/unsigned.apk" classes.dex)

echo "[6/6] sign"
if [ ! -f "$ROOT/xiaoxu.keystore" ]; then
  keytool -genkeypair -keystore "$ROOT/xiaoxu.keystore" \
    -alias xiaoxu -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass ${KEYSTORE_PASS} -keypass ${KEYSTORE_PASS} \
    -dname "CN=XiaoXu, OU=Mobile, O=XiaoXu App, L=Shanghai, C=CN" >/dev/null 2>&1
fi
apksigner sign \
  --ks "$ROOT/xiaoxu.keystore" \
  --ks-pass pass:${KEYSTORE_PASS} \
  --key-pass pass:${KEYSTORE_PASS} \
  --ks-key-alias xiaoxu \
  --out "$ROOT/xiaoxu-5.0.apk" \
  "$OUT/unsigned.apk"

echo "OK: $ROOT/xiaoxu-5.0.apk"
ls -lh "$ROOT/xiaoxu-5.0.apk"
