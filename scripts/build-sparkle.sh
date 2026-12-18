#!/bin/bash
set -euo pipefail
mkdir -p release/tools
cd release/tools
revision=bef2743ccad93e1c04e70c44cd80252d90d2637f
if [[ ! -d src ]]; then
  git clone --depth 1 --branch 2.11.0 https://github.com/sparkle-project/Sparkle.git src
fi
cd src
test "$(git rev-parse HEAD)" = "$revision"
sed -i '' 's/org.sparkle-project.sparkle-cli/com.craftstudio.sparkle-cli/' Configurations/ConfigSparkleTool.xcconfig
patch=../../../scripts/sparkle-probe.patch
if ! git apply --reverse --check "$patch" 2>/dev/null; then
  git apply "$patch"
fi
xcodebuild -project Sparkle.xcodeproj -scheme sparkle-cli -configuration Release \
  -derivedDataPath ../build CODE_SIGN_IDENTITY=- build
