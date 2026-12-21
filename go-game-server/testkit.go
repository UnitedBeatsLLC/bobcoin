package main

// testkit.go — Hermetic test-harness seam (IDEAS #14, slice 1: framework-only,
// no behavior change).
//
// The pattern that fixed the flaky suites has three live pieces, all already
// in this service:
//
//  1. httptest endpoint mocks — newTestService (see main_test.go) spins up an
//     httptest lattice mock for every endpoint the service dials, so no test
//     ever touches a live lattice.
//  2. Serialized WebSocket writer — wsWriteMu (see main.go) serializes ALL
//     WebSocket writes; gorilla/websocket forbids concurrent writes to one
//     Conn, so a broadcast racing a signaling write panics without it.
//  3. Test lifecycle shutdown — the t.Cleanup Shutdown stops the background
//     bootstrap goroutine so the test binary exits promptly instead of
//     hanging on the retry loop.
//
// This file only names the pieces so a future slice can package them as a
// shared Go test harness (`testkit` with one-call fixtures) plus a
// race-detector CI job. It performs no mocking, dials nothing, and
// introduces no new dependency; nothing in main.go calls it yet.

const (
	// HermeticPieceEndpointMocks is the live httptest-mock track: every
	// dialed endpoint gets an httptest mock in tests.
	HermeticPieceEndpointMocks = "httptest-endpoint-mocks"
	// HermeticPieceSerializedWS is the live serialized-writer track:
	// wsWriteMu guards every WebSocket write.
	HermeticPieceSerializedWS = "serialized-websocket-writer"
	// HermeticPieceLifecycle is the live shutdown track: t.Cleanup stops
	// background goroutines so test binaries exit promptly.
	HermeticPieceLifecycle = "test-lifecycle-shutdown"
)

// HermeticPieces lists the hermetic-pattern pieces in fixed order.
func HermeticPieces() []string {
	return []string{
		HermeticPieceEndpointMocks,
		HermeticPieceSerializedWS,
		HermeticPieceLifecycle,
	}
}

// DescribeHermeticPattern returns owner-readable status copy for the
// hermetic-test track. Endpoint mocks, the serialized WebSocket writer, and
// lifecycle shutdown are live in-service; the shared testkit package plus
// the race-detector CI job stay future slices.
func DescribeHermeticPattern() string {
	return "Hermetic tests: httptest endpoint mocks + serialized WebSocket writer + lifecycle shutdown live; shared testkit package + race-detector CI pending."
}
