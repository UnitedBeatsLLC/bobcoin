package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// Proving-path status seam: simulated proofs are the live path and the real
// sp1-sdk prover stays pending the toolchain work. No proving, dialing, or
// daemon behavior is exercised here.
func TestCurrentProvingPathIsSimulated(t *testing.T) {
	if got := CurrentProvingPath(); got != ProvingPathSimulated {
		t.Fatalf("live proving path must be simulated, got: %q", got)
	}
	if IsRealSP1Proving() {
		t.Fatal("real SP1 proving must stay disabled until the toolchain work lands")
	}
}

func TestDescribeProvingPathStatesLiveVsPending(t *testing.T) {
	desc := DescribeProvingPath()
	if !strings.Contains(desc, "simulated") || !strings.Contains(desc, "live") {
		t.Fatalf("description must state simulated proofs are live, got: %q", desc)
	}
	if !strings.Contains(desc, "real sp1-sdk prover") || !strings.Contains(desc, "pending") {
		t.Fatalf("description must state real proving is pending, got: %q", desc)
	}
}

// The Prover seam names the live path without changing it: simulated is
// enabled, real-SP1 follows the kill-switch (still false), unknown paths
// are an error, and the active prover is the live simulated track. Nothing
// proves, dials, or mints here.
func TestSelectProverLiveVsPending(t *testing.T) {
	sim, err := SelectProver(ProvingPathSimulated)
	if err != nil {
		t.Fatalf("SelectProver(simulated) must succeed, got: %v", err)
	}
	if sim.ProvingPath() != ProvingPathSimulated || !sim.Enabled() {
		t.Fatalf("simulated prover must be the enabled live path, got: %q enabled=%v", sim.ProvingPath(), sim.Enabled())
	}
	real, err := SelectProver(ProvingPathRealSP1)
	if err != nil {
		t.Fatalf("SelectProver(real-sp1) must return the reserved stub, got: %v", err)
	}
	if real.ProvingPath() != ProvingPathRealSP1 || real.Enabled() {
		t.Fatalf("real-SP1 prover must stay disabled until the toolchain lands, got: %q enabled=%v", real.ProvingPath(), real.Enabled())
	}
	if _, err := SelectProver("groth16"); err == nil {
		t.Fatal("SelectProver must reject unknown proving paths")
	}
}

func TestActiveProverIsSimulated(t *testing.T) {
	active := ActiveProver()
	if active.ProvingPath() != ProvingPathSimulated || !active.Enabled() {
		t.Fatalf("active prover must be the live simulated track, got: %q enabled=%v", active.ProvingPath(), active.Enabled())
	}
	if ActiveProver().ProvingPath() != CurrentProvingPath() {
		t.Fatalf("active prover must agree with CurrentProvingPath, got: %q vs %q", ActiveProver().ProvingPath(), CurrentProvingPath())
	}
}

// The `/sp1/status` surface reports the proving-path seam additively — the
// existing daemon/sidecar reachability fields are unchanged.
func TestSP1StatusReportsProvingPath(t *testing.T) {
	service := newTestService(t)
	rec := httptest.NewRecorder()
	service.handleSP1Status(rec, httptest.NewRequest(http.MethodGet, "/sp1/status", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 from /sp1/status, got %d", rec.Code)
	}
	var body map[string]interface{}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("failed to decode sp1 status: %v", err)
	}
	if body["provingPath"] != ProvingPathSimulated {
		t.Fatalf("sp1 status must report the live simulated path, got %v", body["provingPath"])
	}
	desc, _ := body["proving"].(string)
	if !strings.Contains(desc, "live") || !strings.Contains(desc, "pending") {
		t.Fatalf("sp1 status proving copy must state live-vs-pending, got: %q", desc)
	}
	if _, ok := body["verifierDaemon"].(bool); !ok {
		t.Fatalf("existing verifierDaemon field must survive the seam, got %v", body)
	}
	if _, ok := body["proverSidecar"].(bool); !ok {
		t.Fatalf("existing proverSidecar field must survive the seam, got %v", body)
	}
}

// The submit-proof call site is guarded by the single ActiveProver seam
// (still simulated under AI Oracle audit). The guard is a no-op today
// because the active prover is always enabled; the reserved real-SP1 track
// stays disabled behind IsRealSP1Proving(). No proving or dialing here.
func TestActiveProverGuardsSubmitProof(t *testing.T) {
	if !ActiveProver().Enabled() {
		t.Fatal("submit-proof guard must pass on the live simulated path")
	}
	real, err := SelectProver(ProvingPathRealSP1)
	if err != nil {
		t.Fatalf("SelectProver(real-sp1) must return the reserved stub, got: %v", err)
	}
	if real.Enabled() {
		t.Fatal("real-SP1 prover must stay disabled so the guard would reject it until the toolchain lands")
	}
}

// The `/sp1/status` surface sources its path from the single ActiveProver
// seam (still simulated under AI Oracle audit) while the proving copy keeps
// the live-vs-pending wording (same pattern as supertorrent slice 5). No
// proving or dialing here.
func TestSP1StatusAgreesWithActiveProver(t *testing.T) {
	active := ActiveProver()
	service := newTestService(t)
	rec := httptest.NewRecorder()
	service.handleSP1Status(rec, httptest.NewRequest(http.MethodGet, "/sp1/status", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 from /sp1/status, got %d", rec.Code)
	}
	var body map[string]interface{}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("failed to decode sp1 status: %v", err)
	}
	if body["provingPath"] != active.ProvingPath() {
		t.Fatalf("sp1 status provingPath must equal ActiveProver, got %v vs %q", body["provingPath"], active.ProvingPath())
	}
	if body["proving"] != DescribeProvingPath() {
		t.Fatalf("sp1 status proving copy must keep the live-vs-pending wording, got %v vs %q", body["proving"], DescribeProvingPath())
	}
}

// The mint receipt names the live proving path from the single ActiveProver
// seam (still simulated under AI Oracle audit). The payload below passes the
// simulated audit — no replayLog, human-scale score, no granular breakdown —
// and address "unknown" skips the lattice send, so the receipt is fully
// hermetic. No proving or dialing here.
func TestSubmitProofReceiptNamesActiveProver(t *testing.T) {
	active := ActiveProver()
	service := newTestService(t)
	req := httptest.NewRequest(http.MethodPost, "/submit-proof", strings.NewReader(`{"proof":{"publicValues":{"address":"unknown","score":1500}}}`))
	rec := httptest.NewRecorder()
	service.handleSubmitProof(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 from hermetic simulated submit-proof, got %d with %s", rec.Code, rec.Body.String())
	}
	var body map[string]interface{}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("failed to decode submit-proof receipt: %v", err)
	}
	if body["provingPath"] != active.ProvingPath() {
		t.Fatalf("submit-proof receipt provingPath must equal ActiveProver, got %v vs %q", body["provingPath"], active.ProvingPath())
	}
	if body["success"] != true || body["zkVerified"] != true {
		t.Fatalf("existing receipt fields must survive the seam, got %v", body)
	}
}
