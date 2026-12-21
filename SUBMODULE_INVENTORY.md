# Project Structure & Library Inventory

## Directory Structure
- `/bobcoin-consensus`: JavaScript legacy ledger.
- `/go-lattice`: Go high-performance sovereign ledger.
- `/frontend`: React/Vite UI application.
- `/go-game-server` & `/go-supertorrent`: Go microservices.

## Core Libraries & Submodules
*(Note: core dependencies avoid `.gitmodules` submodules — `node-seal`, `simple-peer`, SP1, and the Solana libs are npm/cargo/external. The only `.gitmodules` entries are the two reference-staging research submodules, `research/forest` and `research/solana`: pinned references only, no build cycles until Robert lifts the hold.)*
- **`node-seal`**: FHE computation (Location: `frontend/` & `game-server/`).
- **`simple-peer`**: WebRTC P2P matchmaking (Location: `frontend/package.json`).
- **`SP1`**: RISC-V ZK proof generation (Location: External Rust compiler requirement).
- **`solana/web3.js` & `LightProtocol SDK`**: Data anchoring (Mentioned in `DEPLOY.md` causing `npm install --legacy-peer-deps` requirements).
