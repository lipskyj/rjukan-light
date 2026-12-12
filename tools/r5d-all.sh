#!/usr/bin/env bash
# slice 5: every open-day route at both sizes against the private static build (port 5211), three at a time; then the linear game
export PATH="/c/Users/user/AMIT-Tools/node:$PATH"; cd /c/Dev/rjukan-light
run() { URL=http://127.0.0.1:5211/ ONLY=$1 NOSHOT=1 TAG=r$1_$2 node tools/play-open-day.mjs $2 $3 > qa/r5d/logs/route$1-$2.txt 2>&1; }
for sz in "1366 768" "1920 1080"; do
  set -- $sz
  for g in "1 2 3" "4 5 6" "7 8 9"; do for r in $g; do run $r $1 $2 & done; wait; done
done
URL=http://127.0.0.1:5211/ node tools/play.mjs > qa/r5d/logs/linear.txt 2>&1
echo ALLDONE
