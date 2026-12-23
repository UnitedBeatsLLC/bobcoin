# Module & Submodule Dashboard

This document provides a comprehensive overview of the repository structure, including top-level modules and embedded research submodules.

## Repository Structure Overview

The Bobcoin repository is structured as a Monorepo containing several distinct, highly decoupled services.

```text
bobcoin/
├── frontend/           # React/Vite UI Application (Vite preview Port 4173)
├── go-lattice/         # Go sovereign Block Lattice consensus engine (Port 4001)
├── go-game-server/     # Canonical Go game oracle + mint/burn/FHE-bridge orchestration (Port 3001)
├── go-supertorrent/    # Canonical Go supernode: seeding, storage market, signaling (Port 8081)
├── go-casino/          # Go casino daemon (Port 8001 /status)
├── go-fhe/             # Native-Go FHE blind-scoring engine + blind-oracle service (Port 4010)
├── proof-of-play/      # Rust SP1 Zero-Knowledge Service (WSL: verifier 9823, prover sidecar 9824)
├── bobcoin-consensus/  # Legacy JavaScript ledger (1:1 parity reference; Go is canonical)
└── research/           # External ecosystem reference repositories (reference-staging only)
    ├── forest/         # Filecoin Rust implementation
    └── solana/         # Solana Labs core monorepo
```

Live port bindings are the single source of truth in `DEPLOY.md` (frontend `4173`, lattice `4001`, game-server `3001`, supernode `8081`, casino `8001`, FHE oracle `4010`, SP1 verifier `9823`, SP1 prover sidecar `9824`). The Go services (`go-game-server`, `go-supertorrent`) are the official canonical microservices; the Node.js equivalents are marked for deprecation.

## Tracked Submodules (Research)

The `research/` directory contains pinned references to external projects relevant to the Bobcoin architecture.
*Note: these ARE bound by `.gitmodules` (`research/forest`, `research/solana`) as reference-staging only — pinned references, README, and builder prompt; no build cycles until Robert lifts the hold.*

| Submodule | Path | Upstream | Purpose |
| :--- | :--- | :--- | :--- |
| **Forest** | `/research/forest` | `ChainSafe/forest` | Rust implementation of Filecoin. Used as architectural reference for the "Proof of Useful Stake" and Supernode storage consensus logic. |
| **Solana** | `/research/solana` | `solana-labs/solana`| Core Solana monorepo. Used as reference for the bridging logic, Devnet transaction mechanics, and potential future Block Lattice porting. |

## Internal Modules

| Module | Version | Tech Stack | Status |
| :--- | :--- | :--- | :--- |
| **Bobcoin UI** | `8.118.126` | React, Vite, CSS | Active |
| **Go Lattice** | `8.118.126` | Go, SQLite | Active / Canonical consensus |
| **Go Game Server** | `8.118.126` | Go, SQLite | Active / Canonical oracle |
| **Go Supernode** | `8.118.126` | Go, WebTorrent bridge | Active / Canonical seeder |
| **Go Casino** | `8.118.126` | Go | Active daemon |
| **Go FHE** | `8.118.126` | Go, lattigo BGV | Active blind-scoring oracle |
| **ZK Service** | `8.118.126` | Rust, SP1 | Execution + WSL verify/prove path |
