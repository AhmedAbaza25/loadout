# Makes ../../three.js from the parts of three.js that hero.js uses. Run it in an empty folder outside the repository: bash <path>/site/make/three/build.sh
set -e; H=$(cd "$(dirname "$0")" && pwd); cp "$H/entry.js" . ; npm i three esbuild --no-audit --no-fund
npx esbuild entry.js --bundle --minify --format=esm --legal-comments=none --outfile=out.js
V=$(grep -m1 '"version"' node_modules/three/package.json | cut -d'"' -f4)
{ echo "/*! three.js $V, https://threejs.org, MIT License in three.LICENSE.txt. Only the parts hero.js uses, bundled by make/three. */"; cat out.js; } > "$H/../../three.js"; cp node_modules/three/LICENSE "$H/../../three.LICENSE.txt"
