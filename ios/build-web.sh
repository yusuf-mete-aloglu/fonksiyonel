#!/bin/sh
set -eu
cd "$SRCROOT/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! node -e "import('rolldown')" >/dev/null 2>&1; then
  export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
fi
node_modules/.bin/vite build --mode ios --outDir "$DERIVED_FILE_DIR/FunctionalWeb" --emptyOutDir
mkdir -p "$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/Web"
rsync -a --delete "$DERIVED_FILE_DIR/FunctionalWeb/" "$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/Web/"
