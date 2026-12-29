#!/bin/bash
# data/snd 의 CC0 녹음(출처 data/snd/sources.txt, docs/credits.md)을 잘라 src/public/snd 로 낸다
# bash src/tools/sounds.sh
set -e; O=src/public/snd; D=data/snd; mkdir -p $O
# 이름 원본 시작 길이 크기. 짧은 소리는 늦지 않게 wav 로 둔다(mp3 는 앞에 빈 구간이 생긴다)
cut() { local end; end=$(awk "BEGIN{printf \"%.3f\", $4-0.04}"); ffmpeg -y -v error -ss $3 -t $4 -i $D/$2.mp3 -ac 1 -ar 24000 -af "volume=$5,afade=t=in:d=0.002,afade=t=out:st=$end:d=0.04,alimiter=limit=0.9:level=false" -c:a pcm_s16le $O/$1.wav; }
cut bounce1 811910 0.28 0.3 0.9; cut bounce2 811910 0.86 0.3 1.1; cut bounce3 811910 1.40 0.3 1.1; cut bounce4 811910 3.33 0.3 1.4
cut swish1 518048 1.60 0.4 2.2; cut swish2 518048 3.52 0.25 1.9; cut swish3 518048 4.10 0.5 2.1; cut swish4 518048 5.02 0.43 1.2
cut board1 324247 0 0.55 1.3
cut squeak1 71224 3.57 0.28 1.2; cut squeak2 71224 4.34 0.2 1.6; cut squeak3 71224 4.63 0.25 1; cut squeak4 71224 6.1 0.22 1.3
cut slap1 149000 0.465 0.22 2; cut whoosh1 866046 0.14 0.22 1.6; cut whoosh2 866046 0.68 0.4 0.9; cut horn1 410725 0 1 0.7
ffmpeg -y -v error -i $D/267249.mp3 -ac 1 -b:a 64k $O/cheer.mp3
ffmpeg -y -v error -t 5.6 -i $D/859009.mp3 -ac 1 -af afade=t=out:st=4.6:d=1 -b:a 64k $O/clap.mp3
# 현장음 24초: 끝을 앞과 겹쳐 끊김 없이 되풀이되게 한다
ffmpeg -y -v error -ss 40 -t 28 -i $D/749951.mp3 -filter_complex "[0]alimiter=limit=0.08:level=false,volume=3,asplit=2[a][b];[a]atrim=4:28,asetpts=N/SR/TB[x];[b]atrim=0:4,asetpts=N/SR/TB[y];[x][y]acrossfade=d=4:c1=qsin:c2=qsin" -ac 1 -b:a 56k $O/night.mp3
