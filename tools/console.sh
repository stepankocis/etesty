#!/usr/bin/env bash
# Vypíše chyby z konzole (JS výjimky) při načtení stránky. Použití: tools/console.sh "learn/gallery.html?w=x"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
B="$(find "$HOME/.cache/ms-playwright" -type f -name chrome-headless-shell 2>/dev/null | head -1)"
"$B" --no-sandbox --virtual-time-budget=4000 --enable-logging=stderr --v=0 --dump-dom "file://$ROOT/$1" 2>&1 >/dev/null | grep -E "CONSOLE|Uncaught|Error" | grep -v -E "sandbox|gpu|dbus|Fontconfig" | head -40
