#!/bin/sh
# Montaż zajawki: tools/cut-trailer.sh <katalog z record-trailer.mjs> <wynik.mp4> <oryginał utworu.mp3>. Wymaga ffmpeg.
set -eu
in=$1 out=$2 here=$(dirname "$0")
"$here/guitar-song.sh" "$3" "$in/gitara.wav" --trailer
ffmpeg -v error -y \
  -framerate 30 -i "$in/pole/%04d.jpg" -framerate 30 -i "$in/burza/%04d.jpg" -framerate 30 -i "$in/dom/%04d.jpg" -framerate 30 -i "$in/gitara/%04d.jpg" \
  -loop 1 -framerate 30 -t 2.3 -i "$in/tytul.png" -i "$in/gitara.wav" -f f32le -ar 48000 -ac 2 -i "$in/pogoda.f32" \
  -filter_complex "
    [0]trim=end_frame=82,setpts=PTS-STARTPTS,fade=in:0:14,format=yuv420p,setsar=1[a];
    [1]trim=end_frame=50,setpts=PTS-STARTPTS,format=yuv420p,setsar=1[b];
    [2]trim=end_frame=58,setpts=PTS-STARTPTS,format=yuv420p,setsar=1[c];
    [3]trim=end_frame=192,setpts=PTS-STARTPTS,fade=out:182:10:color=0x0b0b09,format=yuv420p,setsar=1[d];
    [4]scale=1920:1080,fade=in:4:16:color=0x0b0b09,fade=out:56:12:color=0x0b0b09,format=yuv420p,setsar=1[e];
    [a][b][c][d][e]concat=n=5,format=yuv420p[v];
    [6]volume=eval=frame:volume='if(lt(t,2.73),0.5,if(lt(t,4.9),0.62,0.4))',afade=in:d=0.5,afade=out:st=11.8:d=1.4[w];
    [5][w]amix=inputs=2:normalize=0,atrim=end=15,volume=4dB,alimiter=limit=0.8:level=0,afade=out:st=14.4:d=0.6,aresample=48000[s]" \
  -map '[v]' -map '[s]' -c:v libx264 -preset slow -crf 17 -c:a aac -b:a 192k -movflags +faststart -shortest "$out"
