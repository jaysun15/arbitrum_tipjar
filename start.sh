#!/usr/bin/env bash
# =============================================================================
# TipJar — Start Script
# Launches the Next.js frontend dev server.
# =============================================================================
set -euo pipefail

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'

if [ -f .env ]; then set -a; source .env; set +a; fi

echo -e "${GREEN}=== TipJar — Starting Frontend ===${NC}"

if [ -z "${NEXT_PUBLIC_CONTRACT_ADDRESS:-}" ] || [ "${NEXT_PUBLIC_CONTRACT_ADDRESS}" = "0x_DEPLOY_ADDRESS_HERE" ]; then
  echo -e "${YELLOW}Warning: NEXT_PUBLIC_CONTRACT_ADDRESS is not set in .env${NC}"
  echo -e "${YELLOW}Run ./deploy.sh first, or set it manually.${NC}\n"
fi

cd packages/frontend
echo -e "${GREEN}Starting Next.js on http://localhost:3000${NC}"
echo -e "Press Ctrl+C to stop.\n"
npm run dev
