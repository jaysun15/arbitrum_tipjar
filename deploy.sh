#!/usr/bin/env bash
# =============================================================================
# TipJar — Deploy Script
# Builds the Stylus contract, deploys it to Arbitrum One, and initializes it.
# =============================================================================
set -euo pipefail

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'

# ── Load .env ────────────────────────────────────────────────────────────────
if [ -f .env ]; then set -a; source .env; set +a; else
  echo -e "${RED}Error: .env not found. Run ./setup.sh first.${NC}"; exit 1
fi

RPC_URL=${RPC_URL:-"https://arb1.arbitrum.io/rpc"}
CHAIN_ID=${CHAIN_ID:-42161}

if [ -z "${PRIVATE_KEY:-}" ]; then
  echo -e "${RED}Error: PRIVATE_KEY is not set in .env${NC}"; exit 1
fi

echo -e "${GREEN}=== TipJar — Deploy to Arbitrum One ===${NC}"
echo -e "${YELLOW}RPC: ${RPC_URL}${NC}\n"

# ── 1. Build ─────────────────────────────────────────────────────────────────
echo -e "${GREEN}[1/4] Building Stylus contract…${NC}"
cd packages/contract
cargo build --target wasm32-unknown-unknown --release
echo -e "${GREEN}✓ Build successful${NC}"

# ── 2. Check ─────────────────────────────────────────────────────────────────
echo -e "\n${GREEN}[2/4] Checking contract validity…${NC}"
cargo stylus check --endpoint "$RPC_URL" 2>/dev/null \
  && echo -e "${GREEN}✓ Contract check passed${NC}" \
  || echo -e "${YELLOW}⚠  cargo stylus check failed — continuing anyway (check manually)${NC}"

# ── 3. Estimate gas ───────────────────────────────────────────────────────────
echo -e "\n${GREEN}[3/4] Estimating deployment gas…${NC}"
cargo stylus deploy --estimate-gas \
  --private-key "$PRIVATE_KEY" \
  --endpoint "$RPC_URL" \
  --max-fee-per-gas-gwei 0.5 2>/dev/null || true

echo -e "\n${YELLOW}Ready to deploy to Arbitrum One mainnet. Continue? [y/N]${NC}"
read -r confirm
if [[ ! "$confirm" =~ ^[Yy]$ ]]; then echo "Cancelled."; exit 0; fi

# ── 4. Deploy ─────────────────────────────────────────────────────────────────
echo -e "\n${GREEN}[4/4] Deploying…${NC}"
DEPLOY_OUT=$(cargo stylus deploy \
  --private-key "$PRIVATE_KEY" \
  --endpoint    "$RPC_URL" \
  --max-fee-per-gas-gwei 0.5 2>&1)
echo "$DEPLOY_OUT"

CONTRACT_ADDRESS=$(echo "$DEPLOY_OUT" | grep -oE '0x[a-fA-F0-9]{40}' | head -1 || true)
cd ../..

if [ -z "$CONTRACT_ADDRESS" ]; then
  echo -e "${RED}Could not extract deployed address. Update .env manually.${NC}"
  exit 1
fi

echo -e "\n${GREEN}✓ Contract deployed at: ${CONTRACT_ADDRESS}${NC}"

# Update .env with deployed address
sed -i.bak "s|CONTRACT_ADDRESS=.*|CONTRACT_ADDRESS=${CONTRACT_ADDRESS}|"               .env
sed -i.bak "s|NEXT_PUBLIC_CONTRACT_ADDRESS=.*|NEXT_PUBLIC_CONTRACT_ADDRESS=${CONTRACT_ADDRESS}|" .env
rm -f .env.bak
echo -e "${GREEN}✓ .env updated with contract address${NC}"

# ── 5. Initialize contract ───────────────────────────────────────────────────
echo -e "\n${GREEN}[5/5] Initializing contract (setting owner + thresholds)…${NC}"

# Derive owner address from PRIVATE_KEY using cast (foundry)
OWNER_ADDRESS=""
if command -v cast &>/dev/null; then
  OWNER_ADDRESS=$(cast wallet address --private-key "$PRIVATE_KEY" 2>/dev/null || true)
fi
if [ -z "$OWNER_ADDRESS" ]; then
  echo -e "${YELLOW}cast not found or failed — enter the owner address manually:${NC}"
  read -r OWNER_ADDRESS
fi

# Default thresholds (override via .env)
SUP_ETH=${SUPPORTER_THRESHOLD_ETH:-0.01}
SUP2_ETH=${SUPER_SUPPORTER_THRESHOLD_ETH:-0.1}
WHALE_ETH=${WHALE_THRESHOLD_ETH:-1.0}

# Convert ETH → wei via awk (works without cast/python)
eth_to_wei() { awk "BEGIN {printf \"%.0f\", $1 * 1e18}"; }
SUP_WEI=$(eth_to_wei "$SUP_ETH")
SUP2_WEI=$(eth_to_wei "$SUP2_ETH")
WHALE_WEI=$(eth_to_wei "$WHALE_ETH")

echo -e "  Owner:           ${OWNER_ADDRESS}"
echo -e "  Supporter:       ${SUP_ETH} ETH  (${SUP_WEI} wei)"
echo -e "  SuperSupporter:  ${SUP2_ETH} ETH (${SUP2_WEI} wei)"
echo -e "  Whale:           ${WHALE_ETH} ETH  (${WHALE_WEI} wei)"

if command -v cast &>/dev/null; then
  cast send "$CONTRACT_ADDRESS" \
    "initialize(address,uint256,uint256,uint256)" \
    "$OWNER_ADDRESS" "$SUP_WEI" "$SUP2_WEI" "$WHALE_WEI" \
    --private-key "$PRIVATE_KEY" \
    --rpc-url "$RPC_URL" \
    --max-fee-per-gas "500000000" \
    && echo -e "${GREEN}✓ Contract initialized${NC}" \
    || echo -e "${RED}✗ Initialization failed — call initialize() manually via the UI or cast${NC}"
else
  echo -e "${YELLOW}cast (Foundry) not found. Initialize the contract manually:${NC}"
  echo -e "  cast send ${CONTRACT_ADDRESS} \"initialize(address,uint256,uint256,uint256)\" \\"
  echo -e "    ${OWNER_ADDRESS} ${SUP_WEI} ${SUP2_WEI} ${WHALE_WEI} \\"
  echo -e "    --private-key \$PRIVATE_KEY --rpc-url ${RPC_URL}"
fi

# Persist deployed address for reference
echo "$CONTRACT_ADDRESS" > packages/contract/deployed_address.txt

echo -e "\n${GREEN}=== Deployment complete! ===${NC}"
echo -e "Contract: ${CONTRACT_ADDRESS}"
echo -e "Run ${YELLOW}./start.sh${NC} to launch the frontend."
