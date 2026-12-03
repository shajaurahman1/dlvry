#!/usr/bin/env bash
# Build a vertical (1080x1920) B-roll reel from MOVEBY phone screen recordings.
# Usage: build.sh <work_dir> <out.mp4> <scene> [<scene> ...]
#   scene = "recording.mp4|start_s|length_s|caption_id|hide_filter"
#   caption_id matches a #cN section in assets.html (c1..c5).
#   hide_filter is an optional ffmpeg filter chain ending in "," that covers
#   private info (GPS coordinates, phone numbers) in the source's 720x1600 pixels,
#   e.g. "drawbox=x=195:y=578:w=362:h=40:color=white:t=fill,"
# The end card (#end in assets.html) is appended automatically.
set -euo pipefail
DIR=$(cd "$(dirname "$0")" && pwd)
WORK=$1; OUT=$2; shift 2
mkdir -p "$WORK"
cp "$DIR/assets.html" "$DIR/logo-white.png" "$WORK/"
(cd /tmp && node "$DIR/assets.cjs" "$WORK")

i=0; inputs=(); durs=()
for scene in "$@"; do
  IFS='|' read -r src ss len cap hide <<<"$scene"
  i=$((i+1))
  ffmpeg -v error -y -ss "$ss" -t "$len" -i "$src" \
    -loop 1 -i "$WORK/bg.png" -loop 1 -i "$WORK/mask.png" -loop 1 -i "$WORK/frame.png" -loop 1 -i "$WORK/$cap.png" \
    -filter_complex "
    [0:v]fps=30,setpts=PTS-STARTPTS,${hide}crop=720:1425:0:80,scale=740:1464,pad=1080:1920:170:330:black,format=rgba[scr];
    [2:v]format=gray,scale=1080:1920[m];[scr][m]alphamerge[scrm];
    [1:v]format=rgba[bg];[bg][scrm]overlay=0:0[a];[a][3:v]overlay=0:0[b];
    [4:v]format=rgba,fade=t=in:st=0:d=0.35:alpha=1[c];[b][c]overlay=0:'if(lt(t,0.35),10-60+t/0.35*60,10)'[o]" \
    -map "[o]" -t "$len" -r 30 -c:v libx264 -pix_fmt yuv420p -crf 18 -an "$WORK/s$i.mp4"
  inputs+=(-i "$WORK/s$i.mp4"); durs+=("$len")
done
i=$((i+1))
ffmpeg -v error -y -loop 1 -i "$WORK/end.png" \
  -filter_complex "[0:v]scale=1080:1920,zoompan=z='1+0.0008*on':d=75:s=1080x1920:fps=30,format=yuv420p[o]" \
  -map "[o]" -t 2.5 -c:v libx264 -crf 18 "$WORK/s$i.mp4"
inputs+=(-i "$WORK/s$i.mp4")

# chain xfades
D=0.25; fc=""; prev="0"; offset=0
for ((k=1; k<i; k++)); do
  offset=$(python3 -c "print(round($offset + ${durs[$((k-1))]} - $D, 3))")
  tr=slideleft; [ $k -eq $((i-1)) ] && tr=fade
  fc+="[$prev][$k]xfade=transition=$tr:duration=$D:offset=$offset[v$k];"; prev="v$k"
done
ffmpeg -v error -y "${inputs[@]}" -filter_complex "${fc}[$prev]format=yuv420p[o]" -map "[o]" \
  -r 30 -c:v libx264 -crf 19 -movflags +faststart "$OUT"
echo "Wrote $OUT"
