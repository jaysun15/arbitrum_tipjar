'use client';

import { useState } from 'react';
import { useAccount } from 'wagmi';
import { TierBadge } from './TierBadge';
import { useTier, useTipperInfo, useSetVipMessage } from '@/hooks/useTipJar';

export function VipLounge() {
  const { address, isConnected } = useAccount();
  const { data: tier,       isLoading: tierLoading       } = useTier(address);
  const { data: tipperInfo, isLoading: infoLoading       } = useTipperInfo(address);
  const { setMessage, isPending, isConfirming, isSuccess, error, reset } = useSetVipMessage();

  const [draft, setDraft] = useState('');
  const tierNum = tier !== undefined ? Number(tier) : 0;

  if (!isConnected) {
    return (
      <div className="card bg-base-100 shadow-xl border border-dashed border-base-300">
        <div className="card-body items-center text-center opacity-50">
          <div className="text-3xl">🔒</div>
          <h2 className="card-title">VIP Lounge</h2>
          <p className="text-sm">Connect your wallet to check your VIP status.</p>
        </div>
      </div>
    );
  }

  if (tierLoading || infoLoading) {
    return (
      <div className="card bg-base-100 shadow-xl">
        <div className="card-body items-center">
          <span className="loading loading-spinner loading-md" />
        </div>
      </div>
    );
  }

  // Not yet Supporter
  if (tierNum === 0) {
    return (
      <div className="card bg-base-100 shadow-xl border border-dashed border-base-300">
        <div className="card-body">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🔒</span>
            <h2 className="card-title">VIP Lounge</h2>
          </div>
          <p className="text-sm text-base-content/60">
            Reach <strong>Supporter</strong> tier to unlock the VIP Lounge and set a public message.
          </p>

          {/* Progress hint */}
          {tipperInfo && (
            <div className="mt-3">
              <div className="flex justify-between text-xs mb-1">
                <span>Your total</span>
                <span>{parseFloat((Number(tipperInfo[0]) / 1e18).toFixed(6))} ETH</span>
              </div>
              <progress className="progress progress-primary w-full" value={0} max={100} />
              <p className="text-xs text-base-content/40 mt-1">Keep tipping to level up!</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Supporter+ — show VIP Lounge
  const currentMessage = tipperInfo ? (tipperInfo[2] as string) : '';

  return (
    <div className="card bg-gradient-to-br from-base-100 to-base-200 shadow-xl border border-primary/30">
      <div className="card-body">
        <div className="flex items-center justify-between">
          <h2 className="card-title">✨ VIP Lounge</h2>
          <TierBadge tier={tierNum} size="md" />
        </div>

        <p className="text-sm text-base-content/60">
          You have VIP access. Set a public message that appears on the leaderboard.
        </p>

        {currentMessage && (
          <div className="alert alert-info py-2 text-sm">
            <span className="font-semibold">Current message:</span>
            <span className="italic ml-1">&ldquo;{currentMessage}&rdquo;</span>
          </div>
        )}

        {isSuccess ? (
          <div className="alert alert-success mt-2">
            <span>✅ VIP message updated!</span>
            <button className="btn btn-sm btn-ghost" onClick={reset}>Update again</button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim()) setMessage(draft.trim());
            }}
            className="flex flex-col gap-3 mt-1"
          >
            <textarea
              className="textarea textarea-bordered w-full text-sm"
              placeholder="Your VIP message (shown on the leaderboard)…"
              maxLength={140}
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <div className="flex justify-between items-center">
              <span className="text-xs text-base-content/40">{draft.length}/140</span>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={!draft.trim() || isPending || isConfirming}
              >
                {isPending    ? <><span className="loading loading-spinner loading-xs" /> Confirm…</> :
                 isConfirming ? <><span className="loading loading-spinner loading-xs" /> Saving…</> :
                 'Set Message'}
              </button>
            </div>
            {error && (
              <p className="text-error text-xs">{(error as Error).message?.slice(0, 120)}</p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
