# bash tools/r7c-build.sh <outDir> [OFF list] -> static build for the slice-3 A/B and fps runs. It builds from a frozen workspace
# (WS, default the session scratchpad ws/) whose src/open is a copy taken when the other builder's files parsed, with this tree's
# src/look and src/world.js synced in, so old and new differ only by the look. OFF: VITE_R7C_OFF item numbers (1-9).
WS="${WS:-C:/Users/user/AppData/Local/Temp/claude/e49c48bf45ca37b2/494d2930-aa36-459c-9c0d-22022d5ffa72/scratchpad/ws}"
cp /c/Dev/rjukan-light/src/look/*.js "$WS/src/look/" && cp /c/Dev/rjukan-light/src/world.js "$WS/src/world.js"
cd "$WS" && export PATH="/c/Users/user/AMIT-Tools/node:$PATH" && VITE_R7C_OFF="$2" npx vite build --outDir "$1" --emptyOutDir 2>&1 | grep -E "error|built in|✗"
