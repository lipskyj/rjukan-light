# bash tools/r7b-build.sh <outDir> [OFF list]  -> static build of the current tree with slice-2 pieces switched off
cd /c/Dev/rjukan-light && export PATH="/c/Users/user/AMIT-Tools/node:$PATH" && VITE_R7B_OFF="$2" npx vite build --outDir "$1" --emptyOutDir 2>&1 | grep -E "error|built in" 
