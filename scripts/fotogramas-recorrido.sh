#!/usr/bin/env bash
# Convierte los tramos del recorrido (vídeos de Higgsfield) en la secuencia de fotogramas WebP
# que dibuja la escena Recorrido de la portada.
#   uso: scripts/fotogramas-recorrido.sh <fotogramas> tramo1.mp4 [tramo2.mp4 ...]
# Salida: apps/web/public/media/recorrido/{grande,movil}/001.webp ... y poster.webp
# En móvil, recorte vertical (3:4) del centro a la resolución original del vídeo.
set -euo pipefail
N=$1; shift
DESTINO=apps/web/public/media/recorrido
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# 1) Unir los tramos en un solo vídeo continuo.
for f in "$@"; do echo "file '$(cd "$(dirname "$f")" && pwd -W 2>/dev/null || pwd)/$(basename "$f")'"; done > "$TMP/lista.txt"
ffmpeg -loglevel error -f concat -safe 0 -i "$TMP/lista.txt" -an -c:v libx264 -crf 14 "$TMP/todo.mp4"

# 2) Sacar N fotogramas repartidos por igual en toda la duración.
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMP/todo.mp4")
FPS=$(python -c "print($N/$DUR)")
rm -rf "$DESTINO"; mkdir -p "$DESTINO/grande" "$DESTINO/movil"
ffmpeg -loglevel error -i "$TMP/todo.mp4" -vf "fps=$FPS,scale=1280:-2:flags=lanczos" -frames:v "$N" -c:v libwebp -quality 46 "$DESTINO/grande/%03d.webp"
ffmpeg -loglevel error -i "$TMP/todo.mp4" -vf "fps=$FPS,crop=540:720" -frames:v "$N" -c:v libwebp -quality 55 "$DESTINO/movil/%03d.webp"
cp "$DESTINO/grande/001.webp" "$DESTINO/poster.webp"

echo "Fotogramas: $(ls "$DESTINO/grande" | wc -l) — grande $(du -sh "$DESTINO/grande" | cut -f1), móvil $(du -sh "$DESTINO/movil" | cut -f1)"
