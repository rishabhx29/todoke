#!/usr/bin/env bash
# After the platform jobs upload versioned Tauri bundles, copy each installer
# to a stable name, write SHA-256 checksums, and publish the draft release.
set -euo pipefail

TAG="${TAG:?TAG is required}"
REPO="${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is required}"
DIR="$(mktemp -d)"
trap 'rm -rf "$DIR"' EXIT

gh release download "$TAG" --repo "$REPO" --dir "$DIR"

pick() {
  local pattern="$1"
  local match
  match="$(find "$DIR" -maxdepth 1 -type f -name "$pattern" | sort | head -n 1)"
  if [[ -z "$match" ]]; then
    echo "missing release asset matching $pattern" >&2
    ls -la "$DIR" >&2
    exit 1
  fi
  printf '%s' "$match"
}

copy_stable() {
  local src="$1"
  local dest="$2"
  cp "$src" "$DIR/$dest"
}

WIN="$(pick 'Todoke_*_x64-setup.exe')"
DMG="$(pick 'Todoke_*.dmg')"
APPIMAGE="$(pick 'Todoke_*.AppImage')"
DEB="$(pick 'Todoke_*.deb')"

copy_stable "$WIN" "Todoke_x64-setup.exe"
copy_stable "$DMG" "Todoke_universal.dmg"
copy_stable "$APPIMAGE" "Todoke_amd64.AppImage"
copy_stable "$DEB" "Todoke_amd64.deb"

(
  cd "$DIR"
  sha256sum \
    "$(basename "$WIN")" Todoke_x64-setup.exe \
    "$(basename "$DMG")" Todoke_universal.dmg \
    "$(basename "$APPIMAGE")" Todoke_amd64.AppImage \
    "$(basename "$DEB")" Todoke_amd64.deb \
    > SHA256SUMS.txt
  sha256sum Todoke_x64-setup.exe | awk '{print $1 "  Todoke_x64-setup.exe"}' > Todoke_x64-setup.exe.sha256
)

for name in \
  Todoke_x64-setup.exe \
  Todoke_x64-setup.exe.sha256 \
  Todoke_universal.dmg \
  Todoke_amd64.AppImage \
  Todoke_amd64.deb \
  SHA256SUMS.txt
do
  gh release upload "$TAG" "$DIR/$name" --repo "$REPO" --clobber
done

NOTES="$(mktemp)"
VERSION="${TAG#v}"
cat > "$NOTES" <<EOF
Files that arrive. Send files, folders, or whole drives between your devices
on the local network — no cloud, no accounts, no size limit. Every transfer
ends with a BLAKE3 receipt.

## Install

**Windows:** download \`Todoke_x64-setup.exe\` and run it. It installs for the
current user, so Windows does not ask for an administrator. The installer is
not code-signed yet, so SmartScreen may ask you to confirm: choose **More
info**, then **Run anyway**. If Windows Firewall asks, allow Todoke on
private networks.

**macOS:** download \`Todoke_universal.dmg\` (Apple silicon and Intel), open
it, and drag Todoke into Applications. The build is not notarized yet, so
the first launch is: right-click Todoke, choose **Open**, then **Open**
again. Allow Local Network if macOS asks.

**Linux:** download \`Todoke_amd64.AppImage\`, then:

\`\`\`bash
chmod +x Todoke_amd64.AppImage
./Todoke_amd64.AppImage
\`\`\`

Debian / Ubuntu can install \`Todoke_amd64.deb\` with
\`sudo apt install ./Todoke_amd64.deb\`.

## First launch

Todoke starts receiving as soon as it opens, so other devices on the same
Wi-Fi can find it. There is no account and no pairing ceremony.

1. Install Todoke on both machines and open it.
2. Wait until the other device appears on the Devices screen.
3. Drop files onto that device, or use Send.
4. Keep the receipt: it lists every file's BLAKE3 hash.

If the list stays empty, the network is probably blocking discovery. Use
**Add by address** with the listen address, fingerprint, and certificate
from the other machine.

Requires Windows 10/11 x64, macOS 12+, or a current Linux desktop with
WebKitGTK 4.1. Checksums are in \`SHA256SUMS.txt\` and
\`Todoke_x64-setup.exe.sha256\`.

Website: https://todokeweb.vercel.app
Version: ${VERSION}
EOF

gh release edit "$TAG" --repo "$REPO" --draft=false --title "Todoke ${TAG}" --notes-file "$NOTES"
echo "published https://github.com/${REPO}/releases/tag/${TAG}"
