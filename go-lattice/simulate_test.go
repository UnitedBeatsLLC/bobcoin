package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func setupSimulateLattice(t *testing.T) map[string]string {
	t.Helper()
	lattice = NewLattice(NewDBManager(":memory:"))
	keys := DeriveKeypair("simulate-guardian-test", 0)
	genesis := makeGenesisBlock(keys, 1000)
	signTestBlock(t, genesis, keys["privateKey"])
	if err := lattice.ProcessBlock(genesis, true); err != nil {
		t.Fatalf("genesis process failed: %v", err)
	}
	return keys
}

func postSimulate(t *testing.T, block *Block) (int, map[string]interface{}) {
	t.Helper()
	body, _ := json.Marshal(map[string]interface{}{"block": block})
	req := httptest.NewRequest(http.MethodPost, "/simulate", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	handleSimulate(rec, req)
	var out map[string]interface{}
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	return rec.Code, out
}

func TestSimulateValidSendDoesNotMutate(t *testing.T) {
	keys := setupSimulateLattice(t)
	before := len(lattice.Blocks)

	head := lattice.Chains[keys["publicKey"]][0]
	prev := head.Hash
	send := &Block{
		Type:          "send",
		Account:       keys["publicKey"],
		Previous:      &prev,
		Balance:       990,
		StakedBalance: 0,
		Height:        1,
		Link:          "recipient-account",
		Spora:         validSpora(prev),
		Timestamp:     head.Timestamp + 1000,
	}
	signTestBlock(t, send, keys["privateKey"])

	code, out := postSimulate(t, send)
	if code != http.StatusOK {
		t.Fatalf("expected 200, got %d (%v)", code, out)
	}
	if out["status"] != "VALID" {
		t.Fatalf("expected VALID, got %v", out)
	}
	if cur, ok := out["currentBalance"].(float64); !ok || cur <= 0 {
		t.Fatalf("currentBalance must be a positive number, got %v", out["currentBalance"])
	}
	if len(lattice.Blocks) != before {
		t.Fatalf("simulate mutated lattice: blocks %d -> %d", before, len(lattice.Blocks))
	}
	if len(lattice.Chains[keys["publicKey"]]) != 1 {
		t.Fatalf("simulate appended to chain")
	}
}

func TestSimulateInvalidOverspend(t *testing.T) {
	keys := setupSimulateLattice(t)
	head := lattice.Chains[keys["publicKey"]][0]
	prev := head.Hash
	bad := &Block{
		Type:          "send",
		Account:       keys["publicKey"],
		Previous:      &prev,
		Balance:       9999,
		StakedBalance: 0,
		Height:        1,
		Link:          "recipient-account",
		Spora:         validSpora(prev),
		Timestamp:     head.Timestamp + 1000,
	}
	signTestBlock(t, bad, keys["privateKey"])

	_, out := postSimulate(t, bad)
	if out["status"] != "INVALID" {
		t.Fatalf("expected INVALID for overspend, got %v", out)
	}
	if _, ok := out["error"].(string); !ok {
		t.Fatalf("INVALID must carry error string, got %v", out)
	}
}

func TestSimulateMissingBlock(t *testing.T) {
	setupSimulateLattice(t)
	req := httptest.NewRequest(http.MethodPost, "/simulate", bytes.NewReader([]byte(`{}`)))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	handleSimulate(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for missing block, got %d", rec.Code)
	}
}
