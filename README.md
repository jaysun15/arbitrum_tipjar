# TipJar — Arbitrum One

A full-stack tipping dApp built with **Stylus (Rust)** on Arbitrum One. Anyone can send ETH tips; tippers earn tier status (Supporter / SuperSupporter / Whale) as their cumulative total grows, unlocking a VIP Lounge where they can set a public message.

## Deployments

| Network | Address |
|---------|--------|
| Arbitrum One | [`0xba39c706dc01a10c974d5dc355e0725def232e2e`](https://arbiscan.io/address/0xba39c706dc01a10c974d5dc355e0725def232e2e) |
| Arbitrum Sepolia | [`0xbA39c706Dc01A10C974d5DC355E0725dEf232E2e`](https://sepolia.arbiscan.io/address/0xbA39c706Dc01A10C974d5DC355E0725dEf232E2e) |

> Built with [ARBuilder](https://github.com/Quantum3-Labs/ARBuilder)

## Features

- **TipJar contract** (Stylus/Rust) — accepts ETH tips, tracks per-tipper totals, derives tier, emits events
- **3 configurable tiers** — owner can update thresholds at any time
- **VIP messages** — Supporter+ tippers can set a short public message
- **Next.js frontend** — wagmi v2 + RainbowKit, DaisyUI, supports Arbitrum One & Sepolia
- **Leaderboard** — live list of top tippers with tier badges and VIP messages
- **No backend** — all data read directly from the chain

## Project Structure

```
tipjar/
├── packages/
│   ├── contract/          # Stylus/Rust TipJar contract
│   └── frontend/          # Next.js frontend
├── setup.sh               # Install toolchain & dependencies
├── deploy.sh              # Build, deploy, and initialize contract
├── start.sh               # Launch frontend dev server
└── .env.example           # Environment variable template
```

## Quick Start

### Deploying to Arbitrum One (Mainnet)

```bash
# 1. Copy and fill in environment variables
cp .env.example .env
# Edit .env: set PRIVATE_KEY and NEXT_PUBLIC_WALLET_CONNECT_ID

# 2. Install toolchain and frontend dependencies
./setup.sh

# 3. Deploy contract to Arbitrum One
./deploy.sh

# 4. Start the frontend
./start.sh
# → http://localhost:3000
```

### Testing on Arbitrum Sepolia (Testnet)

```bash
# 1. Copy testnet environment template
cp .env.testnet.example .env.testnet
# Edit .env.testnet: set PRIVATE_KEY and NEXT_PUBLIC_WALLET_CONNECT_ID

# 2. Run automated testnet setup (deploys contract + initializes)
./setup-testnet.sh

# 3. Start the frontend
./start.sh
# → http://localhost:3000
```

The frontend will automatically detect and connect to the network your wallet is on.

## Switching Between Networks

The TipJar dApp supports both **Arbitrum One (mainnet)** and **Arbitrum Sepolia (testnet)**. The frontend is chain-aware and automatically detects which network you're connected to.

### Environment Variables

**For Mainnet (Arbitrum One):**
Create or use `.env`:
```
PRIVATE_KEY=0x...your_private_key...
NEXT_PUBLIC_WALLET_CONNECT_ID=your_wallet_connect_id
```

**For Testnet (Arbitrum Sepolia):**
Create or use `.env.testnet`:
```
PRIVATE_KEY=0x...your_testnet_private_key...
NEXT_PUBLIC_WALLET_CONNECT_ID=your_wallet_connect_id
```

### What Changes Between Networks

| Component | Mainnet (Arbitrum One) | Testnet (Arbitrum Sepolia) |
|-----------|------------------------|---------------------------|
| **Chain ID** | 42161 | 421614 |
| **RPC URL** | Arbitrum One public RPC | Arbitrum Sepolia public RPC |
| **Contract Address** | Deployed dynamically via `deploy.sh` | Deployed dynamically via `setup-testnet.sh` |
| **Environment File** | `.env` | `.env.testnet` |
| **Deployment Script** | `./deploy.sh` | `./setup-testnet.sh` |
| **Frontend Config** | [src/config/wagmi.ts](src/config/wagmi.ts) (supports both) | [src/config/wagmi.ts](src/config/wagmi.ts) (supports both) |

### Files That Handle Network Detection

1. **[packages/frontend/src/config/wagmi.ts](packages/frontend/src/config/wagmi.ts)**
   - Configures wagmi with both Arbitrum One and Arbitrum Sepolia chains
   - Automatically connects to the network your wallet is on

2. **[packages/frontend/src/config/contract.ts](packages/frontend/src/config/contract.ts)**
   - Dynamically resolves contract address based on connected chain
   - Returns the correct contract address for mainnet or testnet

3. **[packages/contract/src/lib.rs](packages/contract/src/lib.rs)**
   - Stylus contract code (same for both networks)
   - Deployed separately to each network

### Deployment Workflow

**To deploy to Arbitrum One (Mainnet):**
```bash
./deploy.sh
# Builds contract, deploys to Arbitrum One, initializes, saves address
```

**To deploy to Arbitrum Sepolia (Testnet):**
```bash
./setup-testnet.sh
# Installs dependencies, builds contract, deploys to Sepolia, initializes, saves address
```

### Contract Address Management

- **Mainnet Address**: Saved to `packages/contract/deployed_address.txt` after `./deploy.sh`
- **Testnet Address**: Saved to `packages/contract/deployed_address_testnet.txt` after `./setup-testnet.sh`

The frontend automatically reads the correct address from [packages/frontend/src/config/contract.ts](packages/frontend/src/config/contract.ts), which determines which to use based on the connected chain.

### Switching Your Wallet Between Networks

To switch from mainnet to testnet or vice versa:

1. **In RainbowKit Modal**: Click your connected wallet → switch to "Arbitrum One" (mainnet) or "Arbitrum Sepolia" (testnet)
2. **Automatic Detection**: The frontend will immediately update the contract address and UI
3. **Ensure Balance**: Make sure your wallet has ETH on the network you're switching to
4. **Use a Faucet for Testnet**: Get free testnet ETH from [Arbitrum Sepolia Faucet](https://faucet.arbitrum.io/)

## Tier Thresholds (defaults)

| Tier | Default Threshold |
|------|-------------------|
| Supporter | 0.01 ETH cumulative |
| SuperSupporter | 0.1 ETH cumulative |
| Whale | 1.0 ETH cumulative |

Owner can update thresholds by calling `setThresholds()` from the Owner Panel in the UI.

## Contract Methods

| Method | Description |
|--------|-------------|
| `tip()` payable | Send an ETH tip |
| `getTier(address)` | Get tier (0-3) for an address |
| `getTipperInfo(address)` | Get total, count, vip_message |
| `getStats()` | Get (totalTips, totalTippers) |
| `getThresholds()` | Get current tier thresholds |
| `setVipMessage(string)` | Set VIP message (Supporter+ only) |
| `setThresholds(...)` | Update tier thresholds (owner only) |
| `withdraw()` | Withdraw all funds (owner only) |
| `initialize(...)` | One-time setup (called by deploy.sh) |

## Events

- `TipReceived(tipper, amount, newTotal, tier)`
- `VipMessageSet(tipper, message)`
- `ThresholdsUpdated(supporter, superSupporter, whale)`

