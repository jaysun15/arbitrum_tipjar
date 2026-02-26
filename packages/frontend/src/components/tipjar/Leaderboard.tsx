'use client';

import { useMemo } from 'react';
import { formatEther } from 'viem';
import { useChainId } from 'wagmi';
import { TierBadge } from './TierBadge';
import { useTipReceivedEvents, useVipMessageSetEvents } from '@/hooks/useTipJar';

interface TipperRow {
  address: `0x${string}`;
  total: bigint;
  tipCount: number;
  tier: number;
  vipMessage: string;
}

function shortenAddress(addr: string) {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function useExplorer() {
  const chainId = useChainId();
  return chainId === 421614 ? 'https://sepolia.arbiscan.io' : 'https://arbiscan.io';
}

export function Leaderboard() {
  const { data: tipEvents,      isLoading: loadingTips } = useTipReceivedEvents();
  const { data: vipEvents,      isLoading: loadingVip  } = useVipMessageSetEvents();
  const explorer = useExplorer();

  // Build leaderboard rows from on-chain events
  const rows: TipperRow[] = useMemo(() => {
    if (!tipEvents) return [];

    // Aggregate per tipper from TipReceived events
    const map = new Map<`0x${string}`, { total: bigint; tipCount: number; tier: number }>();
    for (const log of tipEvents) {
      const { tipper, newTotal, tier } = log.args as {
        tipper: `0x${string}`;
        newTotal: bigint;
        tier: number;
      };
      if (!tipper) continue;
      const prev = map.get(tipper);
      map.set(tipper, {
        total:    newTotal,                            // last event holds current total
        tipCount: (prev?.tipCount ?? 0) + 1,
        tier:     Number(tier),
      });
    }

    // Collect latest VIP messages from VipMessageSet events
    const vipMap = new Map<`0x${string}`, string>();
    if (vipEvents) {
      for (const log of vipEvents) {
        const { tipper, message } = log.args as { tipper: `0x${string}`; message: string };
        if (tipper) vipMap.set(tipper, message ?? '');
      }
    }

    // Merge and sort by total descending
    return Array.from(map.entries())
      .map(([address, data]) => ({
        address,
        ...data,
        vipMessage: vipMap.get(address) ?? '',
      }))
      .sort((a, b) => (b.total > a.total ? 1 : b.total < a.total ? -1 : 0));
  }, [tipEvents, vipEvents]);

  const isLoading = loadingTips || loadingVip;

  return (
    <div className="card bg-base-100 shadow-xl">
      <div className="card-body">
        <h2 className="card-title">🏆 Leaderboard</h2>
        <p className="text-sm text-base-content/60">Top tippers ranked by cumulative ETH. Data sourced from on-chain events.</p>

        {isLoading && (
          <div className="flex justify-center py-10">
            <span className="loading loading-spinner loading-lg text-primary" />
          </div>
        )}

        {!isLoading && rows.length === 0 && (
          <div className="text-center py-10 text-base-content/40">
            No tips yet — be the first! 🚀
          </div>
        )}

        {!isLoading && rows.length > 0 && (
          <div className="overflow-x-auto mt-2">
            <table className="table table-zebra w-full">
              <thead>
                <tr>
                  <th className="w-8">#</th>
                  <th>Tipper</th>
                  <th>Tier</th>
                  <th className="text-right">Total Tipped</th>
                  <th className="text-right">Tips</th>
                  <th>VIP Message</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={row.address} className={idx === 0 ? 'font-bold' : ''}>
                    <td className="text-base-content/50">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                    </td>
                    <td className="font-mono text-sm">
                      <a
                        href={`${explorer}/address/${row.address}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link link-hover"
                      >
                        {shortenAddress(row.address)}
                      </a>
                    </td>
                    <td>
                      <TierBadge tier={row.tier} size="sm" />
                    </td>
                    <td className="text-right font-mono">
                      {parseFloat(formatEther(row.total)).toFixed(4)} ETH
                    </td>
                    <td className="text-right text-base-content/60">{row.tipCount}</td>
                    <td className="italic text-base-content/70 max-w-xs truncate">
                      {row.vipMessage || <span className="text-base-content/30">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
