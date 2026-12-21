# UI Parity Audit — Competitive Element Mapping

> Master Directive §3A — "Before building or refactoring screens, map each element's user intent,
> visual placement, descriptive copy, functional behavior, and parity-vs-advanced mapping."

**Goal:** Customer-facing surfaces (web, mobile, white-label) are **visually and functionally identical
in layout to comparable competing products** by default (`standard` mode), while every capability that
exceeds or is unique to Bobcoin is preserved but **hidden by default**, revealed by the global
`Standard ⇄ Advanced` switch. This gives us (a) instantly recognizable parity with competitors,
(b) a demonstrable "we match them — and with one switch, we do much more," and (c) a framework to try
interface variations toward maximum intuitiveness.

**Presentation system (built):** `frontend/src/featureTiers.js` (registry) +
`frontend/src/PresentationModeContext.jsx` (the switch) + `Navigation.jsx` (mode-aware nav).
Default = `standard`. Persisted to localStorage. **Nothing advanced is deleted — only gated.**
**Doctrine note 8.118.116:** Dec 18 FINAL ruling wants ONE UI by default (no blanket Standard ⇄ Advanced gate; Simple/Advanced only case-by-case per surface by Robert). This audit describes the shipped blanket system, kept intact until multi-model debate + Robert decision; no code migration this slice.

---

## 1. Element taxonomy (how each element is analyzed)

For every competitor element we record: **Intent** (why it exists), **Placement** (where it sits),
**Copy** (label/affordance), **Function** (what it does), **Tier** (`standard` = parity / `advanced` =
our extra), **Our equivalent + status**.

## 2. Wallet surface — anchor: MetaMask / Phantom (the `standard` baseline)

| # | Competitor element | Intent | Placement | Copy / affordance | Function | Our equivalent | Tier | Status |
|---|--------------------|--------|-----------|-------------------|----------|----------------|------|--------|
| 1 | Account switcher / avatar | Manage identities | Top bar | Account name + truncated address, dropdown | Create/switch/import accounts | HD account selector (indices 0–19) | standard | ✅ Match (superset: HD derivation) |
| 2 | Total balance | See net worth | Top hero | Fiat + token total | Aggregate holdings | Portfolio net-worth aggregator | standard | ✅ Match |
| 3 | Token / asset list | See holdings | Main column | Token icon, ticker, balance | Per-asset rows | Asset list | standard | ✅ Match |
| 4 | Receive (QR + address) | Get paid | Action row | "Receive", QR, copy | Show address/QR | Receive panel | standard | ✅ Match |
| 5 | Send | Pay someone | Action row | "Send", to/amount/confirm | Build + sign tx | Send flow + **Lattice Guardian** pre-sign manifest | standard | ✅ Match (superset: manifest + simulate) |
| 6 | Activity / transaction list | Audit history | Lower column | Timestamp, type, amount | Past txs | Activity feed | standard | ✅ Match |
| 7 | Network / chain selector | Choose chain | Settings | Network dropdown | Switch RPC | (single sovereign chain) | standard | ️ N/A (single-chain) |
| 8 | Settings / gear | Configure | Top corner | Gear icon | Preferences | Settings + **mode switch** | standard | ✅ Match |
| 9 | Buy / sell on-ramp | Fiat in/out | Action row | "Buy" | Fiat on-ramp | `frontend/src/fiatRamp.js` framework (empty registry, `FIAT_RAMP_ENABLED = false`, disabled coming-soon affordance in `Wallet.jsx`) | standard | ❌ Gap (framework 8.118.85 + disabled affordance 8.118.87; third-party provider pending owner decision) |

**Parity verdict (wallet):** 7/9 exact match, 2 supersets (HD accounts, pre-sign manifest +
`/simulate` dry-run), 1 N/A (single chain), 1 real gap (fiat on-ramp — external provider, out of scope).

## 3. Surface tier map (what `standard` shows vs `advanced` reveals)

| Surface | Competitor it matches | Tier | Revealed only in `advanced` |
|---------|----------------------|------|------------------------------|
| **Wallet** | MetaMask / Phantom | `standard` | Encrypted Cyber-Vault, cloaked file storage |
| **Swap** | Uniswap / Jupiter | `standard` | — |
| **Explorer** | Etherscan / Solscan | `standard` | Chain-Integrity & divergence detection |
| **Help (Manual)** | Any product FAQ | `standard` | — |
| **Arcade → Mint** | *(none — unique)* | `advanced` | "Play is Work" ZK-mint gameplay |
| **Lattice DEX** | Uniswap (extended) | `advanced` | FHE limit orderbook, on-chain pools |
| **Staking** | Common staking | `advanced` | Proof-of-Useful-Stake, demurrage-aware yields |
| **Multi-Sig** | Gnosis Safe | `advanced` | M-of-N sovereign vaults |
| **SPoRA Storage** | *(none — unique)* | `advanced` | "Data is the Currency. Seeding is Mining." |
| **Supernode** | *(none — unique)* | `advanced` | WebTorrent SPoRA seeding mesh |
| **Casino AMM** | *(none — unique)* | `advanced` | Autonomous on-chain casino market-maker |
| **Quadratic DAO** | Snapshot (extended) | `advanced` | Quadratic voting + neural risk audits |
| **Node Ops** | *(none — unique)* | `advanced` | 3D Consensus Matrix, FHE Blind-Scoring Lab, benchmarks |
| **Trophies / Gallery / Mobile** | *(none — unique)* | `advanced` | On-chain achievements, NFT gallery, PWA |

**`standard` mode** therefore renders a clean, MetaMask/Phantom-familiar wallet + swap + explorer + help.
**`advanced` mode** reveals the entire sovereign stack. The switch flips instantly (Navigation toggle).

## 4. Iteration framework (for interface variations)

Because the presentation layer is centralized (`featureTiers.js` + `PresentationModeContext`), we can:
- Add `compact` / `guided` / `command-driven` layout variants behind the same switch.
- Re-order navigation by frequency-of-use and task criticality without touching feature code.
- A/B two layouts of the same module (as the directive asks — "implement the same elements in
  multiple ways") to converge on the most intuitive arrangement.

## 5. Open gaps / next actions
1. **Fiat on-ramp parity** (wallet #9): optional third-party provider, `standard` tier. (Framework landed 8.118.85: `frontend/src/fiatRamp.js` empty registry + `FIAT_RAMP_ENABLED = false` kill-switch; slice 8.118.87 wires a disabled `BUY WITH CARD` affordance in `Wallet.jsx` from `describeFiatRamp()` — `disabled` + `title=`, no redirect/keys/custody; still ❌ Gap until Robert picks a provider.)
2. **Route-level gating:** DONE in v8.118.1 — `ParityGate.jsx` redirects advanced routes to `/wallet` in `standard` mode (verified: `frontend/src/components/ParityGate.jsx`).
3. **White-label theming:** COMPLETE 8.118.88 (verified by read-back — full accent-chrome token coverage across all per-page CSS + `Mobile.jsx` + shared-component CSS/JSX, `theme-standard.css` glow neutralization 8.118.55–8.118.67, cyan inventory closed 8.118.68; remaining bare `#0ff`/`#0f0`/`#ff0055` documented semantic, intentionally untouched).
4. **Mobile/WebView parity:** DONE in v8.118.8 — mobile bottom nav mirrors the `standard` ⇄ `advanced` split (`Navigation.jsx` mobile branch splits on `isAdvanced`; verified by read 2026-12-13).
---

## 6. DEX surface — anchor: Uniswap / Jupiter

Our surface: `DEX.jsx` (SWAP / LIQUIDITY tabs, constant-product AMM) + `Swap.jsx` (HTLC atomic swaps).

| # | Competitor element (Uniswap/Jupiter) | Intent | Function | Our equivalent | Tier | Status |
|---|--------------------------------------|--------|----------|----------------|------|--------|
| 1 | "You pay" / "You receive" token fields | Choose assets + amount | Select token, enter amount | `token-input` BOB / sSOL fields | standard | ✅ Match |
| 2 | Token selector (dropdown/search) | Pick asset | Searchable token list | pool search filter + pair `<select>` (`DEX.jsx:22,62,209-214`) | standard | ✅ Match (v8.118.6) |
| 3 | Swap-direction flip arrow | Reverse pair | Swap pay/receive | `swap-icon` ⬇️ | standard | ✅ Match |
| 4 | Amount input + balance + MAX | Set size | Numeric + "MAX" affordance | amount input + MAX button (`DEX.jsx:225`) | standard | ✅ Match (v8.118.3) |
| 5 | Quote: rate, price impact, min-received | Understand cost | Live quote + impact | price-impact % (`DEX.jsx:239`) + min-received (`DEX.jsx:240`) | standard | ✅ Match (v8.118.3) |
| 6 | Slippage tolerance setting | Control risk | % slippage config | slippage selector 0.1/0.5/1.0% (`DEX.jsx:241-246`) | standard | ✅ Match (v8.118.3) |
| 7 | Route display (pool path) | Trust execution | Show swap path | `ROUTE: A → B · direct · 1 hop` label (`DEX.jsx:63-64,216`) | standard | ✅ Match (v8.118.6) |
| 8 | "Swap" / "Connect wallet" CTA | Execute | Primary action | `handleSwap` button | standard | ✅ Match |
| 9 | Liquidity tab (add/remove, pool list) | Provide liquidity | LP positions | LIQUIDITY tab (ADD LIQUIDITY) | standard | ✅ Match |
| 10 | Chart / price graph | Visualize price | Candlestick/line | AMM execution-curve SVG from live reserves + spot price + your-size dot (`DEX.jsx` price-curve panel) | standard | ✅ Match (v8.118.9; curve, not history — no fake candles) |
| 11 | HTLC atomic swaps (cross-chain) | Trustless swap | Lock/claim with hash-time-lock | `Swap.jsx` LOCK/CLAIM | **advanced** |  Superset (competitors lack on-chain HTLC) |
| 12 | FHE limit orderbook | Private orders | Encrypted order matching | FHE orderbook | **advanced** | 🌟 Unique (privacy-preserving) |

**DEX verdict (updated v8.118.9):** 10/12 exact, 0 partial, 0 gap, 2 advanced supersets. MAX + price-impact + slippage + min-received shipped in v8.118.3; pool search filter + route display verified present in `DEX.jsx:22,62-64,209-216` (v8.118.6 doc correction, no code change); price-curve SVG + spot price shipped in v8.118.9 (execution curve from live reserves, honest — no invented history); HTLC + FHE orderbook stay hidden behind the switch.

## 7. Explorer surface — anchor: Etherscan / Solscan

Our surface: `Explorer.jsx` (chain stats, account list, block detail).

| # | Competitor element (Etherscan/Solscan) | Intent | Function | Our equivalent | Tier | Status |
|---|----------------------------------------|--------|----------|----------------|------|--------|
| 1 | Global search (address/tx/block) | Find anything | Search by hash/address | unified search bar, live prefix filter + Enter resolves block/tx hash or height (`Explorer.jsx:50-72,120-128`) | standard | ✅ Match (v8.118.5) |
| 2 | Chain stats bar (block height, TPS, TVL) | See network health | Live metrics | ACCOUNTS / TOTAL BLOCKS / TVL stats | standard | ✅ Match |
| 3 | Transaction / account list | Browse activity | Sortable table | LATTICE ACCOUNTS list | standard | ✅ Match |
| 4 | Address detail (balance, history) | Inspect account | Per-account view | account row detail | standard | ✅ Match |
| 5 | Block detail (hash, height, txs) | Inspect block | Per-block view | block HASH field | standard | ✅ Match |
| 6 | Token holders list | See distribution | Holder balances | TOP HOLDERS panel, top 10 by balance with % of supply (`Explorer.jsx:86-152`) | standard | ✅ Match (v8.118.4) |
| 7 | Auto-refresh / live updates | Stay current | Polling toggle | auto-refresh toggle (5s) | standard | ✅ Match (superset) |
| 8 | Chain-Integrity & divergence detection | Trust the chain | Majority-state check, partition alarm | `chain_integrity.go` + panel | **advanced** |  Unique |
| 9 | 3D Consensus Matrix / mesh topology | Visualize consensus | 3D mesh view | SystemStatus 3D matrix | **advanced** | 🌟 Unique |

**Explorer verdict (updated v8.118.5):** 7/9 exact (1 superset), 0 partial, 0 gap, 2 advanced supersets. Unified search (v8.118.5) + Top Holders (v8.118.4) shipped; divergence/3D-consensus stay gated in `standard` mode.

## 8. Consolidated parity scorecard
| Surface | Anchor | Exact | Partial | Gap | Advanced supersets |
|---------|--------|-------|---------|-----|--------------------|
| Wallet | MetaMask/Phantom | 7 | 0 | 1 (fiat) | 2 |
| DEX | Uniswap/Jupiter | 10 | 0 | 0 | 2 |
| Explorer | Etherscan/Solscan | 7 | 0 | 0 | 2 |
| **Totals** | | **24** | **0** | **1 (fiat)** | **6** |

**Next parity work (P1, updated v8.118.9):** fiat on-ramp (external provider). DEX and Explorer are at full parity. All are `standard`-tier (competitor-matching); the 6 advanced supersets remain hidden behind the Standard ⇄ Advanced switch.
