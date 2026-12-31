> **DEFINITION LOCK (Robert, Nov 12, 2026 — pasted verbatim per the Dec 16, 2026 split map, R12; split ruled Dec 30–31, 2026):**
> **BobCoin is a pure meme/fun token — no ownership claim, no investment promise, no token minted.**
> This repo is the SILLY side of the Dec 2026 split: the dance game, its proof-of-play, game server, lattice credits, and arcade wallet — an experiment/toy, honestly labelled. The serious privacy research line lives in a separate project under its own codename and makes no claims here.

# bobcoin — "replace money with dancing"

**What bobcoin is, in Robert Pelloni's canonical definition (Nov 12, 2026): a meme token.** Pure meme/fun: a coin earned through *play* — specifically dancing (rhythm-game play) — instead of mining or purchase. No ownership claim, no investment promise, and **no token has been minted**. Nothing in this repository is a financial instrument, and no real funds have ever touched this project.

The repo is a sprawling multi-component workspace rather than a single program:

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

## Status — Dec 29, 2026

**Experiment, not a currency.** There is no live chain, no live network, no economic value here, and no audited cryptography. The "lattice" in this tree is a Nano-style block-lattice DAG, **not** lattice-based cryptography.

**Build/boot state: NOT VERIFIED.** A Dec 16, 2026 audit of this repository could not verify that the tree builds or boots (its clone was execution-risk-flagged and nothing was run). Treat every "it works" claim about this tree — including older ones in its own docs — as unverified until a hardened verification pass says otherwise.

**Direction, as recorded:** a split of this project into a silly side (this repo, keeping the bobcoin name and the meme framing above) and a separate serious privacy-research project was mapped on Dec 16, 2026, with rulings S0–S9 staged for Robert. **None of those rulings has been made and nothing in the split has been executed.** The conditional-launch direction is exactly that — conditional, on Robert's rulings, on a verified build, and on an audit. Until then the project is parked: kept for the design work and the proof-of-play idea, under the BDK hub's care, as part of Robert's bob* ecosystem (bob's game, bobzilla, …).

The tree is a bot-assisted working workspace (session markers, build reports, per-assistant instruction files included) where several architectural attempts sit side by side — the Go and Rust variants of the same components are alternatives, not a stack. Version numbers (VERSION.md reads 8.118.129, verified by file read Dec 23, 2026) reflect the author's internal release cadence, not a shipped product.

## Last significant activity

- **2026-12-14 (CHANGELOG) / VERSION.md 8.118.10** — Parity-First UI work in the frontend (DEX CSS white-label slice; honest price-curve SVG; mobile bottom nav). Incremental workspace commits, not releases.
- **2026-11-12** — merge of a Jules session branch into main.
- **2026-11-09–10** — a run of v8.116.7–v8.116.9 workspace commits (AI Oracle / neural-governance telemetry, stealth-address scanning, vitality-proof endpoints, E2E tests).

## License

No LICENSE file in this repository as of Dec 29, 2026.
