#!/bin/zsh
# Installe le programme « Réfs » sur ce Mac (29/11/2026) : il relève la file Réfs de l'appli toutes les 20 s,
# démarre avec la session et redémarre tout seul. Journal : ~/Gacolet/logs/refs.log
# Usage : zsh ~/Gacolet/code/gacolet-app/outils-mac/refs/installe.sh
set -e
ICI="${0:A:h}"
mkdir -p ~/Gacolet/logs ~/Library/LaunchAgents
P=~/Library/LaunchAgents/fr.gacolet.refs.plist
cat > "$P" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>fr.gacolet.refs</string>
  <key>ProgramArguments</key><array><string>$(command -v node)</string><string>$ICI/worker.js</string></array>
  <key>WorkingDirectory</key><string>$ICI</string>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>$HOME/bin:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>StandardOutPath</key><string>$HOME/Gacolet/logs/refs.log</string>
  <key>StandardErrorPath</key><string>$HOME/Gacolet/logs/refs.log</string>
</dict></plist>
EOF
launchctl bootout gui/$(id -u)/fr.gacolet.refs 2>/dev/null || true
launchctl bootstrap gui/$(id -u) "$P"
sleep 5
tail -3 ~/Gacolet/logs/refs.log
# Claude Code connecté ? (sinon la fiche ne peut pas être rédigée)
C=$(ls -td ~/Library/Application\ Support/Claude/claude-code/*/*/claude.app/Contents/MacOS/claude 2>/dev/null | head -1)
if [ -n "$C" ] && "$C" -p "Réponds OK" --output-format json 2>/dev/null | grep -q '"is_error":false'; then echo "Claude Code : connecté, tout est prêt."
else echo "Claude Code n'est pas connecté sur ce Mac : lance la commande suivante, tape /login, valide dans le navigateur, puis /exit :"; echo "\"$C\""; fi
