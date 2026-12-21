package main

// chain_integrity.go — Chain-Integrity & Node-Divergence Detection (IDEAS #12).
//
// The cumulative StateHash (see lattice.go) is a passive digest of every block ever applied. This
// file turns it into an ACTIVE safety mechanism:
//
//  1. Checkpoint      — a Merkle-anchored snapshot (block count + state hash + state root) that a
//                       node can gossip periodically.
//  2. DetectDivergence — compare the local checkpoint against peers', find the network MAJORITY
//                       state, and alarm on any node whose digest has drifted (partition / rollback).
//  3. VerifyCheckpointAgainstMajority — let a LIGHT CLIENT confirm it matches the network majority
//                       WITHOUT replaying the whole chain (a single digest + root comparison).
//
// Why this matters: in a block lattice with no single canonical chain, two nodes can silently
// diverge (a network partition, a rolled-back node, a malicious fork). The cumulative state hash is
// deterministic given the same ordered blocks, so an honest node at the same block count MUST match
// any other honest node. A mismatch is a divergence alarm. Building this on the existing digests is
// cheap — no new consensus state, just gossip + comparison.

import (
	"sort"
	"time"
)

// Checkpoint is a Merkle-anchored snapshot of the node's chain state. Gossiping these lets peers
// detect divergence the moment their cumulative digests stop agreeing.
type Checkpoint struct {
	Height     int    `json:"height"`     // total blocks applied (the lattice's depth proxy)
	StateHash  string `json:"stateHash"`  // cumulative hash-chain digest over all blocks
	MerkleRoot string `json:"merkleRoot"` // state Merkle root ("God-Hash" of account states)
	Timestamp  int64  `json:"timestamp"`  // when the checkpoint was taken
}

// Checkpoint anchors the current chain state. It snapshots the SAME digests the node already
// maintains (StateHash + MerkleRoot), so it is O(1) and adds no consensus state.
func (l *Lattice) Checkpoint() Checkpoint {
	l.mu.RLock()
	defer l.mu.RUnlock()
	return Checkpoint{
		Height:     len(l.Blocks),
		StateHash:  l.StateHash,
		MerkleRoot: l.MerkleRoot,
		Timestamp:  time.Now().Unix(),
	}
}

// DivergenceReport summarizes a comparison of the local checkpoint against peer checkpoints.
type DivergenceReport struct {
	Local       Checkpoint            `json:"local"`
	Majority    Checkpoint            `json:"majority"`     // the state the most peers agree on
	Agreed      int                   `json:"agreed"`       // peers (incl. local) that share the majority state
	Total       int                   `json:"total"`        // total nodes compared (peers + local)
	InSync      bool                  `json:"inSync"`       // local agrees with the majority
	Diverged    []string              `json:"diverged"`     // peer IDs whose digest drifted from the majority
	Checkpoints map[string]Checkpoint `json:"peerCheckpoints"`
}

// DetectDivergence compares the local checkpoint against peer-reported checkpoints, finds the
// network MAJORITY state (the digest the most nodes agree on), and flags any node whose cumulative
// digest has drifted — the active partition/rollback alarm. Ties break deterministically (lower
// hash wins) so every node reaches the SAME verdict from the same peer set.
//
// A node is "diverged" when its state hash differs from the majority's. Because the state hash is a
// hash-chain over every applied block, two honest nodes at the same block count cannot legitimately
// differ — a mismatch means one of them applied a different block sequence (fork, rollback, or
// tampering). Height is reported alongside so callers can tell "behind and syncing" from "diverged".
func DetectDivergence(local Checkpoint, peers map[string]Checkpoint) DivergenceReport {
	// Tally identical state hashes; the local node votes for its own state.
	counts := map[string]int{local.StateHash: 1}
	for _, cp := range peers {
		counts[cp.StateHash]++
	}

	// Majority = highest agreement count; tie-break by lexicographically lower hash (deterministic).
	majorityHash := local.StateHash
	maxCount := 0
	for h, c := range counts {
		if c > maxCount || (c == maxCount && h < majorityHash) {
			maxCount = c
			majorityHash = h
		}
	}

	// Representative majority checkpoint (local if it is the majority, else the first peer that is).
	majority := local
	if local.StateHash != majorityHash {
		for _, cp := range peers {
			if cp.StateHash == majorityHash {
				majority = cp
				break
			}
		}
	}

	// Any peer NOT on the majority digest has diverged.
	var diverged []string
	for id, cp := range peers {
		if cp.StateHash != majorityHash {
			diverged = append(diverged, id)
		}
	}
	sort.Strings(diverged) // deterministic report ordering

	return DivergenceReport{
		Local:       local,
		Majority:    majority,
		Agreed:      maxCount,
		Total:       len(peers) + 1,
		InSync:      local.StateHash == majorityHash,
		Diverged:    diverged,
		Checkpoints: peers,
	}
}

// VerifyCheckpointAgainstMajority is the LIGHT-CLIENT trust check: it confirms the local chain
// matches the network majority WITHOUT full replay — just one digest + root comparison against the
// majority checkpoint. Returns whether the local chain is consistent with the network, plus the full
// divergence report for diagnostics. A light client that also wants depth assurance compares
// Height against the majority's.
func VerifyCheckpointAgainstMajority(local Checkpoint, peers map[string]Checkpoint) (bool, DivergenceReport) {
	report := DetectDivergence(local, peers)
	// In agreement with the majority AND the state root matches (the Merkle anchor is intact).
	ok := report.InSync && local.MerkleRoot == report.Majority.MerkleRoot
	return ok, report
}

// DescribeChainIntegrity returns owner-readable status copy for the
// chain-integrity track. Checkpoint / DetectDivergence /
// VerifyCheckpointAgainstMajority are live as pure local comparisons over
// already-maintained digests (no new consensus state); periodic
// state-hash gossip wiring stays a future slice, so callers must not
// present divergence alarms as network-wide yet.
func DescribeChainIntegrity() string {
	return "Chain integrity: local checkpoint + divergence detection live; periodic state-hash gossip wiring pending."
}
