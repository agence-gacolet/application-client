#!/bin/zsh
# Clé longue durée de Claude Code pour le travailleur du Mac (retours clients, descriptions du Dépôt).
# Seule action à faire : se connecter dans le navigateur qui s'ouvre. La clé est rangée toute seule
# dans le trousseau (service « gacolet-claude ») et n'est jamais affichée ni gardée dans un fichier.
CLAUDE=~/.local/node-v22.20.0-darwin-arm64/bin/claude
TMP=$(mktemp -d) ; chmod 700 "$TMP" ; LOG="$TMP/sortie"
echo "Connecte-toi dans le navigateur qui s'ouvre, puis reviens ici."
script -q "$LOG" "$CLAUDE" setup-token >/dev/null
CLE=$(LC_ALL=C tr -d '\r' < "$LOG" | LC_ALL=C sed 's/\x1b\[[0-9;?]*[a-zA-Z]//g' | grep -oE 'sk-ant-oat[0-9]*-[A-Za-z0-9_-]{20,}' | tail -1)
rm -rf "$TMP"
if [ -z "$CLE" ]; then echo "Pas de clé reçue : relance la commande."; exit 1; fi
security add-generic-password -U -a "$USER" -s gacolet-claude -w "$CLE" && unset CLE
launchctl kickstart -k gui/$(id -u)/fr.gacolet.descriptions
echo "C'est bon : clé rangée dans le trousseau, travailleur relancé."
