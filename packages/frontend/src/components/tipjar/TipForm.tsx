'use client';

import { useState } from 'react';
import { useAccount } from 'wagmi';
import { formatEther } from 'viem';
import { useSendTip } from '@/hooks/useTipJar';

export function TipForm() {
  const { isConnected } = useAccount();
  const [amount, setAmount] = useState('');
  const { sendTip, isPending, isConfirming, isSuccess, error, reset } = useSendTip();

  const presets = ['0.001', '0.005', '0.01', '0.05', '0.1'];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || parseFloat(amount) <= 0) return;
    sendTip(amount);
  };

  if (!isConnected) {
    return (
      <div className="card bg-base-100 shadow-xl">
        <div className="card-body items-center text-center">
          <div className="text-4xl mb-2">🫙</div>
          <h2 className="card-title">Send a Tip</h2>
          <p className="text-base-content/60">Connect your wallet to send ETH tips and earn tier status.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="card bg-base-100 shadow-xl">
      <div className="card-body">
        <h2 className="card-title">
          <span>🫙</span> Send a Tip
        </h2>
        <p className="text-sm text-base-content/60">
          Tips accumulate toward your tier. Supporter+ tippers unlock the VIP Lounge.
        </p>

        {isSuccess ? (
          <div className="alert alert-success mt-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="stroke-current shrink-0 h-6 w-6" fill="none" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <p className="font-bold">Tip sent! 🎉</p>
              <p className="text-sm">Your tier may have updated — check the leaderboard.</p>
            </div>
            <button className="btn btn-sm btn-ghost" onClick={reset}>Send another</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3 mt-2">
            {/* Quick-pick presets */}
            <div className="flex flex-wrap gap-2">
              {presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`btn btn-sm ${amount === p ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setAmount(p)}
                >
                  {p} ETH
                </button>
              ))}
            </div>

            {/* Custom amount input */}
            <label className="input input-bordered flex items-center gap-2">
              <span className="text-base-content/50 text-sm font-mono">ETH</span>
              <input
                type="number"
                step="0.001"
                min="0.0001"
                placeholder="Custom amount"
                className="grow"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>

            {error && (
              <div className="alert alert-error text-sm py-2">
                <span>Error: {(error as Error).message?.slice(0, 120)}</span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={!amount || parseFloat(amount) <= 0 || isPending || isConfirming}
            >
              {isPending ? (
                <><span className="loading loading-spinner loading-sm" /> Confirm in wallet…</>
              ) : isConfirming ? (
                <><span className="loading loading-spinner loading-sm" /> Confirming…</>
              ) : (
                `Send ${amount || '?'} ETH`
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
