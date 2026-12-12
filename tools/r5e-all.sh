#!/usr/bin/env bash
# slice 6: every open-day route (1-10) at both sizes against the private static build (vite preview of dist-r5e on port 5223, no file
# watching), three at a time; then the linear game. Logs: qa/r5e/logs/
export PATH="/c/Users/user/AMIT-Tools/node:$PATH"; cd /c/Dev/rjukan-light; mkdir -p qa/r5e/logs
run() { URL=http://127.0.0.1:5223/ ONLY=$1 NOSHOT=1 TAG=r$1_$2 timeout 900 node tools/play-open-day.mjs $2 $3 > qa/r5e/logs/route$1-$2.txt 2>&1; }
for sz in "1366 768" "1920 1080"; do
  set -- $sz
  for g in "1 2 3" "4 5 6" "7 8 9" "10"; do for r in $g; do run $r $1 $2 & done; wait; done
done
URL=http://127.0.0.1:5223/ NOSHOT=1 timeout 900 node tools/play.mjs > qa/r5e/logs/linear.txt 2>&1
echo ALLDONE
