// ─── Contract addresses ───────────────────────────────────────────────────────
// Mainnet (Arbitrum One)  — set by deploy.sh via NEXT_PUBLIC_CONTRACT_ADDRESS
// Testnet (Arbitrum Sepolia) — set by setup-testnet.sh via NEXT_PUBLIC_TESTNET_CONTRACT_ADDRESS
const MAINNET_ADDRESS =
  (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS as `0x${string}`) ?? '0x0000000000000000000000000000000000000000';
const TESTNET_ADDRESS =
  (process.env.NEXT_PUBLIC_TESTNET_CONTRACT_ADDRESS as `0x${string}`) ?? '0x0000000000000000000000000000000000000000';

/** Returns the TipJar contract address for the given chainId. */
export function getTipjarAddress(chainId: number | undefined): `0x${string}` {
  if (chainId === 421614) return TESTNET_ADDRESS;  // Arbitrum Sepolia
  return MAINNET_ADDRESS;                           // Arbitrum One (default)
}

// Convenience export — resolved at build time for SSR/static usage (mainnet).
export const TIPJAR_ADDRESS = MAINNET_ADDRESS;

// ─── ABI ─────────────────────────────────────────────────────────────────────
// Mirrors packages/contract/abi.json — update here if contract changes.
export const TIPJAR_ABI = [
  { type: 'function', name: 'initialize',    inputs: [{ name: 'owner', type: 'address' }, { name: 'supporter', type: 'uint256' }, { name: 'superSupporter', type: 'uint256' }, { name: 'whale', type: 'uint256' }], outputs: [], stateMutability: 'nonpayable' },
  { type: 'function', name: 'tip',           inputs: [], outputs: [], stateMutability: 'payable' },
  { type: 'function', name: 'setVipMessage', inputs: [{ name: 'message', type: 'string' }], outputs: [], stateMutability: 'nonpayable' },
  { type: 'function', name: 'setThresholds', inputs: [{ name: 'supporter', type: 'uint256' }, { name: 'superSupporter', type: 'uint256' }, { name: 'whale', type: 'uint256' }], outputs: [], stateMutability: 'nonpayable' },
  { type: 'function', name: 'withdraw',      inputs: [], outputs: [], stateMutability: 'nonpayable' },
  { type: 'function', name: 'owner',         inputs: [], outputs: [{ name: '', type: 'address' }], stateMutability: 'view' },
  { type: 'function', name: 'getTier',       inputs: [{ name: 'tipper', type: 'address' }], outputs: [{ name: '', type: 'uint8' }], stateMutability: 'view' },
  { type: 'function', name: 'getTipperInfo', inputs: [{ name: 'tipper', type: 'address' }], outputs: [{ name: 'totalTipped', type: 'uint256' }, { name: 'tipCount', type: 'uint256' }, { name: 'vipMessage', type: 'string' }], stateMutability: 'view' },
  { type: 'function', name: 'getStats',      inputs: [], outputs: [{ name: 'totalTips', type: 'uint256' }, { name: 'totalTippers', type: 'uint256' }], stateMutability: 'view' },
  { type: 'function', name: 'getThresholds', inputs: [], outputs: [{ name: 'supporter', type: 'uint256' }, { name: 'superSupporter', type: 'uint256' }, { name: 'whale', type: 'uint256' }], stateMutability: 'view' },
  { type: 'event', name: 'TipReceived',       inputs: [{ name: 'tipper', type: 'address', indexed: true }, { name: 'amount', type: 'uint256', indexed: false }, { name: 'newTotal', type: 'uint256', indexed: false }, { name: 'tier', type: 'uint8', indexed: false }] },
  { type: 'event', name: 'VipMessageSet',     inputs: [{ name: 'tipper', type: 'address', indexed: true }, { name: 'message', type: 'string', indexed: false }] },
  { type: 'event', name: 'ThresholdsUpdated', inputs: [{ name: 'supporter', type: 'uint256', indexed: false }, { name: 'superSupporter', type: 'uint256', indexed: false }, { name: 'whale', type: 'uint256', indexed: false }] },
  { type: 'error', name: 'NotOwner',           inputs: [] },
  { type: 'error', name: 'NotSupporter',       inputs: [] },
  { type: 'error', name: 'ZeroTip',            inputs: [] },
  { type: 'error', name: 'AlreadyInitialized', inputs: [] },
  { type: 'error', name: 'TransferFailed',     inputs: [] },
] as const;

// ─── Tier helpers ─────────────────────────────────────────────────────────────
export const TIER_LABELS = ['None', 'Supporter', 'SuperSupporter', 'Whale'] as const;
export type TierLabel = (typeof TIER_LABELS)[number];

export function tierLabel(tier: number): TierLabel {
  return TIER_LABELS[Math.min(tier, 3)] ?? 'None';
}

export const TIER_COLORS: Record<TierLabel, string> = {
  None:           'badge-ghost',
  Supporter:      'badge-success',
  SuperSupporter: 'badge-info',
  Whale:          'badge-secondary',
};

export const TIER_ICONS: Record<TierLabel, string> = {
  None:           '—',
  Supporter:      '🌱',
  SuperSupporter: '⚡',
  Whale:          '🐳',
};
