#!/bin/bash
# 화면 시험. 저장소 폴더에서: bash tools/browser/run.sh [폰|컴] 이름...   (이름을 안 쓰면 모두)
#  폰: 390×800 터치 · 컴: 1366×800 마우스. 결과와 그림은 $OUT(기본 /tmp/onj-test)에 남는다. 가짜 저장소(에뮬레이터)만 쓴다
export REPO="$(cd "$(dirname "$0")/../.." && pwd)" LC_ALL=C.UTF-8 PORT=8126 CLIP=clip.webm; OUT=${OUT:-/tmp/onj-test}; KIND=${1:-폰}; shift; mkdir -p "$OUT/log" "$OUT/fb"; cp -r "$REPO"/tools/browser/* "$OUT/"; cd "$OUT"
up() { (exec 3<>/dev/tcp/127.0.0.1/$1) 2>/dev/null; }
up 8126 || (cd "$REPO" && setsid python3 -m http.server 8126 >/dev/null 2>&1 &)
if ! up 9000; then cp fb.json fb/firebase.json; (cd "$REPO" && node firebase/make-rules.mjs) > fb/rules.json; (cd fb && { [ -d node_modules/firebase-tools ] || npm i --silent firebase-tools@14; } && setsid npx firebase emulators:start --only database,auth --project staff-map-test > emu.log 2>&1 &); for i in $(seq 90); do up 9000 && break; sleep 1; done; fi
ALL="darkcall wavesend album orgkeep backcall blackink pttlag chieftap schedule chiefloop venuename nologlock nologtalk noname unchief chieftalk loudback home org co rows eve aiapp aidoc teach seal evelive give aifile del mates voicelive jdel lock cast crew ask know sos place drive door hall car wave memo sosay asklive two labs chat say dark conv neat goto wq flow laptop chatflow one lead leadp tool web write room addr bossos term roof find pmove pre preon keepon diary sostry killpost mine sendpick fence duty hold back quick job whom docview open sayfix side sayend sham deal gpsmap regfind panelout manual crewsham wins toolphone saysome shamsync smsdesk talklive carflow calm carwork earwire story jpics feat behind pttbtn pttdemo lapover air airmiss tall tallive talkdrill talldrill arena nearme saytext floordown regps handspot ptttwice okall putin inhouse paperlog sendretry castslow casthead overlap chatvoice films wayout coach othersite rest3 mute exits far dayfind mp4 voices private heal crowd areasite heresite stayon tilt findsaid radiosite hubsay roger navlook pttfast sidebtns wish voicesend voicekeep bosscam fix80 onehouse myfloor onelive coachmove pttcard fair story75 story76 story77 sosmap slowcar areadraw"; [ $# = 0 ] && set -- $ALL
export KIND; PRE="-r ./aitext.cjs -r ./lane.cjs"; [ "$KIND" = 컴 ] && PRE="-r ./pc.cjs $PRE"; n=$((RANDOM % 9000 + 1000)); bad=0
# 네 개까지 함께. 하나가 끝나면 바로 다음 것을 돌린다(느린 하나를 기다리지 않는다)
one() { t=$1; LANE=$2 timeout 180 node $PRE $t.cjs > "log/$KIND-$t.log" 2>&1 || grep -q "^FAIL" "log/$KIND-$t.log" || echo "FAIL 시험이 도중에 멈췄다" >> "log/$KIND-$t.log"
  f=$(grep -c '^FAIL' "log/$KIND-$t.log"); { echo "$KIND $t OK=$(grep -c '^OK' "log/$KIND-$t.log") FAIL=$f"; [ $f -gt 0 ] && grep '^FAIL' "log/$KIND-$t.log" | cut -c1-200; } ; [ $f -eq 0 ]; }
export -f one; export PRE
for t in "$@"; do n=$((n+1)); echo "$t $n"; done | xargs -P 4 -L 1 bash -c 'one "$0" "$1"'
