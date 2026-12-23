# bobcoin — "replace money with dancing"

An experimental cryptocurrency/game-economy project: a coin earned through
*play* — specifically dancing (rhythm-game play) — instead of mining or
purchase. The repo is a sprawling multi-component workspace rather than a
single program:

| Component | What it is |
|---|---|
| `bobcoin-consensus/` | The consensus layer |
| `proof-of-play/` | The proof-of-play mechanism (earn by playing) |
| `rust-lattice/`, `go-lattice/` | Lattice/data-structure implementations in Rust and Go |
| `game-server/`, `go-game-server/` | Game servers the economy plugs into |
| `go-casino/` | Casino games component |
| `go-supertorrent/` | Torrent-based distribution component |
| `frontend/` | Web frontend |
| `research/`, `docs/` | Design research and documentation |

## Status — read before believing anything

This is an **experiment, not a currency**. There is no live chain, no live
network, no economic value here, no audited cryptography, and nothing in this
repo should be treated as a financial instrument or used to store value.

The tree is a bot-assisted working workspace (session markers, build reports,
per-assistant instruction files included) where several architectural attempts
sit side by side — the Go and Rust variants of the same components are
alternatives, not a stack. Version numbers in commit messages (v8.118.x per CHANGELOG 2026-12-22;
VERSION.md reads 8.118.126, frontend/package.json 8.118.126 — verified by file read
2026-12-22) reflect the author's internal release cadence, not a shipped
product.

Part of Robert Pelloni's bob\* ecosystem (bob's game, bobzilla, …). Concept
stage; kept for the design work and the proof-of-play idea.

## Last significant activity

- **2026-12-14 (CHANGELOG) / VERSION.md 8.118.10** — Parity-First UI: DEX CSS white-label slice — accents consume central tokens (8.118.10); DEX honest price-curve SVG from live reserves (8.118.9); mobile bottom nav mirrors Standard ⇄ Advanced split (8.118.8). Standard ⇄ Advanced presentation modes (`featureTiers.js` + `PresentationModeContext` + `ParityGate`); DEX (Uniswap/Jupiter) + Explorer (Etherscan/Solscan) audits in `docs/UI_PARITY_AUDIT.md` §§6–8 with scorecard; `@bobcoin/core` Phase 0 shared key derivation. (Verified by file read 2026-12-14; git HEAD not re-verified — shell down.)
- **2026-11-12** — merge of a Jules session branch into main.
- **2026-11-09–10** — a run of v8.116.7–v8.116.9 releases: AI Oracle /
  neural-governance telemetry, stealth-address scanning, vitality-proof
  endpoints, E2E tests. These are incremental workspace commits, not a
  launch — the "no live chain" status above still holds.

## Links

- Author: https://robertpelloni.com
- Related: bob's game (robertpelloni/bobsgameonline)

---

## Build instructions — added Dec 18, 2026 (documentation only; no build run)
## Build instructions (added Dec 18, 2026 — documentation only; no build run)

bobcoin is a multi-component workspace; each component builds with its own
toolchain and there is no single top-level build.

- **Go components** (`go-lattice/`, `go-game-server/`, `go-casino/`,
  `go-fhe/`, `go-supertorrent/`): `go build ./...` and `go test ./...` in
  each module directory.
- **Rust components** (`rust-lattice/`): `cargo build --release` and
  `cargo test`.
- **Node/frontend** (`frontend/`, `packages/`, root `package.json`):
  `npm install` then the scripts in `package.json`; the end-to-end suites
  are the root `test_e2e*.cjs` files (`node test_e2e.cjs`, governance and
  stress variants alongside).
- **Entry points:** `start.sh` (Linux/macOS) / `start.ps1` + `start.bat`
  (Windows) bring the stack up; `stop.ps1` tears it down; `.env.example`
  is the configuration template — copy to `.env` and fill locally, never
  commit a filled one.
- **Verification first:** `verify_frontend.py` plus the e2e suites above;
  `BUILD_RESULTS.md` and `DEPLOY.md` record the project's own build/deploy
  history and are the first read before changing any build wiring.
- The zk pipeline is defined in `.github/workflows/zk-pipeline.yml`
  (`install_sp1.sh` is its toolchain installer) — reproduce CI locally
  before pushing changes that touch it.
