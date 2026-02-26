'use client';

import { useState } from 'react';
import { useAccount } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { useOwner, useThresholds, useSetThresholds, useWithdraw } from '@/hooks/useTipJar';

export function OwnerPanel() {
  const { address, isConnected } = useAccount();
  const { data: owner }      = useOwner();
  const { data: thresholds } = useThresholds();

  const { setThresholds, isPending: setPending, isConfirming: setConfirming, isSuccess: setOk, error: setError, reset: resetSet } = useSetThresholds();
  const { withdraw,      isPending: wPending,   isConfirming: wConfirming,   isSuccess: wOk,  error: wError,  reset: resetW   } = useWithdraw();

  const [supporter,      setSupporter]      = useState('');
  const [superSupporter, setSuperSupporter] = useState('');
  const [whale,          setWhale]          = useState('');

  // Only render for the owner
  if (!isConnected || !owner || address?.toLowerCase() !== owner.toLowerCase()) {
    return null;
  }

  const currentSup  = thresholds ? parseFloat(formatEther(thresholds[0])).toFixed(4) : '…';
  const currentSup2 = thresholds ? parseFloat(formatEther(thresholds[1])).toFixed(4) : '…';
  const currentWhale = thresholds ? parseFloat(formatEther(thresholds[2])).toFixed(4) : '…';

  return (
    <div className="card bg-warning/10 border border-warning shadow-xl">
      <div className="card-body">
        <h2 className="card-title text-warning">⚙️ Owner Panel</h2>
        <p className="text-sm text-base-content/60">Visible only to the contract owner.</p>

        {/* Current thresholds */}
        <div className="text-xs text-base-content/50 mb-1">
          Current thresholds: Supporter={currentSup} ETH / SuperSupporter={currentSup2} ETH / Whale={currentWhale} ETH
        </div>

        {/* Update thresholds */}
        {setOk ? (
          <div className="alert alert-success text-sm py-2">
            ✅ Thresholds updated!
            <button className="btn btn-xs btn-ghost ml-2" onClick={resetSet}>Update again</button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setThresholds(
                parseEther(supporter      || '0'),
                parseEther(superSupporter || '0'),
                parseEther(whale          || '0'),
              );
            }}
            className="flex flex-col gap-2"
          >
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: '🌱 Supporter',      val: supporter,      set: setSupporter },
                { label: '⚡ SuperSupporter', val: superSupporter, set: setSuperSupporter },
                { label: '🐳 Whale',          val: whale,          set: setWhale },
              ].map(({ label, val, set }) => (
                <label key={label} className="form-control">
                  <div className="label py-0"><span className="label-text text-xs">{label}</span></div>
                  <input
                    type="number" step="0.001" min="0"
                    className="input input-bordered input-sm"
                    placeholder="ETH"
                    value={val}
                    onChange={(e) => set(e.target.value)}
                  />
                </label>
              ))}
            </div>

            {setError && (
              <p className="text-error text-xs">{(setError as Error).message?.slice(0, 120)}</p>
            )}

            <button
              type="submit"
              className="btn btn-warning btn-sm"
              disabled={(!supporter && !superSupporter && !whale) || setPending || setConfirming}
            >
              {setPending || setConfirming
                ? <><span className="loading loading-spinner loading-xs" /> Updating…</>
                : 'Update Thresholds'}
            </button>
          </form>
        )}

        <div className="divider my-1" />

        {/* Withdraw funds */}
        {wOk ? (
          <div className="alert alert-success text-sm py-2">
            ✅ Funds withdrawn!
            <button className="btn btn-xs btn-ghost ml-2" onClick={resetW}>Withdraw again</button>
          </div>
        ) : (
          <>
            {wError && <p className="text-error text-xs">{(wError as Error).message?.slice(0, 120)}</p>}
            <button
              className="btn btn-outline btn-error btn-sm"
              disabled={wPending || wConfirming}
              onClick={withdraw}
            >
              {wPending || wConfirming
                ? <><span className="loading loading-spinner loading-xs" /> Withdrawing…</>
                : '💸 Withdraw All Funds'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
