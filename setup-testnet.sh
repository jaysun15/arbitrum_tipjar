#!/usr/bin/env bash
# =============================================================================
# TipJar — Testnet Setup + Deploy + Start (Arbitrum Sepolia)
# One script does everything: toolchain → build → deploy → initialize → launch
# =============================================================================
set -euo pipefail

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; CYAN='\033[0;36m'; NC='\033[0m'
BOLD='\033[1m'

SEPOLIA_RPC="https://sepolia-rollup.arbitrum.io/rpc"
SEPOLIA_CHAIN_ID=421614
FAUCET_URL="https://faucet.arbitrum.io"
ARBISCAN_URL="https://sepolia.arbiscan.io"

# Default tier thresholds for testnet (smaller amounts — easy to hit)
SUP_ETH=${SUPPORTER_THRESHOLD_ETH:-0.0001}
SUP2_ETH=${SUPER_SUPPORTER_THRESHOLD_ETH:-0.001}
WHALE_ETH=${WHALE_THRESHOLD_ETH:-0.01}

banner() {
  echo -e "\n${CYAN}${BOLD}════════════════════════════════════════════════════${NC}"
  echo -e "${CYAN}${BOLD}  TipJar — Arbitrum Sepolia Testnet Setup${NC}"
  echo -e "${CYAN}${BOLD}════════════════════════════════════════════════════${NC}\n"
}

step() { echo -e "\n${GREEN}[${1}]${NC} ${BOLD}${2}${NC}"; }
ok()   { echo -e "  ${GREEN}✓${NC} $1"; }
warn() { echo -e "  ${YELLOW}⚠${NC}  $1"; }
fail() { echo -e "  ${RED}✗${NC} $1"; }
info() { echo -e "  ${CYAN}→${NC} $1"; }

banner

# Script must be run from the tipjar/ root
if [ ! -f "packages/contract/Cargo.toml" ]; then
  fail "Run this script from the tipjar/ project root."
  exit 1
fi

# ── 0. Environment setup ─────────────────────────────────────────────────────
step "0/6" "Environment setup"

ENV_FILE=".env.testnet"

if [ ! -f "$ENV_FILE" ]; then
  cp .env.example "$ENV_FILE"
  # Patch Sepolia values into the new file
  sed -i.bak "s|NETWORK=.*|NETWORK=arbitrum-sepolia|"          "$ENV_FILE"
  sed -i.bak "s|CHAIN_ID=.*|CHAIN_ID=${SEPOLIA_CHAIN_ID}|"     "$ENV_FILE"
  sed -i.bak "s|RPC_URL=.*|RPC_URL=${SEPOLIA_RPC}|"            "$ENV_FILE"
  rm -f "${ENV_FILE}.bak"
  ok "Created ${ENV_FILE} with Sepolia defaults"
  echo ""
  echo -e "  ${YELLOW}You must set the following before this script can deploy:${NC}"
  echo -e "  ${YELLOW}  PRIVATE_KEY${NC}                  — a wallet funded with Sepolia ETH"
  echo -e "  ${YELLOW}  NEXT_PUBLIC_WALLET_CONNECT_ID${NC} — from cloud.walletconnect.com"
  echo -e "  ${YELLOW}  (optional) SUPPORTER_THRESHOLD_ETH / SUPER_SUPPORTER_THRESHOLD_ETH / WHALE_THRESHOLD_ETH${NC}"
  echo ""
  echo -e "  Sepolia ETH faucet: ${CYAN}${FAUCET_URL}${NC}"
  echo ""
  echo -e "  Edit ${YELLOW}${ENV_FILE}${NC} then re-run this script."
  exit 0
fi

# Load testnet env
set -a; source "$ENV_FILE"; set +a

RPC_URL=${RPC_URL:-$SEPOLIA_RPC}
CHAIN_ID=${CHAIN_ID:-$SEPOLIA_CHAIN_ID}

# Validate PRIVATE_KEY
if [ -z "${PRIVATE_KEY:-}" ] || [ "$PRIVATE_KEY" = "0x_YOUR_PRIVATE_KEY_HERE" ]; then
  fail "PRIVATE_KEY is not set in ${ENV_FILE}"
  info "Edit ${ENV_FILE} and re-run."
  exit 1
fi

# Validate WalletConnect ID (non-fatal warning)
if [ -z "${NEXT_PUBLIC_WALLET_CONNECT_ID:-}" ] || [ "$NEXT_PUBLIC_WALLET_CONNECT_ID" = "YOUR_WALLETCONNECT_PROJECT_ID" ]; then
  warn "NEXT_PUBLIC_WALLET_CONNECT_ID not set — wallet connection may be limited in the frontend."
fi

ok "Loaded ${ENV_FILE} (network=${NETWORK:-arbitrum-sepolia}, chain=${CHAIN_ID})"

# ── 1. Rust toolchain + wasm target ─────────────────────────────────────────
step "1/6" "Rust toolchain"

if ! command -v rustup &>/dev/null; then
  info "rustup not found — installing…"
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --no-modify-path
  # shellcheck source=/dev/null
  source "$HOME/.cargo/env"
fi

cd packages/contract
rustup show >/dev/null   # installs toolchain from rust-toolchain.toml (1.91.0)
rustup target add wasm32-unknown-unknown 2>/dev/null || true
ok "Rust 1.91.0 + wasm32-unknown-unknown ready"
cd ../..

# ── 2. cargo-stylus ──────────────────────────────────────────────────────────
step "2/6" "cargo-stylus"

if cargo stylus --version &>/dev/null 2>&1; then
  ok "cargo-stylus $(cargo stylus --version) already installed"
else
  info "Installing cargo-stylus (this may take a few minutes)…"
  cargo install cargo-stylus
  ok "cargo-stylus installed"
fi

# ── 3. Frontend npm dependencies ─────────────────────────────────────────────
step "3/6" "Frontend npm dependencies"

cd packages/frontend
if [ ! -d node_modules ]; then
  npm install
  ok "npm dependencies installed"
else
  ok "node_modules already present (run 'npm install' in packages/frontend if stale)"
fi
cd ../..

# ── 4. Build Stylus contract ──────────────────────────────────────────────────
step "4/6" "Build Stylus contract → WASM"

cd packages/contract

info "Running cargo build --target wasm32-unknown-unknown --release …"
cargo build --target wasm32-unknown-unknown --release 2>&1 | \
  grep -E "^(error|warning:|   Compiling|   Finished|    Finished)" || true

WASM="target/wasm32-unknown-unknown/release/tipjar.wasm"
if [ ! -f "$WASM" ]; then
  fail "WASM output not found after build — check errors above."
  exit 1
fi
WASM_SIZE=$(du -h "$WASM" | cut -f1)
ok "Build successful — ${WASM} (${WASM_SIZE})"

# Contract validity check
info "Running cargo stylus check …"
if cargo stylus check --endpoint "$RPC_URL" 2>/dev/null; then
  ok "cargo stylus check passed"
else
  warn "cargo stylus check returned non-zero (may be RPC issue). Continuing…"
fi

# ── 5. Deploy to Arbitrum Sepolia ─────────────────────────────────────────────
step "5/6" "Deploy to Arbitrum Sepolia (chain ${CHAIN_ID})"

# Gas estimate
info "Estimating deployment gas…"
cargo stylus deploy --estimate-gas \
  --private-key "$PRIVATE_KEY" \
  --endpoint    "$RPC_URL" \
  --max-fee-per-gas-gwei 0.1 2>/dev/null || true

echo ""
echo -e "  ${YELLOW}Deploy to Arbitrum Sepolia? [y/N]${NC}"
read -r confirm
if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
  echo "  Deployment skipped. Contract is built and ready — re-run when ready."
  cd ../..
  exit 0
fi

info "Deploying…"
DEPLOY_OUT=$(cargo stylus deploy \
  --private-key "$PRIVATE_KEY" \
  --endpoint    "$RPC_URL" \
  --max-fee-per-gas-gwei 0.1 2>&1)
echo "$DEPLOY_OUT" | tail -20

CONTRACT_ADDRESS=$(echo "$DEPLOY_OUT" | grep -oE '0x[a-fA-F0-9]{40}' | head -1 || true)
cd ../..

if [ -z "$CONTRACT_ADDRESS" ]; then
  fail "Could not extract deployed address. Update ${ENV_FILE} manually."
  exit 1
fi

ok "Contract deployed: ${CONTRACT_ADDRESS}"
info "Arbiscan: ${ARBISCAN_URL}/address/${CONTRACT_ADDRESS}"

# Persist address into .env.testnet and .env.local for the frontend
sed -i.bak "s|CONTRACT_ADDRESS=.*|CONTRACT_ADDRESS=${CONTRACT_ADDRESS}|"                         "$ENV_FILE"
sed -i.bak "s|NEXT_PUBLIC_CONTRACT_ADDRESS=.*|NEXT_PUBLIC_TESTNET_CONTRACT_ADDRESS=${CONTRACT_ADDRESS}|" "$ENV_FILE"
rm -f "${ENV_FILE}.bak"

# Write/update .env.local for Next.js
ENVLOCAL="packages/frontend/.env.local"
touch "$ENVLOCAL"
if grep -q "NEXT_PUBLIC_TESTNET_CONTRACT_ADDRESS" "$ENVLOCAL" 2>/dev/null; then
  sed -i.bak "s|NEXT_PUBLIC_TESTNET_CONTRACT_ADDRESS=.*|NEXT_PUBLIC_TESTNET_CONTRACT_ADDRESS=${CONTRACT_ADDRESS}|" "$ENVLOCAL"
  rm -f "${ENVLOCAL}.bak"
else
  echo "NEXT_PUBLIC_TESTNET_CONTRACT_ADDRESS=${CONTRACT_ADDRESS}" >> "$ENVLOCAL"
fi
if ! grep -q "NEXT_PUBLIC_WALLET_CONNECT_ID" "$ENVLOCAL" 2>/dev/null; then
  echo "NEXT_PUBLIC_WALLET_CONNECT_ID=${NEXT_PUBLIC_WALLET_CONNECT_ID:-demo}" >> "$ENVLOCAL"
fi

ok ".env.testnet and packages/frontend/.env.local updated"

echo "$CONTRACT_ADDRESS" > packages/contract/deployed_address_testnet.txt

# ── 6. Initialize contract ────────────────────────────────────────────────────
step "6/6" "Initialize contract (owner + tier thresholds)"

# Derive owner address via cast if available
OWNER_ADDRESS=""
if command -v cast &>/dev/null; then
  OWNER_ADDRESS=$(cast wallet address --private-key "$PRIVATE_KEY" 2>/dev/null || true)
fi
if [ -z "$OWNER_ADDRESS" ]; then
  echo -e "  ${YELLOW}cast (Foundry) not found. Enter the owner address:${NC}"
  read -r OWNER_ADDRESS
fi

# Convert ETH → wei via awk
eth_to_wei() { awk "BEGIN {printf \"%.0f\", $1 * 1e18}"; }
SUP_WEI=$(eth_to_wei  "$SUP_ETH")
SUP2_WEI=$(eth_to_wei "$SUP2_ETH")
WHALE_WEI=$(eth_to_wei "$WHALE_ETH")

echo -e "\n  ${CYAN}Tier thresholds (testnet defaults — easy to reach):${NC}"
echo -e "  🌱 Supporter      ${SUP_ETH} ETH  → ${SUP_WEI} wei"
echo -e "  ⚡ SuperSupporter  ${SUP2_ETH} ETH  → ${SUP2_WEI} wei"
echo -e "  🐳 Whale           ${WHALE_ETH} ETH   → ${WHALE_WEI} wei"
echo -e "  Owner:             ${OWNER_ADDRESS}"
echo ""

if command -v cast &>/dev/null; then
  if cast send "$CONTRACT_ADDRESS" \
    "initialize(address,uint256,uint256,uint256)" \
    "$OWNER_ADDRESS" "$SUP_WEI" "$SUP2_WEI" "$WHALE_WEI" \
    --private-key "$PRIVATE_KEY" \
    --rpc-url "$RPC_URL" \
    --max-fee-per-gas "100000000" 2>/dev/null; then
    ok "Contract initialized"
  else
    warn "Initialization tx failed — the contract may already be initialized, or call it manually:"
    echo -e "  cast send ${CONTRACT_ADDRESS} \"initialize(address,uint256,uint256,uint256)\" \\"
    echo -e "    ${OWNER_ADDRESS} ${SUP_WEI} ${SUP2_WEI} ${WHALE_WEI} \\"
    echo -e "    --private-key \$PRIVATE_KEY --rpc-url ${RPC_URL}"
  fi
else
  warn "cast (Foundry) not found. Initialize manually:"
  echo -e "  cast send ${CONTRACT_ADDRESS} \"initialize(address,uint256,uint256,uint256)\" \\"
  echo -e "    ${OWNER_ADDRESS} ${SUP_WEI} ${SUP2_WEI} ${WHALE_WEI} \\"
  echo -e "    --private-key \$PRIVATE_KEY --rpc-url ${RPC_URL}"
  echo ""
  info "Install Foundry: https://getfoundry.sh"
fi

# ── Summary ───────────────────────────────────────────────────────────────────
echo -e "\n${GREEN}${BOLD}════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}${BOLD}  Testnet deployment complete!${NC}"
echo -e "${GREEN}${BOLD}════════════════════════════════════════════════════${NC}"
echo ""
echo -e "  Contract:  ${CYAN}${CONTRACT_ADDRESS}${NC}"
echo -e "  Network:   Arbitrum Sepolia (chain ${CHAIN_ID})"
echo -e "  Arbiscan:  ${CYAN}${ARBISCAN_URL}/address/${CONTRACT_ADDRESS}${NC}"
echo ""
echo -e "  ${BOLD}Start the frontend:${NC}"
echo -e "  ${YELLOW}cd packages/frontend && npm run dev${NC}"
echo ""
echo -e "  Then open ${CYAN}http://localhost:3000${NC} and switch MetaMask to Arbitrum Sepolia."
echo ""
echo -e "  ${BOLD}When ready to deploy to mainnet:${NC}  ${YELLOW}./deploy.sh${NC}"
