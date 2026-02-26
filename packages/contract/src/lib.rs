#![cfg_attr(not(any(test, feature = "export-abi")), no_main)]
#![cfg_attr(not(any(test, feature = "export-abi")), no_std)]
#![allow(deprecated)] // msg::sender() / msg::value() / evm::log() are deprecated but functional
#[macro_use]
extern crate alloc;

use alloc::string::String;
use alloc::vec::Vec;
use stylus_sdk::{
    alloy_primitives::{Address, U256, U8},
    alloy_sol_types::{sol, SolError},
    call::transfer_eth,
    contract, evm, msg,
    prelude::*,
};

// ─── Events ───────────────────────────────────────────────────────────────────

sol! {
    /// Emitted when a tip is received.
    event TipReceived(address indexed tipper, uint256 amount, uint256 newTotal, uint8 tier);

    /// Emitted when a Supporter+ tipper sets or updates their VIP message.
    event VipMessageSet(address indexed tipper, string message);

    /// Emitted by the owner when tier thresholds change.
    event ThresholdsUpdated(uint256 supporter, uint256 superSupporter, uint256 whale);
}

// ─── Errors ───────────────────────────────────────────────────────────────────

sol! {
    error NotOwner();
    error NotSupporter();
    error ZeroTip();
    error AlreadyInitialized();
    error TransferFailed();
}

// ─── Storage ──────────────────────────────────────────────────────────────────

sol_storage! {
    #[entrypoint]
    pub struct TipJar {
        // Access control
        address owner;
        uint8 initialized;   // 0 = not initialized, 1 = initialized

        // Tier thresholds (in wei)
        uint256 supporter_threshold;
        uint256 super_supporter_threshold;
        uint256 whale_threshold;

        // Aggregate stats
        uint256 total_tips;
        uint256 total_tippers;

        // Per-tipper tracking
        mapping(address => uint256) tip_totals;
        mapping(address => uint256) tip_counts;
        mapping(address => string)  vip_messages;
        mapping(address => uint8)   is_tipper;   // 0 = not tipper, 1 = tipper
    }
}

// ─── Public interface ─────────────────────────────────────────────────────────

#[public]
impl TipJar {
    // ── Admin ──────────────────────────────────────────────────────────────

    /// One-time initializer. Must be called right after deployment.
    /// Sets the owner and the initial tier thresholds (in wei).
    pub fn initialize(
        &mut self,
        owner: Address,
        supporter: U256,
        super_supporter: U256,
        whale: U256,
    ) -> Result<(), Vec<u8>> {
        if self.initialized.get() != U8::ZERO {
            return Err(AlreadyInitialized {}.abi_encode());
        }
        self.owner.set(owner);
        self.initialized.set(U8::from(1u8));
        self.supporter_threshold.set(supporter);
        self.super_supporter_threshold.set(super_supporter);
        self.whale_threshold.set(whale);
        Ok(())
    }

    /// Update tier thresholds. Owner only.
    pub fn set_thresholds(
        &mut self,
        supporter: U256,
        super_supporter: U256,
        whale: U256,
    ) -> Result<(), Vec<u8>> {
        self.only_owner()?;
        self.supporter_threshold.set(supporter);
        self.super_supporter_threshold.set(super_supporter);
        self.whale_threshold.set(whale);
        evm::log(ThresholdsUpdated {
            supporter,
            superSupporter: super_supporter,
            whale,
        });
        Ok(())
    }

    /// Withdraw all contract ETH to the owner wallet. Owner only.
    pub fn withdraw(&mut self) -> Result<(), Vec<u8>> {
        self.only_owner()?;
        let owner = self.owner.get();
        let balance = contract::balance();
        transfer_eth(owner, balance)
            .map_err(|_| TransferFailed {}.abi_encode())?;
        Ok(())
    }

    // ── Tipping ────────────────────────────────────────────────────────────

    /// Send an ETH tip. msg.value is the tip amount; must be > 0.
    #[payable]
    pub fn tip(&mut self) -> Result<(), Vec<u8>> {
        let sender = msg::sender();
        let amount = msg::value();

        if amount == U256::ZERO {
            return Err(ZeroTip {}.abi_encode());
        }

        // Track new unique tippers
        if self.is_tipper.get(sender) == U8::ZERO {
            self.is_tipper.setter(sender).set(U8::from(1u8));
            let n = self.total_tippers.get();
            self.total_tippers.set(n + U256::from(1u8));
        }

        // Update per-tipper state
        let prev_total = self.tip_totals.get(sender);
        let new_total = prev_total + amount;
        self.tip_totals.setter(sender).set(new_total);

        let prev_count = self.tip_counts.get(sender);
        self.tip_counts.setter(sender).set(prev_count + U256::from(1u8));

        // Update global total
        let g = self.total_tips.get();
        self.total_tips.set(g + amount);

        // Derive tier after update
        let tier = self.tier_from_total(new_total);

        evm::log(TipReceived {
            tipper: sender,
            amount,
            newTotal: new_total,
            tier,
        });

        Ok(())
    }

    // ── VIP ────────────────────────────────────────────────────────────────

    /// Set or update the caller's VIP message. Requires tier >= Supporter (1).
    pub fn set_vip_message(&mut self, message: String) -> Result<(), Vec<u8>> {
        let sender = msg::sender();
        if self.get_tier(sender) == 0 {
            return Err(NotSupporter {}.abi_encode());
        }
        self.vip_messages.setter(sender).set_str(&message);
        evm::log(VipMessageSet {
            tipper: sender,
            message,
        });
        Ok(())
    }

    // ── Read-only views ────────────────────────────────────────────────────

    /// Returns the owner address.
    pub fn owner(&self) -> Address {
        self.owner.get()
    }

    /// Returns the caller's tier: 0=None, 1=Supporter, 2=SuperSupporter, 3=Whale.
    pub fn get_tier(&self, tipper: Address) -> u8 {
        let total = self.tip_totals.get(tipper);
        self.tier_from_total(total)
    }

    /// Returns (total_tipped_wei, tip_count, vip_message) for a given address.
    pub fn get_tipper_info(&self, tipper: Address) -> (U256, U256, String) {
        let total = self.tip_totals.get(tipper);
        let count = self.tip_counts.get(tipper);
        let vip   = self.vip_messages.get(tipper).get_string();
        (total, count, vip)
    }

    /// Returns (total_tips_wei, total_tippers) — global stats.
    pub fn get_stats(&self) -> (U256, U256) {
        (self.total_tips.get(), self.total_tippers.get())
    }

    /// Returns (supporter_threshold, super_supporter_threshold, whale_threshold) in wei.
    pub fn get_thresholds(&self) -> (U256, U256, U256) {
        (
            self.supporter_threshold.get(),
            self.super_supporter_threshold.get(),
            self.whale_threshold.get(),
        )
    }
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

impl TipJar {
    fn tier_from_total(&self, total: U256) -> u8 {
        let whale     = self.whale_threshold.get();
        let super_sup = self.super_supporter_threshold.get();
        let sup       = self.supporter_threshold.get();

        if whale > U256::ZERO && total >= whale {
            3
        } else if super_sup > U256::ZERO && total >= super_sup {
            2
        } else if sup > U256::ZERO && total >= sup {
            1
        } else {
            0
        }
    }

    fn only_owner(&self) -> Result<(), Vec<u8>> {
        if msg::sender() != self.owner.get() {
            return Err(NotOwner {}.abi_encode());
        }
        Ok(())
    }
}
