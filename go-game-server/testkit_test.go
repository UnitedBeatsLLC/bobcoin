package main

import (
	"strings"
	"testing"
)

// IDEAS #14 slice 1: lock the hermetic-pattern seam contract. Endpoint
// mocks, the serialized WebSocket writer, and lifecycle shutdown are the
// live in-service pieces; the shared testkit package + race-detector CI job
// stay future slices. No mocking, dialing, or goroutine behavior is
// exercised here.
func TestDescribeHermeticPatternStatesLiveVsPending(t *testing.T) {
	pieces := HermeticPieces()
	if len(pieces) != 3 {
		t.Fatalf("expected 3 hermetic pieces, got %d (%v)", len(pieces), pieces)
	}
	if pieces[0] != HermeticPieceEndpointMocks || pieces[1] != HermeticPieceSerializedWS || pieces[2] != HermeticPieceLifecycle {
		t.Fatalf("unexpected hermetic piece order/kinds: %v", pieces)
	}
	desc := DescribeHermeticPattern()
	for _, want := range []string{"httptest endpoint mocks", "serialized WebSocket writer", "lifecycle shutdown", "live"} {
		if !strings.Contains(desc, want) {
			t.Fatalf("description must state the live piece %q, got: %q", want, desc)
		}
	}
	if !strings.Contains(desc, "shared testkit package") || !strings.Contains(desc, "pending") {
		t.Fatalf("description must state the shared package is pending, got: %q", desc)
	}
}
