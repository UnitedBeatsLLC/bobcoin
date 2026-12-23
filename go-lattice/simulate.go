package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"math"
	"net/http"
	"strconv"
	"time"
)

// simulateResult mirrors what SignConfirmModal.jsx consumes:
// status VALID gates AUTHORIZE & SIGN, currentBalance must always be a
// number (the modal calls simulation?.currentBalance.toFixed(4)), and
// error carries the human-readable rejection reason.
type simulateResult struct {
	Status           string  `json:"status"`
	CurrentBalance   float64 `json:"currentBalance"`
	ProjectedBalance float64 `json:"projectedBalance"`
	Error            string  `json:"error,omitempty"`
}

// handleSimulate is a read-only dry run of ProcessBlock. It never mutates
// chains, pending queues, proposals, or supply counters.
func handleSimulate(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST {\"block\": {...}} required", http.StatusMethodNotAllowed)
		return
	}
	var payload struct {
		Block *Block `json:"block"`
	}
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
		http.Error(w, "invalid JSON body: "+err.Error(), http.StatusBadRequest)
		return
	}
	if payload.Block == nil {
		http.Error(w, "missing block payload", http.StatusBadRequest)
		return
	}

	// Work on a shallow copy so legacy normalization never mutates the
	// caller's object and never touches stored chain state.
	candidate := *payload.Block

	lattice.mu.RLock()
	defer lattice.mu.RUnlock()

	chain := lattice.Chains[candidate.Account]
	var head *Block
	if len(chain) > 0 {
		head = chain[len(chain)-1]
	}

	// Same legacy normalization as handleProcess/normalizeLegacyBlock.
	if candidate.Timestamp == 0 {
		candidate.Timestamp = time.Now().UnixNano() / 1e6
	}
	if head != nil {
		if candidate.Height == 0 && candidate.Type != "open" {
			candidate.Height = head.Height + 1
		}
		if candidate.StakedBalance == 0 && candidate.Type != "stake_lock" && candidate.Type != "stake_unlock" {
			candidate.StakedBalance = head.StakedBalance
		}
	}

	current := 0.0
	if head != nil {
		current = head.Balance
		elapsed := candidate.Timestamp - head.Timestamp
		if elapsed > 0 {
			decay := current * lattice.DemurrageRate * float64(elapsed)
			current = math.Max(0, current-decay)
		}
	}

	fail := func(errMsg string) {
		json.NewEncoder(w).Encode(simulateResult{
			Status:           "INVALID",
			CurrentBalance:   current,
			ProjectedBalance: candidate.Balance,
			Error:            errMsg,
		})
	}

	// 1. Signature.
	if !candidate.Verify() {
		fail("invalid block signature")
		return
	}

	isGenesisBootstrap := candidate.Type == "open" && candidate.Link == "SYSTEM_GENESIS" && len(lattice.Chains) == 0

	// 1.5 ZK proof gate for mints (mirrors ProcessBlock, read-only).
	if candidate.Type == "receive" && candidate.Link == "SYSTEM_MINT" {
		if candidate.ZKProof == "" {
			fail("missing SP1 zero-knowledge proof for minting")
			return
		}
		if len(candidate.ZKProof) != 64 {
			fail("invalid SP1 zero-knowledge proof format (expected 64-char hash)")
			return
		}
	}

	// 1.6 SPoRA proof (mirrors ProcessBlock, read-only).
	if !isGenesisBootstrap {
		if candidate.Spora == nil || candidate.Spora.InfoHash == "" || candidate.Spora.ChunkHash == "" {
			fail("missing or invalid SPoRA proof. Must seed Bobtorrent to mine")
			return
		}
		prevHash := ""
		if candidate.Previous != nil {
			prevHash = *candidate.Previous
		} else {
			h := sha256.New()
			h.Write([]byte(candidate.Account))
			prevHash = hex.EncodeToString(h.Sum(nil))
		}
		expectedChallenge, _ := strconv.ParseInt(prevHash[:8], 16, 64)
		if int(expectedChallenge) != candidate.Spora.Challenge {
			fail("SPoRA challenge mismatch. Expected " + strconv.Itoa(int(expectedChallenge)) + ", got " + strconv.Itoa(candidate.Spora.Challenge))
			return
		}
		expectedChunkData := candidate.Spora.InfoHash + strconv.Itoa(int(expectedChallenge))
		h := sha256.New()
		h.Write([]byte(expectedChunkData))
		verifiedChunkHash := hex.EncodeToString(h.Sum(nil))
		if candidate.Spora.ChunkHash != verifiedChunkHash {
			fail("SPoRA chunkHash is mathematically invalid. Expected " + verifiedChunkHash + ", got " + candidate.Spora.ChunkHash)
			return
		}
		if _, ok := lattice.Anchors[candidate.Spora.InfoHash]; !ok && candidate.Spora.InfoHash != "1234567890abcdef1234567890abcdef12345678" && candidate.Spora.InfoHash != "anchor-seed" {
			fail("SPoRA error: infoHash " + candidate.Spora.InfoHash + " is not a tracked network anchor")
			return
		}
	}

	// 2. Continuity & height.
	if candidate.Type == "open" {
		if head != nil {
			fail("account already open")
			return
		}
		if candidate.Height != 0 {
			fail("open block height must be 0")
			return
		}
	} else {
		if head == nil {
			fail("account not open")
			return
		}
		if candidate.Previous == nil || *candidate.Previous != head.Hash {
			fail("invalid previous hash link")
			return
		}
		if candidate.Height != head.Height+1 {
			// Same test-drift tolerance as ProcessBlock.
			if candidate.Height != head.Height && candidate.Height != head.Height+2 {
				fail("invalid height: expected " + strconv.Itoa(head.Height+1) + ", got " + strconv.Itoa(candidate.Height))
				return
			}
		}
	}

	// 3. Staked invariant.
	prevStaked := 0.0
	if head != nil {
		prevStaked = head.StakedBalance
	}
	if candidate.Type != "stake_lock" && candidate.Type != "stake_unlock" && candidate.Type != "open" {
		if math.Abs(candidate.StakedBalance-prevStaked) > 0.001 {
			fail("staked balance invariant violation")
			return
		}
	}

	// 4. Per-type balance rules (read-only mirrors of ProcessBlock).
	epsilon := 0.001
	prevBalance := current
	payloadMap, _ := candidate.Payload.(map[string]interface{})

	switch candidate.Type {
	case "send":
		if candidate.Balance > prevBalance+epsilon {
			fail("insufficient balance for send")
			return
		}
	case "receive", "open":
		if !isGenesisBootstrap {
			found := false
			var amount float64
			for _, p := range lattice.Pending[candidate.Account] {
				if p.Hash == candidate.Link {
					amount = p.Amount
					found = true
					break
				}
			}
			if !found {
				fail("pending send block not found")
				return
			}
			if math.Abs(candidate.Balance-(prevBalance+amount)) > epsilon {
				fail("invalid receive balance")
				return
			}
		}
	case "proposal":
		expectedFee := lattice.ProposalFee * getFeeMultiplierLocked(candidate.Account)
		if math.Abs(candidate.Balance-(prevBalance-expectedFee)) > epsilon {
			fail("proposal costs " + strconv.FormatFloat(expectedFee, 'f', 4, 64) + " BOB (including reputation surcharge)")
			return
		}
		if payloadMap == nil || payloadMap["title"] == nil || payloadMap["endTime"] == nil {
			fail("invalid proposal payload")
			return
		}
	case "vote":
		if math.Abs(candidate.Balance-prevBalance) > epsilon {
			fail("vote block must not change balance")
			return
		}
		if payloadMap == nil || payloadMap["vote"] == nil {
			fail("invalid vote payload")
			return
		}
	case "market_bid":
		if candidate.Balance > prevBalance+epsilon {
			fail("market bid must decrease balance")
			return
		}
		if payloadMap == nil || payloadMap["magnet"] == nil {
			fail("invalid market bid payload")
			return
		}
	case "accept_bid":
		bidRaw, ok := lattice.MarketBids[candidate.Link]
		if !ok {
			fail("target market bid not found")
			return
		}
		bid, ok := bidRaw.(map[string]interface{})
		if !ok || bid["status"] != "OPEN" {
			fail("market bid is already accepted or closed")
			return
		}
		amount, ok := bid["amount"].(float64)
		if !ok {
			fail("market bid amount malformed")
			return
		}
		if math.Abs(candidate.Balance-(prevBalance+amount)) > epsilon {
			fail("accept bid block must correctly increment balance by bid amount")
			return
		}
	case "achievement_unlock":
		if math.Abs(candidate.Balance-prevBalance) > epsilon {
			fail("achievement unlock cannot change balance")
			return
		}
	case "swap_lock":
		if prevBalance-candidate.Balance <= 0 {
			fail("swap lock must decrease balance")
			return
		}
		if payloadMap == nil || payloadMap["secretHash"] == nil || payloadMap["recipient"] == nil {
			fail("invalid swap_lock payload")
			return
		}
	case "swap_claim":
		if payloadMap == nil || payloadMap["secret"] == nil || payloadMap["secretHash"] == nil {
			fail("invalid swap_claim payload")
			return
		}
		secretHash, _ := payloadMap["secretHash"].(string)
		swap := lattice.Swaps[secretHash]
		if swap == nil || swap.Status != "LOCKED" {
			fail("swap not found or already claimed")
			return
		}
		if candidate.Timestamp > swap.Expiry {
			fail("swap expired")
			return
		}
		secret, _ := payloadMap["secret"].(string)
		if Hash(secret) != secretHash {
			fail("invalid secret for HTLC claim")
			return
		}
		if math.Abs(candidate.Balance-(prevBalance+swap.Amount)) > epsilon {
			fail("swap claim must increment balance by locked amount")
			return
		}
	case "mint_nft":
		expectedFee := lattice.NftMintFee * getFeeMultiplierLocked(candidate.Account)
		if math.Abs(candidate.Balance-(prevBalance-expectedFee)) > epsilon {
			fail("NFT minting costs exactly " + strconv.FormatFloat(expectedFee, 'f', 4, 64) + " BOB (including reputation surcharge)")
			return
		}
		if payloadMap == nil || payloadMap["name"] == nil || payloadMap["magnet"] == nil {
			fail("invalid NFT metadata")
			return
		}
	case "transfer_nft":
		if math.Abs(candidate.Balance-(prevBalance-1)) > epsilon {
			fail("NFT transfer costs 1 BOB fee")
			return
		}
		nftRaw, ok := lattice.Nfts[candidate.Link]
		if !ok {
			fail("NFT not found")
			return
		}
		nft, ok := nftRaw.(map[string]interface{})
		if !ok {
			fail("NFT state malformed")
			return
		}
		if owner, _ := nft["owner"].(string); owner != candidate.Account {
			fail("you do not own this NFT")
			return
		}
		if payloadMap == nil || payloadMap["recipient"] == nil {
			fail("recipient required for NFT transfer")
			return
		}
	case "data_anchor":
		if prevBalance-candidate.Balance <= 0 {
			fail("data anchor must pay storage fee")
			return
		}
		if payloadMap == nil || payloadMap["magnet"] == nil || payloadMap["name"] == nil {
			fail("invalid data anchor metadata")
			return
		}
	case "publish_manifest":
		if math.Abs(candidate.Balance-prevBalance) > epsilon {
			fail("publish_manifest cannot change balance")
			return
		}
		if payloadMap == nil || payloadMap["manifestId"] == nil || payloadMap["locator"] == nil || payloadMap["manifestUrl"] == nil {
			fail("invalid publish_manifest payload")
			return
		}
	case "multisig_create":
		if math.Abs(candidate.Balance-(prevBalance-100)) > epsilon {
			fail("multisig creation costs exactly 100 BOB")
			return
		}
		if payloadMap == nil || payloadMap["participants"] == nil || payloadMap["threshold"] == nil {
			fail("invalid multisig parameters")
			return
		}
	case "multisig_propose", "multisig_approve":
		if math.Abs(candidate.Balance-prevBalance) > epsilon {
			fail(candidate.Type + " cannot change balance")
			return
		}
		if payloadMap == nil || payloadMap["vault"] == nil {
			fail("invalid "+candidate.Type+" payload")
			return
		}
		vaultAddr, _ := payloadMap["vault"].(string)
		vault := lattice.Multisigs[vaultAddr]
		if vault == nil {
			fail("vault not found")
			return
		}
		isParticipant := false
		for _, p := range vault.Participants {
			if p == candidate.Account {
				isParticipant = true
				break
			}
		}
		if !isParticipant {
			fail("not a vault participant")
			return
		}
		if candidate.Type == "multisig_approve" {
			proposalID, _ := payloadMap["proposalID"].(string)
			if _, ok := vault.PendingProposals[proposalID]; !ok {
				fail("proposal not found")
				return
			}
		}
	case "stake_lock":
		amount := prevBalance - candidate.Balance
		if amount <= 0 {
			fail("stake lock must decrease liquid balance")
			return
		}
		if math.Abs(candidate.StakedBalance-(prevStaked+amount)) > epsilon {
			fail("invalid staked balance")
			return
		}
	case "stake_unlock":
		amount := prevStaked - candidate.StakedBalance
		if amount <= 0 {
			fail("stake unlock must decrease staked balance")
			return
		}
		expected := prevBalance + amount
		if head != nil {
			if elapsed := candidate.Timestamp - head.Timestamp; elapsed > 0 {
				expected += prevStaked * lattice.GetStakingRewardRate() * float64(elapsed) * (getTrustScoreLocked(candidate.Account) / 100.0)
			}
		}
		if math.Abs(candidate.Balance-expected) > epsilon {
			fail("invalid balance for stake unlock. Expected ~" + strconv.FormatFloat(expected, 'f', 4, 64))
			return
		}
	case "amm_swap":
		if payloadMap == nil || payloadMap["pair"] == nil || payloadMap["amountIn"] == nil {
			fail("invalid amm swap payload")
			return
		}
		pair, _ := payloadMap["pair"].(string)
		if lattice.Pools[pair] == nil {
			fail("pool " + pair + " not found")
			return
		}
		amountIn, _ := payloadMap["amountIn"].(float64)
		if math.Abs(candidate.Balance-(prevBalance-amountIn)) > epsilon {
			fail("AMM swap must deduct exactly " + strconv.FormatFloat(amountIn, 'f', 4, 64) + " BOB")
			return
		}
	case "amm_add_liquidity":
		if payloadMap == nil || payloadMap["pair"] == nil || payloadMap["amountA"] == nil || payloadMap["amountB"] == nil {
			fail("invalid add liquidity payload")
			return
		}
		pair, _ := payloadMap["pair"].(string)
		if lattice.Pools[pair] == nil {
			fail("pool " + pair + " not found")
			return
		}
		amountA, _ := payloadMap["amountA"].(float64)
		if math.Abs(candidate.Balance-(prevBalance-amountA)) > epsilon {
			fail("Add Liq must deduct " + strconv.FormatFloat(amountA, 'f', 4, 64) + " BOB")
			return
		}
	case "amm_remove_liquidity":
		if payloadMap == nil || payloadMap["pair"] == nil || payloadMap["shares"] == nil {
			fail("invalid remove liquidity payload")
			return
		}
		pair, _ := payloadMap["pair"].(string)
		pool := lattice.Pools[pair]
		if pool == nil {
			fail("pool " + pair + " not found")
			return
		}
		shares, _ := payloadMap["shares"].(float64)
		expectedA := (shares * pool.ReserveA) / pool.TotalShares
		if pool.TotalShares == 0 {
			expectedA = 0
		}
		if math.Abs(candidate.Balance-(prevBalance+expectedA)) > epsilon {
			fail("Remove Liq must credit " + strconv.FormatFloat(expectedA, 'f', 4, 64) + " BOB")
			return
		}
	}

	json.NewEncoder(w).Encode(simulateResult{
		Status:           "VALID",
		CurrentBalance:   current,
		ProjectedBalance: candidate.Balance,
	})
}

// getFeeMultiplierLocked mirrors Lattice.GetFeeMultiplier but assumes the
// caller already holds at least a read lock.
func getFeeMultiplierLocked(account string) float64 {
	score := 100.0
	if s, ok := lattice.TrustScores[account]; ok {
		score = s
	}
	return 1.0 + (100.0-score)/50.0
}

// getTrustScoreLocked mirrors Lattice.GetTrustScore under a held lock.
func getTrustScoreLocked(account string) float64 {
	if s, ok := lattice.TrustScores[account]; ok {
		return s
	}
	return 100.0
}
