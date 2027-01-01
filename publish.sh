#!/bin/sh
# Test, build into the repository root, check nothing private slipped in, then commit and push.
# GitHub Pages serves main / (root), the same way as Atomic Learning.
#   sh publish.sh "Build 2: what changed"
set -eu
cd "$(dirname "$0")"
msg="${1:?Say what changed, e.g. sh publish.sh \"Build 2: new session\"}"
command -v npm >/dev/null || { echo "Node.js is needed to build: install the LTS version from nodejs.org, then run this again."; exit 1; }

( cd source && { [ -d node_modules ] || npm ci; } && npm test && npm run build )
rm -rf assets ex icons index.html manifest.json sw.js
cp -R source/dist/. .
touch .nojekyll

git add -A
blocklist="../power-athlete-os-private/blocklist.txt"
if [ -f "$blocklist" ] && git grep --cached -I -i -l -F -f "$blocklist"; then
  git reset -q
  echo "STOPPED: the files listed above contain something on your private blocklist. Nothing was published."
  exit 1
fi
git diff --cached --quiet && { echo "Nothing has changed."; } || git commit -q -m "$msg"
git push -u origin HEAD
