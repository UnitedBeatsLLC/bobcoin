package main

// chain_integrity_test.go — exercises Chain-Integrity & Node-Divergence Detection (IDEAS #12).
// The divergence functions are pure over Checkpoint maps, so we test them directly and drive
// Checkpoint() by setting the lattice digests (the same fields the real chain maintains).

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

// TestChainIntegrity_Checkpoint: Checkpoint() snapshots the lattice digests and block count.
func TestChainIntegrity_Checkpoint(t *testing.T) {
	l := NewLattice(NewDBManager(":memory:"))
	l.mu.Lock()
	l.Blocks["h1"] = &Block{Hash: "h1"}
	l.Blocks["h2"] = &Block{Hash: "h2"}
	l.StateHash = "state-A"
	l.MerkleRoot = "root-A"
	l.mu.Unlock()

	cp := l.Checkpoint()
	if cp.Height != 2 {
		t.Fatalf("checkpoint height should be total blocks=2, got %d", cp.Height)
	}
	if cp.StateHash != "state-A" || cp.MerkleRoot != "root-A" {
		t.Fatalf("checkpoint should carry the digests, got %+v", cp)
	}
	if cp.Timestamp == 0 {
		t.Fatalf("checkpoint should carry a timestamp")
	}
}

// TestChainIntegrity_InSync: nodes sharing the same digest are in sync, no divergence.
func TestChainIntegrity_InSync(t *testing.T) {
	local := Checkpoint{Height: 3, StateHash: "state-A", MerkleRoot: "root-A"}
	peers := map[string]Checkpoint{
		"node-b": {Height: 3, StateHash: "state-A", MerkleRoot: "root-A"},
		"node-c": {Height: 3, StateHash: "state-A", MerkleRoot: "root-A"},
	}

	report := DetectDivergence(local, peers)
	if !report.InSync {
		t.Fatalf("identical digests should be in sync: %+v", report)
	}
	if len(report.Diverged) != 0 {
		t.Fatalf("no node should diverge, got %v", report.Diverged)
	}
	if report.Agreed != report.Total {
		t.Fatalf("all should agree: agreed=%d total=%d", report.Agreed, report.Total)
	}

	ok, _ := VerifyCheckpointAgainstMajority(local, peers)
	if !ok {
		t.Fatalf("light-client verification should pass for a synced chain")
	}
}

// TestChainIntegrity_DivergenceDetected: a node on a different digest is flagged; the majority wins.
func TestChainIntegrity_DivergenceDetected(t *testing.T) {
	local := Checkpoint{Height: 3, StateHash: "state-A", MerkleRoot: "root-A"}
	peers := map[string]Checkpoint{
		"node-b": {Height: 3, StateHash: "state-A", MerkleRoot: "root-A"}, // agrees
		"node-c": {Height: 3, StateHash: "state-C", MerkleRoot: "root-C"}, // diverged fork
	}

	report := DetectDivergence(local, peers)
	if !report.InSync {
		t.Fatalf("local (majority) should be in sync: %+v", report)
	}
	if len(report.Diverged) != 1 || report.Diverged[0] != "node-c" {
		t.Fatalf("node-c should be the only diverged node, got %v", report.Diverged)
	}
	if report.Agreed != 2 { // local + node-b
		t.Fatalf("majority should be 2 nodes (local + node-b), got agreed=%d", report.Agreed)
	}
	if report.Majority.StateHash != "state-A" {
		t.Fatalf("majority should be the agreeing state-A, got %+v", report.Majority)
	}
}

// TestChainIntegrity_LightClientRejectsDivergence: a light client on a forked digest fails the
// majority check (its digest + Merkle root no longer match the network).
func TestChainIntegrity_LightClientRejectsDivergence(t *testing.T) {
	// Light client is on the forked state; the network majority is state-A.
	forked := Checkpoint{Height: 3, StateHash: "state-C", MerkleRoot: "root-C"}
	peers := map[string]Checkpoint{
		"node-a": {Height: 3, StateHash: "state-A", MerkleRoot: "root-A"},
		"node-b": {Height: 3, StateHash: "state-A", MerkleRoot: "root-A"},
	}

	ok, report := VerifyCheckpointAgainstMajority(forked, peers)
	if ok {
		t.Fatalf("a forked light client should NOT verify against the majority: %+v", report)
	}
	if report.InSync {
		t.Fatalf("forked light client should be reported out of sync")
	}
}

// TestChainIntegrity_StatusNamesLiveVsPending: the `/status` surface reports
// the chain-integrity seam additively — the existing digests survive and the
// new integrity copy equals DescribeChainIntegrity (same additive pattern as
// the SP1 status seam). No gossip, wire, or peer behavior is exercised here.
func TestChainIntegrity_StatusNamesLiveVsPending(t *testing.T) {
	rec := httptest.NewRecorder()
	handleStatus(rec, httptest.NewRequest(http.MethodGet, "/status", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 from /status, got %d", rec.Code)
	}
	var body map[string]interface{}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("failed to decode status: %v", err)
	}
	if body["integrity"] != DescribeChainIntegrity() {
		t.Fatalf("status integrity copy must equal DescribeChainIntegrity, got %v vs %q", body["integrity"], DescribeChainIntegrity())
	}
	if body["status"] != "online" {
		t.Fatalf("existing status field must survive the seam, got %v", body)
	}
	if _, ok := body["stateHash"].(string); !ok {
		t.Fatalf("existing stateHash field must survive the seam, got %v", body)
	}
}

// TestChainIntegrity_DescribeStatesLiveVsPending: the status copy names the
// live local comparison track and the pending gossip wiring (same pattern as
// DescribeProvingPath / DescribeSeedingTransports).
func TestChainIntegrity_DescribeStatesLiveVsPending(t *testing.T) {
	desc := DescribeChainIntegrity()
	for _, want := range []string{"local checkpoint", "divergence detection live", "gossip", "pending"} {
		found := false
		for i := 0; i+len(want) <= len(desc); i++ {
			if desc[i:i+len(want)] == want {
				found = true
				break
			}
		}
		if !found {
			t.Fatalf("description must contain %q, got: %q", want, desc)
		}
	}
}

// TestChainIntegrity_StatusReportsCheckpointSnapshot: `/status` carries an
// additive inline checkpoint snapshot built from the same live digests as the
// top-level fields (no gossip exercised here).
func TestChainIntegrity_StatusReportsCheckpointSnapshot(t *testing.T) {
	rec := httptest.NewRecorder()
	handleStatus(rec, httptest.NewRequest(http.MethodGet, "/status", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 from /status, got %d", rec.Code)
	}
	var body map[string]interface{}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("failed to decode status: %v", err)
	}
	cp, ok := body["checkpoint"].(map[string]interface{})
	if !ok {
		t.Fatalf("status must carry an additive checkpoint snapshot, got %v", body)
	}
	if cp["stateHash"] != body["stateHash"] {
		t.Fatalf("checkpoint stateHash must match top-level stateHash, got %v vs %v", cp["stateHash"], body["stateHash"])
	}
	if cp["merkleRoot"] != body["merkleRoot"] {
		t.Fatalf("checkpoint merkleRoot must match top-level merkleRoot, got %v vs %v", cp["merkleRoot"], body["merkleRoot"])
	}
	if _, ok := cp["height"].(float64); !ok {
		t.Fatalf("checkpoint must carry a height, got %v", cp)
	}
	if _, ok := cp["timestamp"].(float64); !ok {
		t.Fatalf("checkpoint must carry a timestamp, got %v", cp)
	}
}

// TestChainIntegrity_StatusReportsSelfCheck: `/status` carries an additive
// single-node self-compare (DetectDivergence with no peers): inSync is true
// and agreed/total are 1 by construction, with a note pointing at POST
// /integrity for the network-majority verdict. No gossip exercised here.
func TestChainIntegrity_StatusReportsSelfCheck(t *testing.T) {
	rec := httptest.NewRecorder()
	handleStatus(rec, httptest.NewRequest(http.MethodGet, "/status", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 from /status, got %d", rec.Code)
	}
	var body map[string]interface{}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("failed to decode status: %v", err)
	}
	check, ok := body["integrityCheck"].(map[string]interface{})
	if !ok {
		t.Fatalf("status must carry an additive integrityCheck self-compare, got %v", body)
	}
	if check["inSync"] != true {
		t.Fatalf("single-node self-compare must be in sync, got %v", check)
	}
	if check["agreed"] != float64(1) || check["total"] != float64(1) {
		t.Fatalf("self-compare agreed/total must be 1 by construction, got %v", check)
	}
	note, ok := check["note"].(string)
	if !ok {
		t.Fatalf("self-compare must carry a note, got %v", check)
	}
	found := false
	for i := 0; i+len("/integrity") <= len(note); i++ {
		if note[i:i+len("/integrity")] == "/integrity" {
			found = true
			break
		}
	}
	if !found {
		t.Fatalf("self-compare note must point at POST /integrity, got: %q", note)
	}
}
