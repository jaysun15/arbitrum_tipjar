import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { arbitrum, arbitrumSepolia } from 'wagmi/chains';

export const wagmiConfig = getDefaultConfig({
  appName: 'TipJar',
  projectId: process.env.NEXT_PUBLIC_WALLET_CONNECT_ID || 'demo',
  // Arbitrum One (mainnet) + Arbitrum Sepolia (testnet) — both supported.
  // Users on Sepolia will interact with NEXT_PUBLIC_TESTNET_CONTRACT_ADDRESS.
  chains: [arbitrum, arbitrumSepolia],
  ssr: true,
});

export const CHAIN_IDS = {
  mainnet: arbitrum.id,          // 42161
  testnet: arbitrumSepolia.id,   // 421614
} as const;
