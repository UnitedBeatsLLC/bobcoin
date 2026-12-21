package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// IDEAS #13 slice 2: lock the two-transport framework contract. BT-wire
// stays disabled until the owner approves the anacrolix/torrent dependency
// weight, so these tests pin the kill-switch off plus the registry shape.
// No wire, DHT, or peer behavior is exercised here.
func TestValidSeedingTransportsListsBothTracks(t *testing.T) {
	got := ValidSeedingTransports()
	if len(got) != 2 {
		t.Fatalf("expected 2 known transports, got %d (%v)", len(got), got)
	}
	if got[0] != TransportWebRTCBridge || got[1] != TransportBTWire {
		t.Fatalf("unexpected transport order/kinds: %v", got)
	}
}

func TestIsValidSeedingTransportAcceptsKnownRejectsUnknown(t *testing.T) {
	for _, kind := range []string{TransportWebRTCBridge, TransportBTWire} {
		if !IsValidSeedingTransport(kind) {
			t.Fatalf("expected %q to be valid", kind)
		}
	}
	for _, kind := range []string{"", "webrtc", "bittorrent", "dht", "WEBRTC-BRIDGE"} {
		if IsValidSeedingTransport(kind) {
			t.Fatalf("expected %q to be invalid", kind)
		}
	}
}

func TestBTWireStaysDisabledUntilOwnerApprovesDepWeight(t *testing.T) {
	if IsBTWireEnabled() {
		t.Fatal("BT-wire must stay disabled until the owner approves the dependency weight")
	}
	if BTWireEnabled {
		t.Fatal("BTWireEnabled kill-switch must stay false until the owner approves the dependency weight")
	}
}

func TestDescribeSeedingTransportsStatesLiveVsPending(t *testing.T) {
	desc := DescribeSeedingTransports()
	if !strings.Contains(desc, "WebRTC bridge live") {
		t.Fatalf("description must state the WebRTC bridge is live, got: %q", desc)
	}
	if !strings.Contains(desc, "BT-wire") || !strings.Contains(desc, "pending") {
		t.Fatalf("description must state BT-wire is pending the dependency decision, got: %q", desc)
	}
}

// IDEAS #13 slice 3: pin the Seeder seam. The bridge stub is live, the
// BT-wire stub follows the kill-switch (disabled), and unknown kinds error.
// No wire, DHT, or peer behavior is exercised here.
func TestSelectSeederBridgeIsLive(t *testing.T) {
	s, err := SelectSeeder(TransportWebRTCBridge)
	if err != nil {
		t.Fatalf("expected bridge seeder, got error: %v", err)
	}
	if s.TransportKind() != TransportWebRTCBridge {
		t.Fatalf("unexpected bridge kind: %q", s.TransportKind())
	}
	if !s.Enabled() {
		t.Fatal("bridge seeder must be enabled: it is the live path")
	}
	if !strings.Contains(s.Describe(), "live") {
		t.Fatalf("bridge description must state it is live, got: %q", s.Describe())
	}
}

func TestSelectSeederBTWireStaysDisabled(t *testing.T) {
	s, err := SelectSeeder(TransportBTWire)
	if err != nil {
		t.Fatalf("expected BT-wire stub, got error: %v", err)
	}
	if s.TransportKind() != TransportBTWire {
		t.Fatalf("unexpected BT-wire kind: %q", s.TransportKind())
	}
	if s.Enabled() {
		t.Fatal("BT-wire stub must stay disabled until the owner approves the dependency weight")
	}
	if !strings.Contains(s.Describe(), "pending") {
		t.Fatalf("BT-wire description must state it is pending, got: %q", s.Describe())
	}
}

func TestSelectSeederRejectsUnknownKind(t *testing.T) {
	for _, kind := range []string{"", "webrtc", "bittorrent", "dht", "WEBRTC-BRIDGE"} {
		if s, err := SelectSeeder(kind); err == nil || s != nil {
			t.Fatalf("expected error for unknown kind %q, got seeder %v", kind, s)
		}
	}
}

// IDEAS #13 slice 4: pin the live-path seam. ActiveSeeder serves the WebRTC
// bridge until the owner approves the BT-wire dependency weight. No wire,
// DHT, or peer behavior is exercised here.
func TestActiveSeederIsLiveBridge(t *testing.T) {
	s := ActiveSeeder()
	if s.TransportKind() != TransportWebRTCBridge {
		t.Fatalf("active seeder must serve the live bridge track, got: %q", s.TransportKind())
	}
	if !s.Enabled() {
		t.Fatal("active seeder must be enabled: it is the live path")
	}
}

// IDEAS #13 slice 5: pin the root status seam. writeServiceStatus reports the
// active seeder (still the WebRTC bridge) additively — existing status fields
// are unchanged, and BT-wire stays behind IsBTWireEnabled(). No wire, DHT,
// or peer behavior is exercised here.
func TestRootStatusReportsActiveSeedingTransport(t *testing.T) {
	service := newTestSuperTorrentService(t)
	rec := httptest.NewRecorder()
	service.writeServiceStatus(rec)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected root status success, got %d", rec.Code)
	}
	var body map[string]interface{}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("failed to decode root status response: %v", err)
	}
	if body["status"] != "online" {
		t.Fatalf("expected online root status, got %v", body["status"])
	}
	if body["seedingTransport"] != TransportWebRTCBridge {
		t.Fatalf("root status must report the live bridge transport, got %v", body["seedingTransport"])
	}
	desc, _ := body["seeding"].(string)
	if !strings.Contains(desc, "WebRTC bridge live") || !strings.Contains(desc, "pending") {
		t.Fatalf("root status seeding copy must state live-vs-pending, got: %q", desc)
	}
}
