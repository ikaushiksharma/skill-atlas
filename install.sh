#!/bin/sh
# Install the standalone Skill Atlas release. No Node.js or Bun runtime required.
set -eu
repo=ikaushiksharma/skill-atlas
version=${SKILL_ATLAS_VERSION:-latest}
install_dir=${SKILL_ATLAS_INSTALL_DIR:-"${HOME:?HOME must be set}/.local/bin"}
case "$version" in latest) ;; v[0-9]*|[0-9]*) case "$version" in *[!v0-9A-Za-z.+-]*) printf '%s\n' 'Invalid version.' >&2; exit 1;; esac;; *) printf '%s\n' 'Invalid version.' >&2; exit 1;; esac
case "$(uname -s)" in Darwin) platform=darwin;; Linux) platform=linux;; *) printf '%s\n' 'This installer supports macOS and Linux. Download the Windows executable from GitHub Releases.' >&2; exit 1;; esac
case "$(uname -m)" in arm64|aarch64) arch=arm64;; x86_64|amd64) arch=x64;; *) printf '%s\n' 'Unsupported architecture.' >&2; exit 1;; esac
command -v curl >/dev/null 2>&1 || { printf '%s\n' 'curl is required.' >&2; exit 1; }
if [ "$version" = latest ]; then
 base="https://github.com/$repo/releases/latest/download"
else
 version=${version#v}
 base="https://github.com/$repo/releases/download/v$version"
fi
asset="skill-atlas-$platform-$arch"
temp_dir=$(mktemp -d)
trap 'rm -rf "$temp_dir"' 0
trap 'exit 1' 1 2 3 15
printf 'Downloading %s…\n' "$asset"
curl -fLsS --proto '=https' --tlsv1.2 --connect-timeout 15 --max-time 300 --retry 2 "$base/$asset" -o "$temp_dir/$asset"
curl -fLsS --proto '=https' --tlsv1.2 --connect-timeout 15 --max-time 60 --retry 2 "$base/SHA256SUMS" -o "$temp_dir/SHA256SUMS"
expected=$(awk -v name="$asset" '$2 == name {print $1}' "$temp_dir/SHA256SUMS")
[ ${#expected} -eq 64 ] || { printf '%s\n' 'Missing or invalid release checksum.' >&2; exit 1; }
if command -v sha256sum >/dev/null 2>&1; then
 actual=$(sha256sum "$temp_dir/$asset" | awk '{print $1}')
elif command -v shasum >/dev/null 2>&1; then
 actual=$(shasum -a 256 "$temp_dir/$asset" | awk '{print $1}')
else
 printf '%s\n' 'sha256sum or shasum is required to verify this download.' >&2; exit 1
fi
[ "$actual" = "$expected" ] || { printf '%s\n' 'Checksum mismatch. Installation stopped.' >&2; exit 1; }
mkdir -p "$install_dir"
# Stage beside the destination so replacement is atomic even across filesystems.
staged=$(mktemp "$install_dir/.skill-atlas.XXXXXX")
if ! cp "$temp_dir/$asset" "$staged" || ! chmod 755 "$staged" || ! mv -f "$staged" "$install_dir/skill-atlas"; then
 rm -f "$staged"
 printf '%s\n' 'Could not install Skill Atlas.' >&2; exit 1
fi
printf '\nInstalled Skill Atlas at %s/skill-atlas\n' "$install_dir"
case ":$PATH:" in *":$install_dir:"*) printf 'Run: skill-atlas\n';; *) printf 'Add this directory to your PATH, then run skill-atlas:\n  %s\n' "$install_dir";; esac
printf 'Open a project: skill-atlas /path/to/project\nUpdate: skill-atlas --update (older versions: run this installer again).\n'
