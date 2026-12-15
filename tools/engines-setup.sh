#!/usr/bin/env bash
# Engine toolchain for the Scriare engine work (E0, v0.91.1).
#
#   bash tools/engines-setup.sh
#
# Installs the two tools the engine sessions build and test with, in
# Claude's Linux workspace:
#
#   - Godot 4.8-stable (standard build, not .NET) into ~/.local/godot,
#     with a `godot` symlink in ~/.local/bin. It runs headless here, which
#     is what the Godot conformance runner and importer tests need.
#   - .NET 8 SDK (dotnet-sdk-8.0) from Ubuntu's own apt archive, for the
#     dependency-free C# core and its console conformance runner.
#
# IDEMPOTENT ON PURPOSE. Every engine session runs this at the start, so a
# second run must download nothing: each step checks for what it would
# produce before doing anything. Run it twice and the second run only
# prints the two versions.
#
# NEVER nuget.org OR dot.net. Both are blocked by the workspace network,
# and the plan does not depend on either: the C# core has no package
# references, and the SDK comes from apt rather than Microsoft's install
# script (which downloads from dot.net).
#
# Not for Volkan's Windows machine. On Windows, Godot is a zip from
# godotengine.org and Unity comes from Unity Hub; engine/plan.md section 8
# lists what to install before each check.

set -euo pipefail

GODOT_VERSION="4.8-stable"
GODOT_DIR="${HOME}/.local/godot"
GODOT_BIN="${GODOT_DIR}/Godot_v${GODOT_VERSION}_linux.x86_64"
GODOT_ZIP_URL="https://github.com/godotengine/godot/releases/download/${GODOT_VERSION}/Godot_v${GODOT_VERSION}_linux.x86_64.zip"
BIN_DIR="${HOME}/.local/bin"

mkdir -p "${GODOT_DIR}" "${BIN_DIR}"
export PATH="${BIN_DIR}:${PATH}"

# ── Godot ────────────────────────────────────────────────────────────────
if [[ -x "${GODOT_BIN}" ]]; then
  echo "godot: already installed at ${GODOT_BIN}"
else
  echo "godot: downloading ${GODOT_VERSION}"
  tmp="$(mktemp -d)"
  trap 'rm -rf "${tmp}"' EXIT
  curl -fsSL --retry 3 -o "${tmp}/godot.zip" "${GODOT_ZIP_URL}"
  # Python's zipfile rather than `unzip`, which is not on every image.
  python3 -c 'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])' \
    "${tmp}/godot.zip" "${GODOT_DIR}"
  chmod +x "${GODOT_BIN}"
  rm -rf "${tmp}"
  trap - EXIT
fi
# Pointing the link is cheap and keeps a stale link from an older version
# from winning, so it runs every time.
ln -sf "${GODOT_BIN}" "${BIN_DIR}/godot"

# ── .NET 8 SDK ───────────────────────────────────────────────────────────
if command -v dotnet >/dev/null 2>&1 && dotnet --list-sdks 2>/dev/null | grep -q '^8\.'; then
  echo "dotnet: SDK 8 already installed"
else
  echo "dotnet: installing dotnet-sdk-8.0 from apt"
  if [[ "$(id -u)" -eq 0 ]]; then SUDO=""; else SUDO="sudo"; fi
  ${SUDO} apt-get update -qq
  DEBIAN_FRONTEND=noninteractive ${SUDO} apt-get install -y -qq dotnet-sdk-8.0 >/dev/null
fi

# No telemetry pings to a blocked host, and no first-run banner in logs.
export DOTNET_CLI_TELEMETRY_OPTOUT=1
export DOTNET_NOLOGO=1

# ── report ───────────────────────────────────────────────────────────────
echo "godot  $(godot --headless --version 2>/dev/null | tail -n 1)"
echo "dotnet $(dotnet --version)"
echo "Add ${BIN_DIR} to PATH in your shell: export PATH=\"${BIN_DIR}:\$PATH\""
