'use client';

import { useReadContract, useWriteContract, useWaitForTransactionReceipt, usePublicClient, useChainId } from 'wagmi';
import { useQuery } from '@tanstack/react-query';
import { parseEther } from 'viem';
import { getTipjarAddress, TIPJAR_ABI } from '@/config/contract';

// ─── Internal helper: resolves the contract address for the current chain ─────
function useAddress() {
  const chainId = useChainId();
  return getTipjarAddress(chainId);
}

// ─── Read hooks ───────────────────────────────────────────────────────────────

/** Global stats: total ETH tipped and number of unique tippers. */
export function useStats() {
  const address = useAddress();
  return useReadContract({
    address,
    abi: TIPJAR_ABI,
    functionName: 'getStats',
  });
}

/** Per-tipper data: (totalTipped, tipCount, vipMessage). */
export function useTipperInfo(tipper: `0x${string}` | undefined) {
  const address = useAddress();
  return useReadContract({
    address,
    abi: TIPJAR_ABI,
    functionName: 'getTipperInfo',
    args: tipper ? [tipper] : undefined,
    query: { enabled: !!tipper },
  });
}

/** Tier (0=None, 1=Supporter, 2=SuperSupporter, 3=Whale) for a given address. */
export function useTier(tipper: `0x${string}` | undefined) {
  const address = useAddress();
  return useReadContract({
    address,
    abi: TIPJAR_ABI,
    functionName: 'getTier',
    args: tipper ? [tipper] : undefined,
    query: { enabled: !!tipper },
  });
}

/** Current tier thresholds in wei. */
export function useThresholds() {
  const address = useAddress();
  return useReadContract({
    address,
    abi: TIPJAR_ABI,
    functionName: 'getThresholds',
  });
}

/** Contract owner address. */
export function useOwner() {
  const address = useAddress();
  return useReadContract({
    address,
    abi: TIPJAR_ABI,
    functionName: 'owner',
  });
}

// ─── Write hooks ──────────────────────────────────────────────────────────────

/** Send an ETH tip. Pass the human-readable ETH string (e.g. "0.01"). */
export function useSendTip() {
  const address = useAddress();
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const sendTip = (ethAmount: string) => {
    writeContract({
      address,
      abi: TIPJAR_ABI,
      functionName: 'tip',
      value: parseEther(ethAmount),
    });
  };

  return { sendTip, hash, isPending, isConfirming, isSuccess, error, reset };
}

/** Set or update the caller's VIP message (Supporter+ only). */
export function useSetVipMessage() {
  const address = useAddress();
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const setMessage = (message: string) => {
    writeContract({
      address,
      abi: TIPJAR_ABI,
      functionName: 'setVipMessage',
      args: [message],
    });
  };

  return { setMessage, hash, isPending, isConfirming, isSuccess, error, reset };
}

/** Update tier thresholds (owner only). Pass values in wei as bigint. */
export function useSetThresholds() {
  const address = useAddress();
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const setThresholds = (supporter: bigint, superSupporter: bigint, whale: bigint) => {
    writeContract({
      address,
      abi: TIPJAR_ABI,
      functionName: 'setThresholds',
      args: [supporter, superSupporter, whale],
    });
  };

  return { setThresholds, hash, isPending, isConfirming, isSuccess, error, reset };
}

/** Withdraw all contract funds (owner only). */
export function useWithdraw() {
  const address = useAddress();
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const withdraw = () => {
    writeContract({
      address,
      abi: TIPJAR_ABI,
      functionName: 'withdraw',
    });
  };

  return { withdraw, hash, isPending, isConfirming, isSuccess, error, reset };
}

// ─── Event hooks ──────────────────────────────────────────────────────────────

/** All TipReceived events — used to build the leaderboard. */
export function useTipReceivedEvents() {
  const address = useAddress();
  const publicClient = usePublicClient();
  return useQuery({
    queryKey: ['tipReceivedEvents', address, publicClient?.chain?.id],
    queryFn: async () => {
      if (!publicClient || !address) return [];
      return publicClient.getContractEvents({
        address,
        abi: TIPJAR_ABI,
        eventName: 'TipReceived',
        fromBlock: BigInt(0),
      });
    },
    enabled: !!publicClient && !!address,
  });
}

/** All VipMessageSet events — used to display latest VIP messages. */
export function useVipMessageSetEvents() {
  const address = useAddress();
  const publicClient = usePublicClient();
  return useQuery({
    queryKey: ['vipMessageSetEvents', address, publicClient?.chain?.id],
    queryFn: async () => {
      if (!publicClient || !address) return [];
      return publicClient.getContractEvents({
        address,
        abi: TIPJAR_ABI,
        eventName: 'VipMessageSet',
        fromBlock: BigInt(0),
      });
    },
    enabled: !!publicClient && !!address,
  });
}
