package main

import "fmt"

// transport.go — two-transport seeding framework (IDEAS #13, slice 1).
//
// `go-supertorrent` is a manifest/shard publication shell today: uploads,
// shards, manifests, SPoRA proofs, and the WebRTC signaling bridge for
// in-browser peers (see main.go SignalMessage / MatchConnection). IDEAS #13
// proposes real BitTorrent wire + DHT seeding via `github.com/anacrolix/torrent`
// so a Go supernode can seed to server/standard peers natively.
//
// The IDEAS #13 technical finding stands: that library speaks TCP/uTP + DHT
// but NOT browser WebRTC data channels, so it cannot replace the existing
// `simple-peer` WebRTC bridge. The correct end state is two transports:
// (a) BT-wire for server/standard peers, (b) the WebRTC bridge for browsers.
// The library also pulls a heavy tree (DHT, go-utp, roaring, otel), so the
// owner must accept the build weight before it lands (see IDEAS.md #13).
//
// This file is framework-only and adds ZERO dependencies: a transport-kind
// registry + enablement predicate with BT-wire DISABLED by default, plus the
// Seeder seam the root status surface already sources (see writeServiceStatus),
// so resting supernode behavior is byte-identical. A later slice wires real
// BT-wire seeding only after the owner approves the dependency weight; no
// wire, DHT, or peer behavior changes until then.

const (
	// TransportWebRTCBridge is the live path: WebSocket signaling shell in
	// main.go plus the browser `simple-peer` WebRTC data-channel bridge.
	TransportWebRTCBridge = "webrtc-bridge"
	// TransportBTWire is reserved for a future real BitTorrent wire + DHT
	// seeder (anacrolix/torrent or equivalent). Not implemented yet.
	TransportBTWire = "bt-wire"
)

// BTWireEnabled is the single kill-switch for the BT-wire track. It stays
// false until the owner approves the IDEAS #13 dependency weight and a
// follow-up slice lands the implementation behind this predicate.
const BTWireEnabled = false

// ValidSeedingTransports lists every known seeding transport, active or not.
func ValidSeedingTransports() []string {
	return []string{TransportWebRTCBridge, TransportBTWire}
}

// IsValidSeedingTransport reports whether kind names a known transport.
func IsValidSeedingTransport(kind string) bool {
	return kind == TransportWebRTCBridge || kind == TransportBTWire
}

// IsBTWireEnabled reports whether the BT-wire track may run. No caller may
// bypass this predicate once the implementation lands.
func IsBTWireEnabled() bool {
	return BTWireEnabled
}

// DescribeSeedingTransports returns the owner-readable status copy used by
// future status surfaces. Today the bridge is live and BT-wire is pending
// the dependency decision, so callers must not present BT-wire as available.
func DescribeSeedingTransports() string {
	return "Seeding: WebRTC bridge live for browser peers; BT-wire for server peers pending owner dependency decision."
}

// Seeder is the seam a real BT-wire implementation will plug into
// (IDEAS #13, slice 3). The WebRTC signaling bridge in main.go
// (SignalMessage / MatchConnection) stays the live path; this interface only
// names the two tracks so a future slice can land the anacrolix/torrent
// seeder behind IsBTWireEnabled() without touching call sites. The root
// status surface already selects the live seeder via ActiveSeeder() (see
// writeServiceStatus), so resting behavior is unchanged and no new
// dependency is introduced.
type Seeder interface {
	// TransportKind names the track this seeder serves.
	TransportKind() string
	// Enabled reports whether this seeder may run today.
	Enabled() bool
	// Describe returns owner-readable status copy for this track.
	Describe() string
}

// bridgeSeeder serves the live WebRTC bridge track.
type bridgeSeeder struct{}

// TransportKind names the live bridge track.
func (bridgeSeeder) TransportKind() string { return TransportWebRTCBridge }

// Enabled always reports true: the bridge is the live path.
func (bridgeSeeder) Enabled() bool { return true }

// Describe states the bridge is live for browser peers.
func (bridgeSeeder) Describe() string { return "WebRTC bridge live for browser peers." }

// btWireSeeder reserves the future BT-wire track. It carries no wire, DHT,
// or peer code — it only pins the kill-switch contract: disabled until the
// owner approves the IDEAS #13 dependency weight.
type btWireSeeder struct{}

// TransportKind names the reserved BT-wire track.
func (btWireSeeder) TransportKind() string { return TransportBTWire }

// Enabled follows the kill-switch, so it stays false until the owner
// approves the dependency weight and a later slice lands the real seeder.
func (btWireSeeder) Enabled() bool { return IsBTWireEnabled() }

// Describe states BT-wire is pending the dependency decision.
func (btWireSeeder) Describe() string {
	return "BT-wire for server peers pending owner dependency decision."
}

// SelectSeeder returns the seeder for a known transport kind. Unknown kinds
// are an error. The BT-wire stub is returned disabled — callers must check
// Enabled (equivalently IsBTWireEnabled) before seeding through it.
func SelectSeeder(kind string) (Seeder, error) {
	switch kind {
	case TransportWebRTCBridge:
		return bridgeSeeder{}, nil
	case TransportBTWire:
		return btWireSeeder{}, nil
	default:
		return nil, fmt.Errorf("unknown seeding transport: %q", kind)
	}
}

// ActiveSeeder returns the seeder serving the live path today: the WebRTC
// bridge. The root status surface already sources the live path from this
// single seam (see writeServiceStatus); the BT-wire branch behind
// IsBTWireEnabled() lands only after the owner approves the IDEAS #13
// dependency weight. Resting behavior is unchanged and no new dependency
// is introduced.
func ActiveSeeder() Seeder {
	return bridgeSeeder{}
}
