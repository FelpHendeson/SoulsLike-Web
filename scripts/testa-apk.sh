#!/usr/bin/env bash
# Instala o APK no emulador ligado, abre o jogo e falha se ele cair ou não mostrar a sala de laboratório.
set -euo pipefail
apk=$1
id=br.com.felphendeson.rodadasalmas.torres.teste
mkdir -p emulador
adb install -r "$apk"
adb logcat -c
adb shell am start -W -n "$id/br.com.felphendeson.rodadasalmas.MainActivity"
achou=
for _ in $(seq 1 24); do
  sleep 5
  adb shell uiautomator dump /sdcard/tela.xml >/dev/null 2>&1 || true
  adb pull /sdcard/tela.xml emulador/tela.xml >/dev/null 2>&1 || true
  if grep -qi 'Laborat' emulador/tela.xml 2>/dev/null; then achou=1; break; fi
done
adb exec-out screencap -p > emulador/titulo.png
if [ -n "$achou" ]; then
  # Entra no laboratório, que monta a arena 3D e um boneco no APK.
  read -r x1 y1 x2 y2 < <(tr '>' '\n' < emulador/tela.xml | grep -m1 'Laborat' | grep -o 'bounds="[^"]*"' | grep -oE '[0-9]+' | tr '\n' ' ') || true
  adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
  arena=
  for _ in $(seq 1 24); do
    sleep 5
    adb shell uiautomator dump /sdcard/tela.xml >/dev/null 2>&1 || true
    adb pull /sdcard/tela.xml emulador/tela.xml >/dev/null 2>&1 || true
    if grep -qi 'Alvos vivos' emulador/tela.xml 2>/dev/null; then arena=1; break; fi
  done
  adb exec-out screencap -p > emulador/arena.png
  [ -n "$arena" ] || { echo 'O HUD do laboratório não apareceu.'; exit 1; }
fi
adb logcat -d > emulador/registro.txt
grep -E 'RodaDasAlmas|FATAL EXCEPTION|chromium' emulador/registro.txt | tail -30 || true
adb shell pidof "$id"
if grep -q 'RodaDasAlmas:' emulador/registro.txt; then echo 'O jogo registrou erros.'; exit 1; fi
[ -n "$achou" ] || { echo 'A tela de título não apareceu.'; exit 1; }
