'use client';

import { formatEther } from 'viem';
import { useStats } from '@/hooks/useTipJar';

export function StatsBar() {
  const { data, isLoading, isError } = useStats();

  const totalTips    = data ? formatEther(data[0]) : '—';
  const totalTippers = data ? data[1].toString()   : '—';

  return (
    <div className="stats stats-horizontal shadow w-full bg-base-100">
      <div className="stat">
        <div className="stat-figure text-primary text-3xl">🫙</div>
        <div className="stat-title">Total Tips</div>
        <div className="stat-value text-primary">
          {isLoading ? <span className="loading loading-dots loading-sm" /> : `${parseFloat(totalTips).toFixed(4)} ETH`}
        </div>
        <div className="stat-desc">cumulative ETH tipped</div>
      </div>

      <div className="stat">
        <div className="stat-figure text-secondary text-3xl">👥</div>
        <div className="stat-title">Tippers</div>
        <div className="stat-value text-secondary">
          {isLoading ? <span className="loading loading-dots loading-sm" /> : totalTippers}
        </div>
        <div className="stat-desc">unique wallets</div>
      </div>

      {isError && (
        <div className="stat">
          <div className="stat-desc text-error">Could not load stats — is the contract deployed?</div>
        </div>
      )}
    </div>
  );
}
