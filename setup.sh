#!/usr/bin/env bash
# =============================================================================
# TipJar — Setup Script
# Installs Rust toolchain, cargo-stylus, and frontend npm dependencies.
# =============================================================================
set -euo pipefail

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'

echo -e "${GREEN}=== TipJar — Setup ===${NC}"

# ── 1. Environment file ──────────────────────────────────────────────────────
if [ ! -f .env ]; then
  cp .env.example .env
  echo -e "${YELLOW}Created .env from template. Edit it before running deploy.sh:${NC}"
  echo -e "  ${YELLOW}• PRIVATE_KEY${NC}    — deployer wallet private key"
  echo -e "  ${YELLOW}• NEXT_PUBLIC_WALLET_CONNECT_ID${NC} — from cloud.walletconnect.com"
else
  echo -e "${GREEN}✓ .env already exists${NC}"
fi

# ── 2. Rust & wasm target ────────────────────────────────────────────────────
echo -e "\n${GREEN}[1/3] Installing Rust toolchain…${NC}"
if ! command -v rustup &>/dev/null; then
  echo "rustup not found — installing…"
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --no-modify-path
  # shellcheck source=/dev/null
  source "$HOME/.cargo/env"
fi

cd packages/contract
rustup show          # reads rust-toolchain.toml and installs 1.91.0 + wasm target
rustup target add wasm32-unknown-unknown 2>/dev/null || true
echo -e "${GREEN}✓ Rust toolchain ready${NC}"

# ── 3. cargo-stylus ──────────────────────────────────────────────────────────
echo -e "\n${GREEN}[2/3] Installing cargo-stylus…${NC}"
if cargo stylus --version &>/dev/null 2>&1; then
  echo -e "${GREEN}✓ cargo-stylus already installed: $(cargo stylus --version)${NC}"
else
  cargo install cargo-stylus
  echo -e "${GREEN}✓ cargo-stylus installed${NC}"
fi

cd ../..

# ── 4. Frontend dependencies ─────────────────────────────────────────────────
echo -e "\n${GREEN}[3/3] Installing frontend dependencies…${NC}"
cd packages/frontend && npm install && cd ../..
echo -e "${GREEN}✓ npm dependencies installed${NC}"

echo -e "\n${GREEN}=== Setup complete! ===${NC}"
echo -e "Next steps:"
echo -e "  1. ${YELLOW}Edit .env${NC} — set PRIVATE_KEY, RPC_URL, and NEXT_PUBLIC_WALLET_CONNECT_ID"
echo -e "  2. ${YELLOW}./deploy.sh${NC} — build, deploy, and initialize the contract"
echo -e "  3. ${YELLOW}./start.sh${NC}  — launch the frontend"
