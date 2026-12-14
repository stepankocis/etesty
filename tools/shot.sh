#!/usr/bin/env bash
# Screenshot stránky přes headless Chromium.
# Použití: tools/shot.sh "learn/gallery.html?w=stopping-distance" out.png [šířka] [výška] [dark]
#   cesta je relativní ke kořeni projektu; dark = cokoli neprázdného zapne tmavý režim.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
B="$(find "$HOME/.cache/ms-playwright" -type f -name chrome-headless-shell 2>/dev/null | head -1)"
[ -x "$B" ] || { echo "chrome-headless-shell nenalezen" >&2; exit 1; }
URL="file://$ROOT/$1"; OUT="${2:-shot.png}"; W="${3:-1000}"; H="${4:-1400}"
EXTRA=(); [ -n "$5" ] && EXTRA+=(--blink-settings=preferredColorScheme=0)
"$B" --no-sandbox --hide-scrollbars --virtual-time-budget=4000 --window-size="$W,$H" "${EXTRA[@]}" --screenshot="$OUT" "$URL" >/dev/null 2>&1
echo "$OUT"
