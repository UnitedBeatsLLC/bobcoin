package main

import "fmt"

// sp1mode.go — SP1 proving-path status seam (steady-state slice, no behavior
// change).
//
// The production mint path still accepts simulated browser proofs audited by
// the AI Oracle (see handleSubmitProof): a real sp1-sdk prover producing
// `proofBytesB64` submissions is pending the Windows `cargo-prove` toolchain
// work that lives in WSL2/Docker today (see TODO.md v8.117.0 session notes).
// This file only names the two tracks so the dashboard status surface can
// report honestly which path is live — it performs no proving, dials no
// daemon, and introduces no new dependency.

const (
	// ProvingPathSimulated is the live path: simulated browser proofs
	// audited by the AI Oracle fallback.
	ProvingPathSimulated = "simulated"
	// ProvingPathRealSP1 is reserved for a real sp1-sdk prover producing
	// `proofBytesB64` submissions. Not served yet.
	ProvingPathRealSP1 = "real-sp1"
)

// CurrentProvingPath names the proving path serving submissions today.
func CurrentProvingPath() string {
	return ProvingPathSimulated
}

// IsRealSP1Proving reports whether the real sp1-sdk prover track may run.
// No caller may bypass this predicate once the implementation lands; it
// stays false until the toolchain work is done.
func IsRealSP1Proving() bool {
	return false
}

// DescribeProvingPath returns the owner-readable status copy used by the
// `/sp1/status` surface. Today simulated proofs are live and real SP1
// proving is pending the toolchain decision, so callers must not present
// real proving as available.
func DescribeProvingPath() string {
	return "Proving: simulated browser proofs audited by the AI Oracle live; real sp1-sdk prover pending toolchain work."
}

// Prover is the seam a real sp1-sdk prover will plug into (steady-state
// slice 2). The simulated browser-proof path audited by the AI Oracle (see
// handleSubmitProof / verifyProofWithMetrics) stays the live path; this
// interface only names the two tracks so a future slice can land the real
// prover behind IsRealSP1Proving() without touching call sites again.
// main.go already sources the live path and the submit guard from
// ActiveProver(), so resting behavior is unchanged and no new dependency
// or toolchain is introduced.
type Prover interface {
	// ProvingPath names the track this prover serves.
	ProvingPath() string
	// Enabled reports whether this prover may run today.
	Enabled() bool
	// Describe returns owner-readable status copy for this track.
	Describe() string
}

// simulatedProver serves the live simulated-proof track.
type simulatedProver struct{}

// ProvingPath names the live simulated track.
func (simulatedProver) ProvingPath() string { return ProvingPathSimulated }

// Enabled always reports true: simulated proofs are the live path.
func (simulatedProver) Enabled() bool { return true }

// Describe states simulated proofs are live under AI Oracle audit.
func (simulatedProver) Describe() string {
	return "Simulated browser proofs audited by the AI Oracle live."
}

// realSP1Prover reserves the future real sp1-sdk track. It carries no
// proving code — it only pins the kill-switch contract: disabled until the
// Windows cargo-prove/Docker toolchain work lands.
type realSP1Prover struct{}

// ProvingPath names the reserved real-SP1 track.
func (realSP1Prover) ProvingPath() string { return ProvingPathRealSP1 }

// Enabled follows the predicate, so it stays false until the toolchain
// work lands and a later slice implements the real prover.
func (realSP1Prover) Enabled() bool { return IsRealSP1Proving() }

// Describe states real proving is pending the toolchain decision.
func (realSP1Prover) Describe() string {
	return "Real sp1-sdk prover pending toolchain work."
}

// SelectProver returns the prover for a known proving path. Unknown paths
// are an error. The real-SP1 stub is returned disabled — callers must check
// Enabled (equivalently IsRealSP1Proving) before proving through it.
func SelectProver(path string) (Prover, error) {
	switch path {
	case ProvingPathSimulated:
		return simulatedProver{}, nil
	case ProvingPathRealSP1:
		return realSP1Prover{}, nil
	default:
		return nil, fmt.Errorf("unknown proving path: %q", path)
	}
}

// ActiveProver returns the prover serving the live path today: simulated
// proofs under AI Oracle audit. The submit-proof guard, the /sp1/status
// path, and the mint-receipt copy all source the live path from this single
// seam — the real-SP1 branch behind IsRealSP1Proving() lands only after the
// owner approves the toolchain investment. Resting behavior is unchanged.
func ActiveProver() Prover {
	return simulatedProver{}
}
