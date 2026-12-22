#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TOOLKIT_DIR="$REPO_ROOT/threejs-toolkit"
VENV_DIR="$HOME/omnivoice-venv"
COLAB_CFG_DIR="$HOME/.config/colab-cli"
VOICE_DIR="$HOME/voice-profiles"
BASHRC="$HOME/.bashrc"

# Ensure non-interactive shells still load PATH exports from ~/.bashrc
if [ -f "$BASHRC" ]; then
  sed -i '/case \$- in/,/esac/d' "$BASHRC" 2>/dev/null || true
else
  touch "$BASHRC"
fi

# Install Node dependencies for the Three.js toolkit
npm --prefix "$TOOLKIT_DIR" ci --no-audit --no-fund

# Ensure ffmpeg-static binary is downloaded (npm 12+ may block install scripts)
if [ ! -x "$TOOLKIT_DIR/node_modules/ffmpeg-static/ffmpeg" ]; then
  node "$TOOLKIT_DIR/node_modules/ffmpeg-static/install.js"
fi

# Prepare directories expected by voice-omnivoice.mjs and render-colab.mjs
mkdir -p "$VOICE_DIR" "$COLAB_CFG_DIR"

# Install google-colab-cli in ~/omnivoice-venv
if [ ! -x "$VENV_DIR/bin/python" ]; then
  python3 -m venv "$VENV_DIR"
fi
if [ ! -x "$VENV_DIR/bin/colab" ]; then
  "$VENV_DIR/bin/pip" install --upgrade pip -q
  "$VENV_DIR/bin/pip" install -q google-colab-cli
fi

# Idempotently add omnivoice-venv/bin to PATH
PATH_EXPORT='export PATH="$HOME/omnivoice-venv/bin:$PATH"'
if ! grep -q 'omnivoice-venv/bin' "$BASHRC"; then
  printf '\n%s\n' "$PATH_EXPORT" >> "$BASHRC"
fi

# Restore portable Colab CLI auth if COLAB_TOKEN_JSON secret is configured
if [ -n "${COLAB_TOKEN_JSON:-}" ]; then
  (
    umask 077
    printf '%s' "$COLAB_TOKEN_JSON" > "$COLAB_CFG_DIR/token.json"
    chmod 600 "$COLAB_CFG_DIR/token.json"
  )
fi
