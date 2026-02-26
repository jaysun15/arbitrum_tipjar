'use client';

import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount, useChainId } from 'wagmi';
import { StatsBar }   from '@/components/tipjar/StatsBar';
import { TipForm }    from '@/components/tipjar/TipForm';
import { VipLounge }  from '@/components/tipjar/VipLounge';
import { Leaderboard } from '@/components/tipjar/Leaderboard';
import { OwnerPanel } from '@/components/tipjar/OwnerPanel';
import { TierBadge }  from '@/components/tipjar/TierBadge';
import { useTier }    from '@/hooks/useTipJar';

function ConnectedTierBadge() {
  const { address } = useAccount();
  const { data: tier } = useTier(address);
  if (tier === undefined) return null;
  return <TierBadge tier={Number(tier)} size="sm" />;
}

function NetworkBadge() {
  const chainId = useChainId();
  if (chainId !== 421614) return null;
  return (
    <span className="badge badge-warning badge-sm font-mono">
      TESTNET
    </span>
  );
}

export default function Home() {
  const chainId = useChainId();
  const explorer = chainId === 421614 ? 'https://sepolia.arbiscan.io' : 'https://arbiscan.io';
  const explorerName = chainId === 421614 ? 'Sepolia Arbiscan' : 'Arbiscan';

  return (
    <main className="min-h-screen bg-base-200">
      {/* ── Navbar ─────────────────────────────────────────────────── */}
      <div className="navbar bg-base-100 shadow-lg px-4 sticky top-0 z-50">
        <div className="flex-1 flex items-center gap-3">
          <span className="text-2xl">🫙</span>
          <span className="text-xl font-bold">TipJar</span>
          <NetworkBadge />
          <span className="text-xs text-base-content/40 hidden sm:inline">Arbitrum</span>
        </div>
        <div className="flex-none flex items-center gap-3">
          <ConnectedTierBadge />
          <ConnectButton chainStatus="icon" showBalance={false} />
        </div>
      </div>

      {/* ── Hero ───────────────────────────────────────────────────── */}
      <div className="bg-gradient-to-b from-base-100 to-base-200 py-10 px-4 text-center">
        <h1 className="text-4xl font-extrabold mb-2">
          Tip. Earn tiers. Get perks. 🐳
        </h1>
        <p className="text-base-content/60 max-w-lg mx-auto">
          Send ETH tips on Arbitrum One. Accumulate enough and unlock{' '}
          <strong>Supporter</strong>, <strong>SuperSupporter</strong>, or{' '}
          <strong>Whale</strong> status — plus a spot in the VIP Lounge.
        </p>

        {/* Tier legend */}
        <div className="flex flex-wrap justify-center gap-3 mt-6">
          {([1, 2, 3] as const).map((t) => (
            <TierBadge key={t} tier={t} size="md" />
          ))}
        </div>
      </div>

      {/* ── Body ───────────────────────────────────────────────────── */}
      <div className="max-w-5xl mx-auto px-4 py-8 flex flex-col gap-8">

        {/* Stats */}
        <StatsBar />

        {/* Tip form + VIP Lounge side by side */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <TipForm />
          <VipLounge />
        </div>

        {/* Owner panel (only renders for contract owner) */}
        <OwnerPanel />

        {/* Leaderboard */}
        <Leaderboard />

        {/* Footer */}
        <footer className="text-center text-xs text-base-content/30 py-4">
          TipJar — built with{' '}
          <a href="https://docs.arbitrum.io/stylus/stylus-gentle-introduction" className="link link-hover" target="_blank" rel="noopener noreferrer">
            Arbitrum Stylus
          </a>{' '}
          ·{' '}
          <a href={explorer} className="link link-hover" target="_blank" rel="noopener noreferrer">
            {explorerName}
          </a>
        </footer>
      </div>
    </main>
  );
}
