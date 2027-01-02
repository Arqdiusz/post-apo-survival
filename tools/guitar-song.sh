#!/bin/sh
# Piosenka Ojca z utworu „Emotional Guitar” (CREDITS.md). Oryginału nie trzymamy w repo, bo licencja Pixabay nie pozwala go rozdawać.
# tools/guitar-song.sh <oryginał.mp3>                         do gry: ostatnia zwrotka i zakończenie, jak w pokoju
# tools/guitar-song.sh <oryginał.mp3> <wynik.wav> --trailer   15 s od początku do tools/cut-trailer.sh
set -eu
src=$1 here=$(dirname "$0")
room="aecho=0.9:0.75:23|41|67:0.16|0.11|0.07"
if [ "${3:-}" = --trailer ]; then
  # Do 6,3 s gitara brzmi jak zza ściany, potem wchodzi cała razem z salonem.
  ffmpeg -v error -y -t 15 -i "$src" -filter_complex "
    [0]aresample=48000,asplit[x][y];
    [x]lowpass=f=900,lowpass=f=1600,volume=eval=frame:volume='0.38*(1-clip((t-6.15)/0.15,0,1))'[far];
    [y]$room,volume=eval=frame:volume='clip((t-6.15)/0.15,0,1)'[near];
    [far][near]amix=inputs=2:normalize=0,afade=in:d=0.4,afade=out:st=13.2:d=1.7" -ac 2 "$2"
else
  # Takt ma 3,28 s, zwrotka 13,12 s. 78,6 to początek ostatniej zwrotki, od 91,8 gra ciche zakończenie.
  ffmpeg -v error -y -ss 78.6 -t 25.8 -i "$src" -af "highpass=f=75,lowpass=f=7000,$room,loudnorm=I=-19:TP=-2:LRA=11,volume=3dB,afade=in:d=0.06,afade=out:st=22.8:d=3,aresample=48000" \
    -ac 1 -c:a libopus -b:a 64k -map_metadata -1 "$here/../assets/sfx/guitar-song.ogg"
fi
