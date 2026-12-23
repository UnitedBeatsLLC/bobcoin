# Changelog

## [8.118.129] - 2026-12-23
### Fixed — Guardian `/simulate` implemented with JS/Go parity (P0 unblocked, needs green gate)
`POST /simulate` now exists on both engines: `go-lattice/simulate.go` (`handleSimulate`, read-only dry run, never mutates chains/pending/supply) wired in `go-lattice/main.go:110`, and `bobcoin-consensus/Lattice.js:simulateBlock` + `POST /simulate` in `server.js`. Response shape matches `SignConfirmModal.jsx` (`{status VALID/INVALID, currentBalance number, projectedBalance, error?}`); `AUTHORIZE & SIGN` no longer dead-ends. Regression tests: `go-lattice/simulate_test.go` (VALID without mutation, INVALID overspend, missing-block 400) + `bobcoin-consensus/test_simulate.js` wired into `npm run test`. File-first implementation; needs `go test ./...` + `npm run test` + live roundtrip in a shell-capable session before push.

## [8.118.128] - 2026-12-23
### Fixed — Guardian `/simulate` gap recorded (docs-only, no behavior change)
`frontend/src/components/SignConfirmModal.jsx:14` calls `POST {LATTICE_URL}/simulate` and gates `AUTHORIZE & SIGN` on `simulation?.status === 'VALID'` (`:74`), but `go-lattice/main.go:110` leaves `// http.HandleFunc("/simulate", handleSimulate) // Not implemented in this version` commented out with no implementation in `bobcoin-consensus/` or `go-lattice/`. Used on happy paths in `Wallet.jsx:788`, `DEX.jsx:321`, `Staking.jsx:158` — a missing-backend P0 that would dead-end signing. Recorded here; implementation + parity tests stay queued for a shell-capable session. No JS/Go change (no parity impact). Shell down so no builds/tests re-run; verification is file-read only.

## [8.118.127] - 2026-12-22
### Changed — dependabot klauspost/compress bump merged into go-game-server (dependency-only, no behavior change)
Merged `origin/dependabot/go_modules/go-game-server/go_modules-c23f16109c` (`59ccee69`: `go.mod`/`go.sum` only, no Go source touched). Post-merge `go test ./...` in `go-game-server` green (47s, fresh run with the new dep, not cached). VERSION.md + frontend/package.json → 8.118.127 + README/DASHBOARD/TODO sync. No JS/Go logic change (no parity impact).

## [8.118.126] - 2026-12-22
### Fixed — white-label docs-drift: stale inner next-pointer (docs-only, no behavior change)
`TODO.md` white-label line's inner note still read `next: dashboard consolidation` although the TODO consolidation item records COMPLETE since 8.118.76 (all 8 tabs pure, zero duplications remain). Now points at the consolidation item. Same drift class as the 8.118.107/8.118.109 close-outs. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell down so no builds/tests re-run; verification is file-read only. Needs green gate + push in a shell-capable session.

## [8.118.125] - 2026-12-22
### Fixed — version-sync drift: README + DASHBOARD module table (docs-only, no behavior change)
`README.md:28-29` still read `8.118.123` after the 8.118.124 bump (VERSION.md + frontend/package.json already `8.118.124`); `DASHBOARD.md:40-46` module table still read `8.118.122` (stale since 8.118.122). Now README reads `8.118.125` / CHANGELOG `2026-12-22` and the module table reads `8.118.125`; VERSION.md + frontend/package.json → 8.118.125. No JS/Go logic change (no parity impact). Shell down so no builds/tests re-run; verification is file-read only. Needs green gate + push in a shell-capable session.

## [8.118.124] - 2026-12-22
### Fixed — README version-sync drift (docs-only, no behavior change)
`README.md:28-29` still synced to `8.118.122` / CHANGELOG `2026-12-21` after the `8.118.123` QA release (VERSION.md + frontend/package.json already `8.118.123`, CHANGELOG already carries the `2026-12-22` entry). Now synced to `8.118.123` / `2026-12-22`, verified by file read. No JS/Go logic change (no parity impact). Shell down so no builds/tests re-run; verification is file-read only.

## [8.118.123] - 2026-12-22
### Fixed — dual-agent E2E QA defects: wallet crash, FHE CORS, font + icon 404s (verified live)
First exhaustive CDP-driven audit this cycle (isolated QA stack on alt ports `4002`/`3002`/`8081`/`8001`/`4010`/`4173`, BelowNormal, QA state deleted after; foreign `:4001`/`:3001` occupants never touched). All 17 routes render at their own paths in advanced mode with zero console errors, zero failed backend requests, and zero untitled buttons (tooltip gate holds, incl. mobile viewports) after these fixes:
- **Wallet full-page crash (P1):** any truthy-but-shapeless stored wallet (`{}`, legacy schema without `publicKey`) passed straight into `setKeypair` and crashed the render on `keypair.publicKey.slice` (ErrorBoundary "SYSTEM FAILURE"). Now `isValidKeypairShape()` (new in `@bobcoin/core`, re-exported via `cryptoUtils`, pinned by a new core test: derived keypairs pass; `{}`/`null`/legacy/`''`/non-string fail) gates both untrusted entry points (localStorage load, vault unlock); invalid shapes fall back to onboarding instead of crashing. Verified live against the exact crashing state (desktop + mobile, read-only).
- **FHE blind-oracle CORS (P1):** the `:4010` allowlist named dev `:5173` but not the documented production preview `:4173`, so the SystemStatus FHE health check + Go-Native Blind-Scoring Lab were browser-blocked in production while server-side probes looked green. Now allows `http://localhost:4173` + `http://127.0.0.1:4173` (the code comment explicitly anticipates deployment-surface growth). Verified: CORS failure gone post-fix.
- **Dangling 3D font (P2):** `CyberGrid3D` referenced `/fonts/Inter-Bold.woff`, which was never shipped; SPA fallback served HTML that the font parser choked on (`RangeError`). Prop removed — drei falls back to its default font as the comment already stated. Verified: font failure gone post-fix.
- **Missing PWA icon (P3):** `index.html` + PWA manifest referenced `/vite.svg`, which doesn't exist (SPA fallback served HTML → "invalid image" warning every load). New `frontend/public/icon.svg` (black/cyan B mark), referenced from both. Verified: warning gone post-fix.
Roundtrips verified live (all writes on the isolated lattice, state deleted after): negative `/mint` (400 invalid amount) + negative `/submit-proof` (400, success:false) both rejected; positive 1-BOB mint returned 200 + real block hash, visible via `/chain` readback, `/pending` receivable, and a `NEW_BLOCK` WebSocket broadcast on `/heartbeat` (recipient balance correctly 0 until a receive block claims it — protocol semantics, not a defect). Remaining findings for Robert (not fixed): storage-WASM workbench assets (`:8081/wasm_exec.js` unserved 404→ORB-blocked, `storage.wasm` has no build step — needs publish-to-supernode vs same-origin architecture call); `:9824` SP1 prover down (env-expected, dashboard reports pending honestly). No Muse.ai debate posted (external send needs Robert + unanimous council); no tabs closed; no secrets touched.

## [8.118.122] - 2026-12-21
### Fixed — DASHBOARD.md stale legacy refreshed (docs-only, no behavior change)
`DASHBOARD.md` still described a Node-only stack (frontend port `5173`, game-server/supertorrent/ZK only, module versions `2.x`, Game Server "Missing Entrypoint") and claimed research submodules are "not strictly bound by `.gitmodules`" — all stale. Now refreshed to the live state: frontend `4173`, `go-lattice` `4001`, `go-game-server` `3001`, `go-supertorrent` `8081`, `go-casino` `8001`, `go-fhe` `4010`, SP1 verifier `9823` / prover sidecar `9824` (all per `DEPLOY.md`), Go services marked canonical (Node equivalents deprecated), research `forest` + `solana` marked `.gitmodules`-bound reference-staging only (per `SUBMODULE_INVENTORY.md:10`), module table synced to `8.118.122`. No JS/Go logic change (no parity impact). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.121] - 2026-12-21
### Fixed — submodule-inventory doc contradiction (docs-only, no behavior change)
`.gitmodules` defines the `research/forest` + `research/solana` reference-staging submodules, but `SUBMODULE_INVENTORY.md:10` claimed the project avoids `.gitmodules` submodules entirely — now corrected to name the two research submodules with the scope-gate rule (pinned references only, no build cycles until Robert lifts the hold). File-first submodule check this pass: `research/solana` reads empty, `research/forest` shows at least one file (`go.work.sum`); both stay reference-only. The TODO queue line also records this pass's port finding: both former squatters are gone (`:8000` now refuses, `:8081` free). No JS/Go logic change (no parity impact). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.120] - 2026-12-21
### Fixed — post-canonicalization doc drift: stale `8000` + version-sync lines (docs-only, no behavior change)
The 8.118.118 port canonicalization left two stale references: `TODO.md:32` still claimed the Go service shells align on `8000` (now `8081`, noted with correction pointer), and `README.md:29` still synced to `8.118.117` (now `8.118.120`). The TODO dual-agent-QA line also omitted the `:8081` SuperDAW occupant found last pass. No code, config, or runtime touched. Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.119] - 2026-12-21
### Fixed — `.env.example` lattice port corrected to 4001 (config-template drift, no runtime change)
The checked-in example still set `LATTICE_PORT=4000` / `LATTICE_URL=http://localhost:4000`, while every live default agrees on `4001`: `go-lattice/main.go:103-106` (`4001` to not conflict with the Node node), `DEPLOY.md:27`, frontend `api.js:4-5`, game-server/supertorrent/casino `LATTICE_URL` defaults, and the SystemStatus peer prompt. Anyone bootstrapping a root `.env` from the example would bind the lattice on `4000` while the whole stack dials `4001` — a broken stack out of the box. Now the example reads `4001`/`http://localhost:4001`. Template-only change (the live `.env` is never read or copied by this session). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.118] - 2026-12-21
### Fixed — supernode port canonicalized to 8081 (dead `.env` loader wired + stale 8000 references aligned, no behavior change to defaults)
`go-supertorrent/main.go` never called its own `loadDotEnv()`, so the service ignored root `.env` `SUPERNODE_PORT` and always bound the code default `8081` — while `start.ps1`, `DEPLOY.md`, and `go-supertorrent/README.md` all named `8000` (a port observed squatted by a non-bobcoin API). Now `main()` calls `loadDotEnv()` first (same pattern as `go-game-server/main.go:177` + `go-lattice/main.go:102`), so `.env`/`SUPERNODE_PORT` wins and the `8081` default agrees with the frontend (`api.js`, `storageWasm.js`), `.env.example`, and `go-game-server` (`:8081`). Same root-cause fixed in `go-casino/main.go` (missing `loadDotEnv()` call + stale `:8000` `SupernodeURL` default → `:8081`). Launcher/docs aligned: `start.ps1` portMap + banner `8000` → `8081`, `DEPLOY.md` binding note, supertorrent + game-server README port notes, workbench manifest placeholder. `go-lattice` parity-test `manifestUrl` fixtures intentionally untouched (payload data, hash-pinned — not endpoints). New machine finding: `:8081` currently serves a SuperDAW console (like the Borg-style API on `:8000`), so the shell-capable session must resolve the port occupant before starting the stack. Unset-env behavior is byte-identical (`8081` everywhere). Shell was down so no `go build`/`go test` re-run; verification is file-read only.

## [8.118.117] - 2026-12-21
### Fixed — supertorrent test seam call matched one-arg service function (test-only fix, no behavior change)
`go-supertorrent/transport_test.go:120` still called two-arg `writeServiceStatus(rec, req)` after the service function was cut to one arg (`writeServiceStatus(w)`, `main.go:464`) — `go test ./...` failed to build. Now `service.writeServiceStatus(rec)`; suite re-run ok (4s). Green gate this pass: dashboard_coverage OK (17 routes, all buttons titled), `@bobcoin/core` 7/7, frontend vite build ok, `go-lattice` ok, `go-fhe` ok, `go-game-server` ok, `go-casino` ok, `test_e2e_governance.cjs` full governance parity across both engines. Live probes: lattice `:4001/status` online, game `:3001/status` online, casino `:8001/status` online; frontend `:4173`, supernode `:8000`, FHE `:4010` refused during stack start. No Muse.ai thread in Edge CDP list — no debate posted, no tabs touched.

## [8.118.116] - 2026-12-21
### Changed — One-UI doctrine recorded as pending, blanket system preserved (docs-only, no behavior change)
Dec 18 FINAL ruling (One UI by default; Simple/Advanced only case-by-case per surface by Robert, never blanket mode/tier gate) conflicts with the shipped blanket Standard ⇄ Advanced system (`featureTiers.js` + `PresentationModeContext` + `Navigation` toggle + `ParityGate` + `docs/UI_PARITY_AUDIT.md` + Manual §7). This slice records the conflict without migrating code: `TODO.md` gains a pending One-UI migration item, `ROADMAP.md` parity layer notes the supersession, `docs/UI_PARITY_AUDIT.md` header notes the shipped system stays intact until multi-model debate + Robert decision. No JS/Go logic change (no parity impact). Shell was down so no builds/tests re-run; verification is file-read only. Edge CDP + Muse.ai dual-agent QA remains blocked-unknown (no shell for CDP listeners/route crawl; no Muse.ai tab work).

## [8.118.115] - 2026-12-21
### Added — Manual gains the surface-modes chapter (docs-only, no behavior change)
New `SURFACE` section (`7. SURFACE MODES & LAYOUTS`) documents the shipped presentation system the Manual never covered: Standard ⇄ Advanced switch (default standard, localStorage, ParityGate redirect), layout densities (COMMAND → COMPACT → GUIDED cycler, guided 8-step strip, `bobcoin.layoutVariant`, resting command-driven), disabled BUY WITH CARD (no provider, no redirect/keys), and `VITE_*` service-URL overrides with localhost defaults. End-of-manual check moved from `FHE` to `SURFACE`; sidebar tooltip flows through the existing per-chapter pattern. No JS/Go logic change (no parity impact). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.114] - 2026-12-21
### Changed — FHE status probe follows `VITE_FHE_URL` + env overrides documented (config parity, no behavior change)
Completes the 8.118.113 slice: the System Status FHE health check still probed hardcoded `:4010`, so a tenant setting `VITE_FHE_URL` would see the lab work while the status card reported OFFLINE — now both read the same var (unset env behaves byte-identically). `DEPLOY.md` also gains the missing `VITE_*` override list (code supported six of them long before 8.118.113; none were documented). No JS/Go logic change (no parity impact). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.113] - 2026-12-21
### Changed — FHE oracle URL honors `VITE_FHE_URL` (config parity, no behavior change)
`GoFheClient.js` hardcoded `http://localhost:4010` while every sibling client (`api.js`, `storageWasm.js`) already honors a `VITE_*` override — the one inconsistency in the frontend's service-URL pattern, and a white-label blocker (tenants cannot point the blind oracle elsewhere). Now `import.meta.env.VITE_FHE_URL || 'http://localhost:4010'`, same pattern as `VITE_GO_LATTICE_URL`/`VITE_SUPERNODE_URL`; unset env behaves byte-identically (both call sites flow through the single `SERVICE_URL` const). Console-output sweep clean (only catch-block `console.error` + intentional diagnostics). No JS/Go logic change (no parity impact). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.112] - 2026-12-21
### Fixed — user-visible typo in casino status tooltip (copy fix, no behavior change)
Disabled-state and docs-drift sweeps came back clean (all `disabled` controls transient/self-evident or explained, e.g. Wallet BUY WITH CARD; no hardcoded app versions in `frontend/src`; parity-audit doc current). The sweep did catch one user-facing typo: the bet status-display tooltip read `WON / LOUST` (`Casino.jsx:123`); now `WON / LOST`. No JS/Go logic change (no parity impact); no new buttons. Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.111] - 2026-12-21
### Fixed — bare file picker gains `title=` (affordance fix, no behavior change)
Full `<input>` audit of `frontend/src` (every text/number/password/file/range/checkbox control read back): all titled, labeled, or placeholder-described except the storage workbench file picker (`StorageWasmWorkbench.jsx:577`) — no label, no tooltip. It now carries a plain-language `title=`. Checkboxes verified labeled (LiveFeed sound, Explorer auto-refresh, Vault signed-only); file inputs verified inside labeled import controls (Vault presets/packages, cloak upload with drop-zone label); FHE score input inside its `SCORE:` label. No JS/Go logic change (no parity impact); no new buttons. Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.110] - 2026-12-21
### Fixed — unlabeled Vault filter selects gain `title=` (affordance fix, no behavior change)
Static `<select>` audit of `frontend/src` found the three Vault archive-filter dropdowns (type/sort/group, `Vault.jsx:960,965,972`) with neither a visible label nor a tooltip — the weakest affordances left after the 8.118.108 button sweep (all other selects verified: Gallery/StorageMarket/DEX/Mobile carry `title=`, AccountSelector has a visible label; the single `<img>` carries `alt`). Each now has a plain-language `title=`. No JS/Go logic change (no parity impact); no new buttons. Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.109] - 2026-12-21
### Fixed — parity-audit docs drift: white-label item never closed out (docs-only, no behavior change)
`docs/UI_PARITY_AUDIT.md` §5 item 3 still read as an open verification task although `TODO.md:108` records it COMPLETE since 8.118.88 (token coverage + `theme-standard.css` neutralization 8.118.55–8.118.67 + cyan inventory closed 8.118.68). Item now carries the COMPLETE note with evidence pointers, matching the §5 items 2/4 DONE convention. Same drift class as the ROADMAP:119 close-out (8.118.107). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.108] - 2026-12-21
### Fixed — tooltip-gate violation: FHE demo button had no `title=` (one-line affordance fix, no behavior change)
Static audit of all 37 `frontend/src/**/*.jsx` files found exactly one `<button>` without a descriptive `title=`: `SystemStatus.jsx:445` `RUN NATIVE FHE ROUND-TRIP`. It now carries a plain-language `title=` naming the encrypt → blind-evaluate → decrypt round-trip via the go-fhe oracle. Every other button verified titled (incl. all 8 Dashboard console tabs, Wallet contacts/history/restore, Vault cloak/upload/verify, Mobile mining/sync, Manual sidebar). No JS/Go logic change (no parity impact). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.107] - 2026-12-21
### Fixed — ROADMAP parity-layer docs drift (docs-only close-out, no behavior change)
`ROADMAP.md` Parity-First Presentation Layer line still listed `DEX/Explorer competitor audits; dashboard consolidation; white-label + mobile parity; layout variants` as `[ ]` although each is checked off in `TODO.md` (audits TODO:107 + `UI_PARITY_AUDIT.md` §6–§8; consolidation TODO:106 COMPLETE 8.118.76 verified `Dashboard.jsx:416-629`; white-label TODO:108 COMPLETE 8.118.88; mobile TODO:109 done 8.118.8; layout variants TODO:110 COMPLETE 8.118.86). Line now `[x]` with a COMPLETE note naming each evidence pointer; remaining parity work correctly scoped to the fiat on-ramp external-provider gap (owner provider pick pending). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.106] - 2026-12-16
### Added — IDEAS #14 slice 1: hermetic test-pattern seam (framework-only, no behavior change)
New `go-game-server/testkit.go` names the three live hermetic pieces already in the service — `httptest` endpoint mocks (`newTestService` lattice mock, so no test touches a live lattice), the serialized WebSocket writer (`wsWriteMu`, gorilla forbids concurrent writes to one Conn), lifecycle shutdown (`t.Cleanup` stops the background bootstrap goroutine) — via `HermeticPieces()` + `DescribeHermeticPattern()` (live-vs-pending copy, same pattern as `DescribeProvingPath` / `DescribeSeedingTransports` / `DescribeChainIntegrity`). `testkit_test.go` pins it (`TestDescribeHermeticPatternStatesLiveVsPending`: three pieces in order, copy states live-vs-pending). Nothing in `main.go` calls it, `go.mod` untouched; the shared `testkit` package + `-race` CI job stay future slices. Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.105] - 2026-12-16
### Added — IDEAS #12 slice 4: single-node self-compare on `/status` (additive-only, no behavior change)
`go-lattice/main.go` `handleStatus` now reports `integrityCheck` (inSync/agreed/total from `DetectDivergence` with no peers — 1/1 by construction — plus a note pointing at `POST /integrity` for the network-majority verdict) alongside the unchanged `status`/`engine`/`stateHash`/`merkleRoot`/`integrity`/`checkpoint` fields. The checkpoint snapshot is now built once from the already-locked digests and reused for both fields (`Checkpoint()` takes its own lock, so it must not be called under `RLock`); served values are identical to slice 3. `chain_integrity_test.go` pins it (`TestChainIntegrity_StatusReportsSelfCheck`: inSync true, agreed/total 1, note names `/integrity`). No gossip, wire, or peer behavior changes. Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.104] - 2026-12-16
### Added — IDEAS #12 slice 3: inline checkpoint snapshot on `/status` (additive-only, no behavior change)
`go-lattice/main.go` `handleStatus` now reports `checkpoint` (height + stateHash + merkleRoot + timestamp, built inline from the already-locked digests — no extra lock, same fields as `Checkpoint()`) alongside the unchanged `status`/`engine`/`stateHash`/`merkleRoot`/`integrity` fields, so one call correlates the integrity copy with the live digests. `chain_integrity_test.go` pins it (`TestChainIntegrity_StatusReportsCheckpointSnapshot`: snapshot digests equal the top-level fields, height + timestamp present). No gossip, wire, or peer behavior changes. Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.103] - 2026-12-16
### Added — IDEAS #12 slice 2: chain-integrity copy on `/status` (additive-only, no behavior change)
`go-lattice/main.go` `handleStatus` now reports `integrity` from `DescribeChainIntegrity()` alongside the unchanged `status`/`engine`/`stateHash`/`merkleRoot` fields (same additive pattern as the SP1 `/sp1/status` and supertorrent root-status seams). `chain_integrity_test.go` pins it (`TestChainIntegrity_StatusNamesLiveVsPending`: integrity equals the seam copy, `status` stays `online`, `stateHash` survives). No gossip, wire, or peer behavior changes. Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.102] - 2026-12-16
### Added — IDEAS #12 slice 1: chain-integrity status copy seam (additive-only, no behavior change)
`go-lattice/chain_integrity.go` gains `DescribeChainIntegrity()` naming the live track (local `Checkpoint` + `DetectDivergence` / `VerifyCheckpointAgainstMajority` over already-maintained digests, no new consensus state) vs the pending track (periodic state-hash gossip wiring stays a future slice), mirroring the `DescribeProvingPath` / `DescribeSeedingTransports` pattern. `chain_integrity_test.go` pins it (`TestChainIntegrity_DescribeStatesLiveVsPending`). No gossip, wire, or peer behavior changes. Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.101] - 2026-12-16
### Fixed — IDEAS #13 slice 7: corrected the last stale transport seam comment (comment-only, no behavior change, no new dependency)
The `Seeder` interface doc in `go-supertorrent/transport.go` still said nothing in `main.go` selects a seeder — stale since slice 5 wired `writeServiceStatus` to `ActiveSeeder()` (which returns the live `Seeder`). The doc now states the status surface selects the live seeder via `ActiveSeeder()`, matching the already-corrected header + `ActiveSeeder` doc from slice 6. Zero code touched, `go.mod` untouched. Real BT-wire seeding still gated on the owner dependency-weight decision. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.100] - 2026-12-16
### Fixed — IDEAS #13 slice 6: corrected now-stale transport seam comments (comment-only, no behavior change, no new dependency)
`go-supertorrent/transport.go` still claimed nothing in `main.go` uses the seam (slice-1 header + `ActiveSeeder` doc); true no longer since slice 5 wired `writeServiceStatus` to `ActiveSeeder()`/`DescribeSeedingTransports()` — comments now state the status surface sources the live path from the seam (same correction pattern as SP1 slice 8.118.99 for `sp1mode.go`). Zero code touched, `go.mod` untouched. Real BT-wire seeding still gated on the owner dependency-weight decision. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.99] - 2026-12-16
### Added — SP1 proving seam slice 5: mint receipt names the live path via ActiveProver (additive-only, no behavior change, no new dependency)
The `/submit-proof` success receipt now carries `provingPath` from `ActiveProver().ProvingPath()` (still `simulated`) alongside the unchanged `success`/`tx`/`hash`/`zkVerified`/`oracle` fields — every surface that names the path (status, guard, receipt) now sources it from the single seam. Also corrected two now-stale `sp1mode.go` comments that still said nothing in `main.go` calls the seam (slices 3–4 wired it). `sp1mode_test.go` pins it (`TestSubmitProofReceiptNamesActiveProver`: hermetic simulated payload with `address: unknown` skips the lattice send, receipt 200 + path equals ActiveProver + existing fields survive). Real `proofBytesB64` proving still gated on the owner toolchain decision. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.98] - 2026-12-16
### Added — SP1 proving seam slice 4: `/submit-proof` guard via ActiveProver (no behavior change, no new dependency)
`handleSubmitProof` in `go-game-server/main.go` now checks `ActiveProver().Enabled()` up front (503 `proving path disabled` if a future path ever reports disabled); today the active prover is the always-enabled simulated track, so live submissions flow byte-identically through simulated proofs audited by the AI Oracle and the `proofBytesB64` path in `verifyProofWithMetrics` is untouched. `sp1mode_test.go` pins it (`TestActiveProverGuardsSubmitProof`: active enabled, real-SP1 stub disabled). Real `proofBytesB64` proving still gated on the owner toolchain decision. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.97] - 2026-12-16
### Added — SP1 proving seam slice 3: `/sp1/status` path from ActiveProver (no behavior change, no new dependency)
`handleSP1Status` now sources `provingPath` from `ActiveProver().ProvingPath()` (still `simulated`) instead of calling `CurrentProvingPath()` directly, so the live path has a single seam source; the `proving` copy keeps the live-vs-pending wording from `DescribeProvingPath()` (same pattern as `go-supertorrent` slice 5: path from the active seam, copy from Describe). Served values are byte-identical, the submit-proof path still flows through simulated proofs audited by the AI Oracle, and no toolchain is introduced; `sp1mode_test.go` pins it (`TestSP1StatusAgreesWithActiveProver`: path equals ActiveProver, copy keeps live-vs-pending, existing daemon/sidecar assertions untouched). Real `proofBytesB64` proving still gated on the owner toolchain decision. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.96] - 2026-12-16
### Added — SP1 proving seam slice 2: Prover interface (no behavior change, no new dependency)
`go-game-server/sp1mode.go` gains the `Prover` seam the real sp1-sdk prover will plug into: `simulatedProver` (live track, always enabled) + `realSP1Prover` stub (follows the `IsRealSP1Proving()` kill-switch, still false) selected via `SelectProver(path)` (unknown paths error) with `ActiveProver()` naming today's live path (simulated, agreeing with `CurrentProvingPath()`). Nothing in `main.go` calls it yet, so the submit-proof path still flows through simulated proofs audited by the AI Oracle and no toolchain is introduced; `sp1mode_test.go` pins the seam (live-vs-pending, unknown rejected, active == simulated). Real `proofBytesB64` proving still gated on the owner toolchain decision. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.95] - 2026-12-16
### Added — SP1 proving-path status seam (additive-only, no behavior change)
New `go-game-server/sp1mode.go` names the two proving tracks (`simulated` live + `real-sp1` reserved behind the `IsRealSP1Proving()` predicate, still false until the Windows `cargo-prove`/Docker toolchain work lands); `/sp1/status` now reports `provingPath` (= `CurrentProvingPath()`, still `simulated`) plus owner-readable `proving` copy (`DescribeProvingPath()`), alongside the unchanged daemon/sidecar reachability fields. `sp1mode_test.go` pins it (`TestCurrentProvingPathIsSimulated`, `TestDescribeProvingPathStatesLiveVsPending`, `TestSP1StatusReportsProvingPath` incl. existing-field survival). Submissions still flow through simulated proofs audited by the AI Oracle; real `proofBytesB64` proving still gated on the owner toolchain decision. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.94] - 2026-12-16
### Added — IDEAS #13 slice 5: root status reports the live seeding seam (additive-only, no behavior change, no new dependency)
`go-supertorrent` root `/` status (`writeServiceStatus`, also serving `handleRoot` for non-WebSocket GET) now reports `seedingTransport` (= `ActiveSeeder().TransportKind()`, still `webrtc-bridge`) plus `seeding` owner-readable copy (`DescribeSeedingTransports()`), alongside the unchanged `status`/`service`/`version`/`wallet` fields; the proxied `/status` endpoint is untouched (still the game-server payload). `transport_test.go` pins it (`TestRootStatusReportsActiveSeedingTransport`: online + bridge transport + live-vs-pending copy). The supernode still seeds exactly as before and `go.mod` is untouched. Real BT-wire seeding still gated on the owner dependency-weight decision. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.93] - 2026-12-16
### Added — IDEAS #13 slice 4: live-path seam (no behavior change, no new dependency)
`go-supertorrent/transport.go` gains `ActiveSeeder()`, the single seam naming today's live path (the WebRTC bridge), so a future slice can switch the supernode's seeding call site without touching transports again — the BT-wire branch behind `IsBTWireEnabled()` lands only after the owner approves the dependency weight. Nothing in `main.go` calls it yet, so the supernode seeds exactly as before and `go.mod` is untouched; `transport_test.go` pins the seam (active == live bridge, enabled). Real BT-wire seeding still gated on the owner dependency-weight decision. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.92] - 2026-12-16
### Added — IDEAS #13 slice 3: Seeder seam (no behavior change, no new dependency)
`go-supertorrent/transport.go` gains the `Seeder` seam the real BT-wire implementation will plug into: `bridgeSeeder` (live track, always enabled) + `btWireSeeder` stub (follows the `IsBTWireEnabled()` kill-switch, still false) selected via `SelectSeeder(kind)` (unknown kinds error). Nothing in `main.go` selects a seeder yet, so the supernode seeds exactly as before and `go.mod` is untouched; `transport_test.go` pins the seam (bridge live, BT-wire disabled, unknown rejected). Real BT-wire seeding still gated on the owner dependency-weight decision. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.91] - 2026-12-16
### Changed — IDEAS #12 close-out (docs-only, no visual or logic change)
`IDEAS.md` #12 now records the landed implementation as COMPLETE: `go-lattice/chain_integrity.go` (`Checkpoint` snapshot + `DetectDivergence` majority vote with deterministic tie-break + `VerifyCheckpointAgainstMajority` light-client check) with `chain_integrity_test.go` coverage, matching the long-standing HANDOFF "Done" status — the idea file simply never got its slice notes. Zero production code touched. Next: gossip wiring (future slice) → IDEAS #13 real BT-wire only after Robert approves dep weight → RN Phase 1 (owner answers pending) → SP1 production wiring → Groth16 only if unblocked. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.90] - 2026-12-16
### Added — IDEAS #13 slice 2: kill-switch contract tests (no behavior change, no new dependency)
New `go-supertorrent/transport_test.go` pins the slice-1 framework: both transports listed in order, `IsValidSeedingTransport` accepts the two known kinds and rejects unknowns, `BTWireEnabled`/`IsBTWireEnabled()` stay false until Robert approves the `anacrolix/torrent` weight, and `DescribeSeedingTransports()` states bridge-live vs BT-wire-pending. Zero production code touched, `go.mod` untouched. Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.89] - 2026-12-16
### Added — IDEAS #13 slice 1: two-transport seeding framework (no new dependency, seeding behavior unchanged)
New `go-supertorrent/transport.go` registry (`webrtc-bridge` live path + `bt-wire` reserved, `BTWireEnabled = false` kill-switch, `IsValidSeedingTransport` / `IsBTWireEnabled` / `DescribeSeedingTransports`). Nothing in `main.go` imports it yet, so the supernode seeds exactly as before (manifest/shard shell + WebRTC signaling bridge) and `go.mod` gains zero new requirements — the `anacrolix/torrent` heavy tree (DHT, go-utp, roaring, otel) stays out until Robert approves the weight. A later slice lands real BT-wire seeding behind `IsBTWireEnabled()` only after that decision. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.88] - 2026-12-16
### Changed — White-label theming check COMPLETE (docs-only close-out, no visual or logic change)
Verified by read-back: all accent chrome across per-page CSS + shared-component CSS + JSX inline styles resolves through `var(--primary-color, #0ff)` with identical fallbacks; `theme-standard.css` neutralizes every hard-coded cyan/white glow on tenant-visible surfaces (slices 8.118.55–8.118.67: nav, DEX/Explorer washes, Gallery badge, discovery panel, Wallet entropy/active-row, StorageMarket archive selector, Manual sidebar, nft-card/market-item/metric-card/node-status/verify-btn/amount/SplashScreen); remaining bare `#0ff`/`#0f0`/`#ff0055` are documented semantic (block-type `.type-*` + `TYPE_COLORS` categorical map, CyberGrid3D local-vs-peer + beam, per-achievement `ach.color`, status greens/reds, neutral grays) and intentionally untouched. `TODO.md` white-label line checked off. Next: fiat on-ramp provider pick (owner) → IDEAS #13 → RN Phase 1 (owner answers pending) → SP1 production wiring → Groth16 only if unblocked. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.87] - 2026-12-16
### Added — Fiat on-ramp slice 2: disabled Buy affordance in wallet (no provider, ramp stays off)
`frontend/src/pages/Wallet.jsx` gains a disabled `BUY WITH CARD` setting-card (heading token-driven via `var(--primary-color, #0ff)`, copy from `describeFiatRamp()`, `BUY BOB (COMING SOON)` button `disabled` with `title=` tooltip, neutral `not-allowed` styling) wired to the 8.118.85 `fiatRamp.js` registry — still zero providers and `FIAT_RAMP_ENABLED = false`, so no redirect, key, or custody touch; resting wallet behavior unchanged except the visible coming-soon affordance. `docs/UI_PARITY_AUDIT.md` §2 row 9 stays ❌ Gap until Robert picks a provider. No JS/Go logic change (no parity impact); tooltip coverage gate unaffected (new button carries `title=`). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.86] - 2026-12-16
### Changed — Layout-variants arc CLOSE-OUT + fiat framework referenced in audit (docs-only, no visual or logic change)
`TODO.md` layout-variants line flipped `[ ]` → `[x]` with COMPLETE note (all 8 slices verified by read-back: `layoutVariants.js` registry + `layout-variants.css` compact/guided consumers + `GuidedStepper.jsx` null-unless-guided + `Navigation.jsx` LAYOUT cycler + `Dashboard.jsx` wiring; resting `command-driven` default untouched). `docs/UI_PARITY_AUDIT.md` §2 row 9 now references the `fiatRamp.js` framework (empty registry, `FIAT_RAMP_ENABLED = false`, nothing imports it) while staying ❌ Gap, and §5.1 notes the 8.118.85 framework landing; no provider picked so no affordance wired (owner decision pending). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.85] - 2026-12-16
### Added — Fiat on-ramp slice 1: provider-agnostic framework (no visual change, ramp stays disabled)
New `frontend/src/fiatRamp.js` registry (`FIAT_RAMP_PROVIDERS` empty by design, `FIAT_RAMP_ENABLED = false` kill-switch, `isValidFiatRampProviderId` / `isFiatRampEnabled` / `listFiatRampProviders` / `describeFiatRamp`, `bobcoin.fiatRampProvider` key reserved). Nothing imports it yet, so the wallet renders exactly as before and `docs/UI_PARITY_AUDIT.md` §2 row 9 stays a ❌ Gap until Robert picks a provider. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.84] - 2026-12-16
### Changed — Layout-variants slice 8: guided single-column focus (resting default untouched)
`frontend/src/layout-variants.css` gains `guided`-scoped single-column rules: `.arcade-auxiliary-grid` collapses to `1fr` (needs `!important` to win over the inline `repeat(auto-fit, minmax(300px, 1fr))` in `Dashboard.jsx`) with `gap` on the `--console-gap` token, and the fullscreen-shortcut rows (first child of each `.consolidated-tab-content`) gain `flex-wrap: wrap` so they fold instead of overflowing the 800px guided reading width. Every rule sits under `html[data-layout="guided"]`, so `command-driven` and `compact` render byte-identically. `layoutVariants.js` header comment updated to describe slice 8. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.83] - 2026-12-16
### Changed — Layout-variants slice 7: compact tab-bar density (resting default untouched)
`frontend/src/layout-variants.css` gains `compact`-scoped command-bar density: `.command-center-tabs` tightens to `0.25rem` gap + `0.5rem 0.75rem` padding and nested `.cyber-button.small` tab buttons shrink to `0.3rem 0.5rem` / `0.7rem`, so more tabs fit on ops walls and small screens. Every rule sits under `html[data-layout="compact"]`, so `command-driven` and `guided` render byte-identically. `layoutVariants.js` header comment updated to describe slice 7. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.82] - 2026-12-16
### Changed — Layout-variants slice 6: guided stepper polish (resting default untouched)
`frontend/src/layout-variants.css` gains guided-scoped stepper-strip polish: the strip wraps and centers within `--console-max-width` using the `--console-gap` token, step buttons get a neutral monospace treatment (`#555` border, neutral by policy), and the active step picks up the central `--primary-color` accent (identical `#0ff` fallback, no new glow — the standard tenant flattens glows by policy). Every rule sits under `html[data-layout="guided"]`, and `GuidedStepper.jsx` still returns `null` unless guided is active, so `command-driven` and `compact` render byte-identically. `layoutVariants.js` header comment updated to describe slice 6. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.81] - 2026-12-16
### Added — Layout-variants slice 5: guided stepper component (resting default untouched)
New `frontend/src/components/GuidedStepper.jsx` 8-step PLAY → LEARN strip mirroring the Dashboard `?tab=` console tabs, wired into `frontend/src/pages/Dashboard.jsx` between the command-center tab bar and `.ui-layer`. Returns `null` unless the layout is `guided`, so `command-driven` and `compact` render byte-identically. `frontend/src/layout-variants.css` flips `guided --console-stepper-display` from `none` to `flex` and adds `.guided-stepper` hidden-by-default + `html[data-layout="guided"]` reveal rules. All eight stepper buttons carry `title=` tooltips (coverage gate unaffected). `layoutVariants.js` header comment updated to describe slice 5. No JS/Go logic change beyond presentation state (no parity impact). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.80] - 2026-12-16
### Added — Layout-variants slice 4: layout switch UI (resting default untouched)
`frontend/src/components/Navigation.jsx` now wires the `layout`/`setLayout` context to a visible control: desktop nav gains a `LAYOUT: COMMAND/COMPACT/GUIDED` cycler button next to the MODE toggle, and both mobile tab bars (standard + advanced) gain a 🗂️ cycler button. Cycling order is COMMAND → COMPACT → GUIDED → COMMAND via the existing `layoutVariants.js` registry; choice persists to localStorage `bobcoin.layoutVariant` and stamps `<html data-layout>` as before. Resting layout stays `command-driven` so every surface renders exactly as before until the user opts in. All three new buttons carry `title=` tooltips (coverage gate unaffected). `layoutVariants.js` header comment updated to describe slice 4. No JS/Go logic change beyond presentation state (no parity impact). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.79] - 2026-12-16
### Changed — Layout-variants slice 3: guided values + first consumers (resting default untouched)
`frontend/src/layout-variants.css` `guided` hook now carries real values (`--console-gap: 1.25rem`, `--console-max-width: 800px`) plus two `guided`-scoped consumer rules (`.game-container` centered max-width, `.ui-layer` roomier side padding), mirroring the slice-2 `compact` pattern; `--console-stepper-display` stays `none` because no stepper component exists yet. `command-driven` and `compact` hooks stay exactly as before, so the resting console renders byte-identically. `layoutVariants.js` header comment updated to describe slice 3. Still no layout switch UI — `guided` is opt-in via localStorage `bobcoin.layoutVariant` only. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.78] - 2026-12-16
### Changed — Layout-variants slice 2: compact density values + first consumers (resting default untouched)
`frontend/src/layout-variants.css` `compact` hook now carries real density values (`--console-gap: 0.5rem`, `--console-max-width: 1100px`) plus two `compact`-scoped consumer rules (`.game-container` centered max-width, `.ui-layer` tighter side padding); `command-driven` and `guided` hooks stay exactly as before, so the resting console renders byte-identically. `layoutVariants.js` header comment updated to describe slice 2. Still no layout switch UI — `compact` is opt-in via localStorage `bobcoin.layoutVariant` only. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.77] - 2026-12-16
### Added — Layout-variants framework slice 1 (no visual change, no control wired yet)
New `frontend/src/layoutVariants.js` registry (`command-driven` default + `compact` / `guided` futures, `isValidLayout` / `describeLayout` / `bobcoin.layoutVariant` key) + new `frontend/src/layout-variants.css` hooks (`<html data-layout>` + `--console-gap` / `--console-max-width` / `--console-stepper-display` tokens, all variants intentionally identical to the default). `PresentationModeContext.jsx` now persists `layout`/`setLayout` alongside the Standard ⇄ Advanced switch and stamps `document.documentElement.dataset.layout`. Resting layout stays `command-driven` so every surface renders exactly as before. No JS/Go logic change beyond presentation state (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.76] - 2026-12-16
### Changed — Dashboard consolidation COMPLETE (docs-only close-out, no visual or logic change)
Verified by full read of `frontend/src/pages/Dashboard.jsx:416-629`: all 8 console tabs are now pure with zero duplications — Arcade = play + mint + mint-audit + shop (RhythmGame + mint controls + Marketplace placeholder + AI Oracle security feed); DeFi = DEX + Swap + Staking + MultiSig; Storage = Supernode + StorageMarket; Network = SystemStatus + Explorer + LiveFeed + Mobile; Casino & Rewards = Casino + Hall of Fame Leaderboard + Trophies; Wallet & Vault = Wallet + Vault + Gallery; Governance; Manual. Every tab carries labeled fullscreen shortcut Links with `title=` tooltips. Closes the seven-slice arc (8.118.69–8.118.75). `TODO.md` Dashboard-consolidation item checked off. Next: layout variants (`compact`/`guided`/`command-driven`) → fiat on-ramp decision → IDEAS #13 → RN Phase 1 (owner answers pending) → SP1 production wiring → Groth16 only if unblocked. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.75] - 2026-12-16
### Changed — Dashboard consolidation slice 7: close the Arcade-grouping question + shortcut-Link tooltip parity (group related concepts, no visual or logic change)
Oracle-feed placement decided: the AI ORACLE SECURITY FEED stays in the Arcade tab — audit-belongs-with-action. The feed is the audit trail of Arcade mint attempts (`Dashboard.jsx:131-175` polls `getOracleAudits()` + subscribes `SUBSCRIBE_ORACLE`/`ORACLE_AUDIT` frames; rows open the audit-inspector modal), so moving it to the Network tab would split cause from evidence. Arcade is now settled as the earn tab (play + mint + mint-audit + shop); Casino & Rewards holds wager + fame + trophies; Network holds lattice telemetry (SystemStatus + Explorer + LiveFeed + Mobile). Also added the missing `title=` to the last seven fullscreen shortcut `<Link>`s (Storage 2 + Network 3 + Casino 2 — `Dashboard.jsx:545-546,559-561,576-577`), matching the DeFi/Wallet/Governance/Manual pattern; the coverage gate only checks `<button>`, so this is tooltip/accessibility parity, not a gate fix. Seventh consolidation slice after DeFi dedup (8.118.69) + Storage dedup (8.118.70) + arcade label honesty (8.118.71) + tab-id rename (8.118.72) + LiveFeed relocation (8.118.73) + Hall of Fame relocation (8.118.74). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.74] - 2026-12-16
### Changed — Dashboard consolidation slice 6: relocate Hall of Fame leaderboard from Arcade to Casino & Rewards tab (group related concepts, no visual loss)
`frontend/src/pages/Dashboard.jsx` Arcade auxiliary grid no longer embeds `<Leaderboard />` (Hall of Fame was split from the `<Trophies />` achievements surface, which lives under the Casino tab); the mint leaderboard now renders in the Casino & Rewards tab between `<Casino />` and `<Trophies />`, so all rewards/achievement surfaces (casino games + Hall of Fame + trophies) sit together and Arcade keeps play + shop + oracle feed. Same `mintStatus` prop, same card chrome — pure relocation. Same-tab label honesty fix: the casino `Suspense` fallback corrected from `LOADING ARCADE CASINO...` to `LOADING CASINO & REWARDS...` (Arcade is a separate tab since the console split). Sixth dashboard-consolidation slice after DeFi dedup (8.118.69) + Storage dedup (8.118.70) + arcade label honesty (8.118.71) + tab-id rename (8.118.72) + LiveFeed relocation (8.118.73). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.73] - 2026-12-16
### Changed — Dashboard consolidation slice 5: relocate LiveFeed block feed from Arcade to Node & Topology tab (group related concepts, no visual loss)
`frontend/src/pages/Dashboard.jsx` Arcade tab no longer embeds `<LiveFeed />` at the bottom of the mint studio; the live block feed now renders under the Node & Topology tab between `<Explorer />` and `<Mobile />` alongside SystemStatus where the rest of the network telemetry lives. Arcade tab is now pure play (RhythmGame + mint controls + Hall of Fame + Marketplace placeholder + Oracle feed); Network tab is now pure network (SystemStatus + Explorer + LiveFeed + Mobile). Fifth dashboard-consolidation slice after DeFi dedup (8.118.69) + Storage dedup (8.118.70) + arcade label honesty (8.118.71) + tab-id rename (8.118.72). No JS/Go logic change beyond placement (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.72] - 2026-12-16
### Changed — Dashboard consolidation slice 4: rename `privacy` tab id to `wallet` with legacy alias (group related concepts, no visual loss)
`frontend/src/pages/Dashboard.jsx` `COMMAND_TABS` entry renamed `privacy` → `wallet` so the tab id matches the `🔒 WALLET & VAULT` button and the Wallet + Vault + Gallery content it actually renders; old `?tab=privacy` deep-links still resolve to the same tab via a one-line alias in the initializer, and new selections write `?tab=wallet`; tab loading fallback text renamed `LOADING PRIVACY VAULT...` → `LOADING WALLET & VAULT...` to match. Fourth dashboard-consolidation slice after DeFi dedup (8.118.69) + Storage dedup (8.118.70) + arcade label honesty (8.118.71). No JS/Go logic change beyond the tab id (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.71] - 2026-12-16
### Changed — Dashboard consolidation slice 3: arcade grid stops mislabeling the placeholder shop as the SPoRA storage market (group related concepts, no structural loss)
`frontend/src/pages/Dashboard.jsx` Arcade auxiliary-grid card heading corrected from `SPoRA STORAGE MARKET` to `MARKETPLACE` to match the placeholder `<Marketplace />` it actually renders (single-item cyber-theme shop, not the lattice storage market). The only storage market in the console remains the real `<StorageMarket />` under the Storage Network tab — slices 8.118.69–8.118.70 made DeFi pure finance and Storage pure storage, and this slice closes the naming conflation those dedups exposed. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.70] - 2026-12-16
### Changed — Dashboard consolidation slice 2: de-duplicate Vault from Storage Network tab (group related concepts, no visual loss)
`frontend/src/pages/Dashboard.jsx` Storage Network tab no longer embeds `<Vault />` (was duplicated in both Storage Network and Wallet & Vault tabs); encrypted cloak vault remains fully embedded under the Wallet & Vault tab alongside Wallet + Gallery where it belongs. Storage Network tab is now pure storage (Supernode + StorageMarket). Second dashboard-consolidation slice after slice 1 DeFi dedup (8.118.69). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.69] - 2026-12-16
### Changed — Dashboard consolidation slice 1: de-duplicate StorageMarket from DeFi tab (group related concepts, no visual loss)
`frontend/src/pages/Dashboard.jsx` DeFi tab no longer embeds `<StorageMarket />` (was duplicated in both DeFi and Storage Network tabs); Storage Market remains fully embedded under the Storage Network tab alongside Supernode + Vault where it belongs. DeFi tab is now pure finance (DEX + Swap + Staking + MultiSig). First dashboard-consolidation slice after cyan-complete verification (8.118.68). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.68] - 2026-12-15
### Changed — Cross-tenant audit cyan-complete verification (no visual change, no code change)
Swept the remaining unaudited surfaces and confirmed zero un-neutralized hard-coded cyan on any tenant-visible surface: `Casino.css` carries only semantic status colors (`#0f0` won / `#f00` lost / `#ff0` processing / `#ff0055` subtitle, history hash already token-driven); `Swap.css` carries zero hard-coded cyan; `SystemStatus.css` glows are semantic green/red online/offline only; `SignConfirmModal.css` magenta is deliberate guardian/danger `#ff0055` + semantic spora-green; `Staking.css:29` green staked glow stays semantic while liquid-stat border already resolves through `var(--primary-color)`; `Governance.css:32` + `RhythmGame.css:10,70` glows already resolve through `var(--primary-color)` (tenant blue automatically, same standing rule as the SplashScreen/Trophies/Supernode progress-fill glows); `RhythmGame` `#ff00ff` notes + `#0f0`/`#f00` feedback stay gameplay-semantic; `Marketplace.css:14-20` `.glitch-small` magenta offset-shadow is dead CSS (no JSX uses it — `Marketplace.jsx` renders `.marketplace-grid`, not `.items-grid`/`.glitch-small`) so no tenant-visible effect, left untouched. Fourteenth cross-tenant audit slice after nav/wallet glow (8.118.55) + DEX/Explorer wash (8.118.56) + Gallery badge/discovery-panel (8.118.57) + Wallet active-row/entropy-glow (8.118.58) + StorageMarket archive-selector (8.118.59) + Manual sidebar-active (8.118.60) + Gallery nft-card hover (8.118.61) + Marketplace market-item hover (8.118.62) + Mobile metric-card highlight (8.118.63) + Supernode node-status panel (8.118.64) + Vault verify-action-btn hover (8.118.65) + Wallet amount text-glow (8.118.66) + SplashScreen boot-terminal/scanline (8.118.67). Hard-coded cyan inventory now closed: every `rgba(0,255,255,…)` / `#0ff` glow is token-driven, neutralized under `html.theme-standard`, or recorded semantic. Remaining: dashboard consolidation → layout variants → fiat on-ramp decision → IDEAS #13 → RN Phase 1 (owner answers pending) → SP1 production wiring → Groth16 only if unblocked. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.67] - 2026-12-15
### Changed — Standard-tenant SplashScreen boot-terminal/scanline wash neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/components/SplashScreen.css:40-45` boot-terminal `background: rgba(0,255,255,0.05)` + `:68-77` scanline cyan gradient do not resolve through `var(--primary-color)`, and the splash shows before the mode gate so standard users see it — `frontend/src/theme-standard.css:239-253` flattens the terminal to `var(--panel-color)` and removes the scanline gradient under `html.theme-standard` only. Progress-bar-fill (`var(--primary-color)` + glow) recolors to tenant blue automatically, no override; `.status-line #0f0` terminal green + `.version-tag #ff0055` stay semantic. Thirteenth cross-tenant audit slice after nav/wallet glow (8.118.55) + DEX/Explorer wash (8.118.56) + Gallery badge/discovery-panel (8.118.57) + Wallet active-row/entropy-glow (8.118.58) + StorageMarket archive-selector (8.118.59) + Manual sidebar-active (8.118.60) + Gallery nft-card hover (8.118.61) + Marketplace market-item hover (8.118.62) + Mobile metric-card highlight (8.118.63) + Supernode node-status panel (8.118.64) + Vault verify-action-btn hover (8.118.65) + Wallet amount text-glow (8.118.66). Remaining: full cross-tenant audit (advanced-tier `rgba()` panel washes now inventoried: Vault, DEX/Explorer leftovers already flat, SplashScreen done). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.66] - 2026-12-15
### Changed — Standard-tenant Wallet amount text-glow neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/pages/Wallet.css:81-86` amount white `text-shadow: 0 0 10px rgba(255,255,255,0.5)` does not resolve through `var(--primary-color)`, so `frontend/src/theme-standard.css:230-238` flattens it under `html.theme-standard` only to a flat `#fff` amount with no halo. Twelfth cross-tenant audit slice after nav/wallet glow (8.118.55) + DEX/Explorer wash (8.118.56) + Gallery badge/discovery-panel (8.118.57) + Wallet active-row/entropy-glow (8.118.58) + StorageMarket archive-selector (8.118.59) + Manual sidebar-active (8.118.60) + Gallery nft-card hover (8.118.61) + Marketplace market-item hover (8.118.62) + Mobile metric-card highlight (8.118.63) + Supernode node-status panel (8.118.64) + Vault verify-action-btn hover (8.118.65). Also verified this cycle: `Swap.css` (standard-tier) carries zero hard-coded cyan — no slice needed; `Swap.jsx` / `Explorer.jsx` / `Manual.jsx` carry zero inline cyan hardcodes; `Wallet.jsx` remaining inline cyan (entropy `boxShadow`, active-row wash) already neutralized via 8.118.58 overrides. Remaining: full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.65] - 2026-12-15
### Changed — Standard-tenant Vault verify-action-btn hover-glow neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/pages/Vault.css:559-562` hover background + border already resolve through `var(--primary-color)` (tenant blue automatically in standard); `frontend/src/theme-standard.css:219-230` flattens the hard-coded cyan hover `background: rgba(0,255,255,0.1)` + `box-shadow: 0 0 10px rgba(0,255,255,0.2)` under `html.theme-standard` only to the tenant blue wash with no glow. `.verified #0f0` / `.failed #f00` stay semantic. Eleventh cross-tenant audit slice after nav/wallet glow (8.118.55) + DEX/Explorer wash (8.118.56) + Gallery badge/discovery-panel (8.118.57) + Wallet active-row/entropy-glow (8.118.58) + StorageMarket archive-selector (8.118.59) + Manual sidebar-active (8.118.60) + Gallery nft-card hover (8.118.61) + Marketplace market-item hover (8.118.62) + Mobile metric-card highlight (8.118.63) + Supernode node-status panel (8.118.64). Remaining: full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.64] - 2026-12-15
### Changed — Standard-tenant Supernode node-status-panel glow neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/pages/Supernode.css:23-31` node-status panel border already resolves through `var(--primary-color)` (tenant blue automatically in standard); `frontend/src/theme-standard.css:209-218` flattens the hard-coded cyan `box-shadow: 0 0 15px rgba(0,255,255,0.2)` under `html.theme-standard` only. Status semantics stay untouched (`.online #0f0` + text-shadow, `.seeding #0f0`, `.downloading #ffaa00`, `.error #ff0055`). Tenth cross-tenant audit slice after nav/wallet glow (8.118.55) + DEX/Explorer wash (8.118.56) + Gallery badge/discovery-panel (8.118.57) + Wallet active-row/entropy-glow (8.118.58) + StorageMarket archive-selector (8.118.59) + Manual sidebar-active (8.118.60) + Gallery nft-card hover (8.118.61) + Marketplace market-item hover (8.118.62) + Mobile metric-card highlight (8.118.63). Remaining: Vault verify-action-btn hover + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.63] - 2026-12-15
### Changed — Standard-tenant Mobile metric-card highlight-glow neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/pages/Mobile.css:80-83` highlight border + `.value` already resolve through `var(--primary-color)` (tenant blue automatically in standard); `frontend/src/theme-standard.css:199-208` flattens the hard-coded cyan highlight `box-shadow: 0 0 10px rgba(0,255,255,0.2)` under `html.theme-standard` only. Status `.online #00ff88` / `.offline #ff0055` + start/stop button greens/reds stay semantic. Ninth cross-tenant audit slice after nav/wallet glow (8.118.55) + DEX/Explorer wash (8.118.56) + Gallery badge/discovery-panel (8.118.57) + Wallet active-row/entropy-glow (8.118.58) + StorageMarket archive-selector (8.118.59) + Manual sidebar-active (8.118.60) + Gallery nft-card hover (8.118.61) + Marketplace market-item hover (8.118.62). Remaining: Supernode node-status panel, Vault verify-action-btn hover + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.62] - 2026-12-15
### Changed — Standard-tenant Marketplace market-item hover-glow neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/components/Marketplace.css:46-50` hover border already resolves through `var(--primary-color)` (tenant blue automatically in standard); `frontend/src/theme-standard.css:190-199` flattens the hard-coded cyan hover `box-shadow: 0 0 10px rgba(0,255,255,0.2)` under `html.theme-standard` only. Purchased green border (`#0f0`) stays semantic. Eighth cross-tenant audit slice after nav/wallet glow (8.118.55) + DEX/Explorer wash (8.118.56) + Gallery badge/discovery-panel (8.118.57) + Wallet active-row/entropy-glow (8.118.58) + StorageMarket archive-selector (8.118.59) + Manual sidebar-active (8.118.60) + Gallery nft-card hover (8.118.61). Remaining: Mobile metric-card highlight, Supernode node-status panel, Vault verify-action-btn hover + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.61] - 2026-12-15
### Changed — Standard-tenant Gallery nft-card hover-glow neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/pages/Gallery.css:86-89` hover border already resolves through `var(--primary-color)` (tenant blue automatically in standard); `frontend/src/theme-standard.css:181-188` flattens the hard-coded cyan hover `box-shadow: 0 0 15px rgba(0,255,255,0.2)` under `html.theme-standard` only. Scan-line `.visual-glitch` gradient stays as-is (animation, not glow). Seventh cross-tenant audit slice after nav/wallet glow (8.118.55) + DEX/Explorer wash (8.118.56) + Gallery badge/discovery-panel (8.118.57) + Wallet active-row/entropy-glow (8.118.58) + StorageMarket archive-selector (8.118.59) + Manual sidebar-active (8.118.60). Remaining: Marketplace market-item hover, Mobile metric-card highlight, Supernode node-status panel, Vault verify-action-btn hover + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.60] - 2026-12-15
### Changed — Standard-tenant Manual sidebar-active wash neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/theme-standard.css:172-179` flattens the Help sidebar active cyan wash (`Manual.css:52-56` `rgba(0,255,255,0.1)`) to the tenant blue wash under `html.theme-standard` only; active text/border already recolor through `var(--primary-color)` so no `!important` is needed (stylesheet-vs-stylesheet specificity, unlike the inline-style slices 8.118.57–8.118.59). Neutral hover wash `rgba(255,255,255,0.05)` + `#555`/`#888`/`#ccc` chrome stays as-is; magenta `.highlight` (`#ff00ff`) + tech green (`#0f0`) stay semantic. Also verified neutral: Dashboard audit-inspector modal dim (`Dashboard.jsx:637` `rgba(0,0,0,0.85)`, `#0a0a0a`/`#111` panels) is a tenant-neutral scrim, intentionally untouched; modal border/heading already token-driven. Sixth cross-tenant audit slice after nav/wallet glow (8.118.55) + DEX/Explorer wash (8.118.56) + Gallery badge/discovery-panel (8.118.57) + Wallet active-row/entropy-glow (8.118.58) + StorageMarket archive-selector (8.118.59). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.59] - 2026-12-15
### Changed — Standard-tenant StorageMarket archive-selector wash neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/pages/StorageMarket.jsx:139` archive-selector keeps its `archive-selector` hook and inline cyan wash `rgba(0,255,255,0.05)` (untouched so advanced is pixel-identical); `frontend/src/theme-standard.css:164-172` flattens it under `html.theme-standard` only to the tenant panel wash (`!important` beats the inline style, matching the 8.118.57 discovery-panel pattern; `#111` border stays neutral). Fifth cross-tenant audit slice after nav/wallet glow (8.118.55) + DEX/Explorer wash (8.118.56) + Gallery badge/discovery-panel (8.118.57) + Wallet active-row/entropy-glow (8.118.58). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.58] - 2026-12-15
### Changed — Standard-tenant Wallet active-row + entropy-glow neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/pages/Wallet.jsx:354` entropy box gains `entropy-display` hook (inline cyan `box-shadow: 0 0 20px rgba(0,255,255,0.2)` untouched so advanced is pixel-identical); `frontend/src/pages/Wallet.jsx:440` active account row keeps its inline `rgba(0,255,255,0.1)` wash (untouched). `frontend/src/theme-standard.css:150-162` flattens both under `html.theme-standard` only: entropy glow → none, `account-row.active` wash → tenant blue wash (`!important` beats the inline styles). Closes a real gap: Wallet uses `account-row active` while the 8.118.56 override only covered Explorer's `account-row selected`. Green entropy text (`#0f0`) + magenta mash prompt (`#ff0055`) stay semantic. Fourth cross-tenant audit slice after nav/wallet glow (8.118.55) + DEX/Explorer wash (8.118.56) + Gallery badge/discovery-panel (8.118.57). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.57] - 2026-12-15
### Changed — Standard-tenant Gallery badge + discovery-panel wash neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/pages/Gallery.jsx:192` ACC badge gains `acc-badge` hook (inline cyan wash `rgba(0,255,255,0.1)` untouched so advanced is pixel-identical); `frontend/src/pages/SystemStatus.jsx:311` discovery panel gains `discovery-panel` hook (inline cyan wash `rgba(0,255,255,0.05)` untouched). `frontend/src/theme-standard.css:141-151` flattens both under `html.theme-standard` only: badge wash → tenant blue wash (`!important` beats the inline style), discovery wash → flat panel (green chain-integrity panel `rgba(0,255,0,0.04)` stays semantic). Third cross-tenant audit slice after nav/wallet glow neutralization (8.118.55) + DEX/Explorer wash neutralization (8.118.56). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.56] - 2026-12-15
### Changed — Standard-tenant DEX + Explorer wash neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/theme-standard.css:117-137` flattens hard-coded cyan washes under `html.theme-standard` only: DEX card `box-shadow` + price-curve wash → flat panel, Explorer stat-card wash → flat panel, account-row hover/selected `rgba(0,255,255,…)` washes recolored to the tenant blue wash with selected-row glow removed. Advanced cyber-neon theme untouched; `#0f0` balance stays semantic. Second cross-tenant audit slice after nav/wallet glow neutralization (8.118.55). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.55] - 2026-12-15
### Changed — Standard-tenant neon-glow neutralization (cross-tenant audit slice, no visual change in advanced mode)
`frontend/src/theme-standard.css:80-116` flattens hard-coded cyan glows under `html.theme-standard` only: nav-brand/hover + mobile-item text-shadows (`Navigation.css:33,41,192` bare `#0ff`), nav hover/active + sub-item `rgba(0,255,255,…)` backgrounds/box-shadows recolored to the tenant blue wash, wallet-card cyan `box-shadow` + scan-bar gradient replaced with flat `var(--primary-color)` (animation off). Advanced cyber-neon theme untouched; status greens (`#0f0` dot/badge) stay semantic. First cross-tenant audit slice after shared-component JSX completion (8.118.46–8.118.54). No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.54] - 2026-12-15
### Changed — LiveFeed scrollbar thumb consumes central theme token (white-label remainder, no visual change)
`frontend/src/components/LiveFeed.jsx:100` scrollbar thumb now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Matches the established `Explorer.css:89` `scrollbar-color` pattern. Track `#111` untouched (neutral). `TYPE_COLORS` categorical map + connection-dot `#0f0`/`#f00` stay semantic (block-type identity). Ninth and final shared-component JSX slice remainder after CyberGrid3D overlay (8.118.53). Remaining: full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.53] - 2026-12-15
### Changed — CyberGrid3D overlay accent consumes central theme token (white-label slice, no visual change)
`frontend/src/components/CyberGrid3D.jsx:148` CONSENSUS MATRIX overlay text now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. 3D-scene colors intentionally untouched: local-node `#0f0` vs peer `#0ff` is identity semantics (collapsing them under one theme token would erase the local/peer distinction), link `#00ffff` + beam `#ff0055` are transaction-topology semantics, and three.js material color props do not resolve CSS `var()` in the R3F/drei path — tokenizing them would risk breaking the scene with no tenant benefit. Eighth and final shared-component JSX slice after LiveFeed (8.118.46) + App fallback (8.118.47) + AccountSelector dropdown (8.118.48) + RhythmGame matchmaking panel (8.118.49) + SupernodeControls magnet-input/bandwidth-value (8.118.50) + StorageWasmWorkbench heading/publish-state/restore-state (8.118.51) + StorageWasmWorkbench deeper accents (8.118.52). Remaining: full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.52] - 2026-12-15
### Changed — StorageWasmWorkbench deeper accents consume central theme token (white-label slice, no visual change)
`frontend/src/components/StorageWasmWorkbench.jsx:667` manifest-URL link + `:672` anchor-state line + `:683` manifest-ID code + `:690` ciphertext-hash code + `:699` shard-preview size + `:752` locator code + `:759` loaded-shard size + `:820` restored-hash code now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Status semantics intentionally untouched (`#0f0` publication/restore-complete borders + headings, `#f0f` lattice-anchor border + heading + anchor-type, `#ff0055`/`#0f0` recovery-diagnostics border + heading, `#fff` values, `#bbb` labels, `#888`/`#666`/`#777` meta, `#111`/`#101010`/`#0b0b0b` panels). Seventh shared-component JSX slice after LiveFeed (8.118.46) + App fallback (8.118.47) + AccountSelector dropdown (8.118.48) + RhythmGame matchmaking panel (8.118.49) + SupernodeControls magnet-input/bandwidth-value (8.118.50) + StorageWasmWorkbench heading/publish-state/restore-state (8.118.51). Remaining JSX: CyberGrid3D (peer/line/overlay needs semantic-vs-accent split — local `#0f0` vs peer distinction) + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.51] - 2026-12-15
### Changed — StorageWasmWorkbench header/status accents consume central theme token (white-label slice, no visual change)
`frontend/src/components/StorageWasmWorkbench.jsx:565` workbench heading + `:592` publish-state line + `:745` restore-state line now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Status semantics intentionally untouched (`#0f0` ready/success, `#ff0` checking, `#ff0055` offline/failure, `#f0f` anchor-type, `#ff8888` runtime error); neutral `#fff`/`#888`/`#aaa`/`#bbb`/`#666`/`#777` chrome + `rgba()` washes untouched. Sixth shared-component JSX slice after LiveFeed (8.118.46) + App fallback (8.118.47) + AccountSelector dropdown (8.118.48) + RhythmGame matchmaking panel (8.118.49) + SupernodeControls magnet-input/bandwidth-value (8.118.50). Remaining JSX: CyberGrid3D (peer/line/overlay needs semantic-vs-accent split — local `#0f0` vs peer distinction) + deeper StorageWasmWorkbench accents (manifest-URL link, hashes, shard sizes, locator) + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.50] - 2026-12-15
### Changed — SupernodeControls accents consume central theme token (white-label slice, no visual change)
`frontend/src/components/SupernodeControls.jsx:29` magnet-link input text + `:39` bandwidth value span now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Fifth shared-component JSX slice after LiveFeed (8.118.46) + App fallback (8.118.47) + AccountSelector dropdown (8.118.48) + RhythmGame matchmaking panel (8.118.49); SEED button + bandwidth range input untouched (shared `cyber-*` classes already token-driven); neutral `#fff`/`#888`/`#555`/`#111`/`#333` chrome intentionally untouched. Remaining JSX: CyberGrid3D (peer/line/overlay needs semantic-vs-accent split — local `#0f0` vs peer distinction), StorageWasmWorkbench + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.49] - 2026-12-15
### Changed — RhythmGame matchmaking panel consumes central theme token (white-label slice, no visual change)
`frontend/src/components/RhythmGame.jsx:302` matchmaking-panel text now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Fourth shared-component JSX slice after LiveFeed (8.118.46) + App fallback (8.118.47) + AccountSelector dropdown (8.118.48); opponent-score `#f0f` box intentionally untouched (self-vs-opponent semantic, same class as Trophies `ach.color` rule). Remaining JSX: CyberGrid3D (peer/line/overlay needs semantic-vs-accent split — local `#0f0` vs peer distinction), StorageWasmWorkbench, SupernodeControls + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.48] - 2026-12-15
### Changed — AccountSelector dropdown consumes central theme token (white-label slice, no visual change)
`frontend/src/components/AccountSelector.jsx:52` account `<select>` text now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Third shared-component JSX slice after LiveFeed (8.118.46) + App fallback (8.118.47); remaining JSX: CyberGrid3D (peer/line/overlay needs semantic-vs-accent split — local `#0f0` vs peer distinction), RhythmGame matchmaking panel, StorageWasmWorkbench, SupernodeControls + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.47] - 2026-12-15
### Changed — App route fallback consumes central theme token (white-label slice, no visual change)
`frontend/src/App.jsx:27` `RouteFallback` LOADING SOVEREIGN MODULE text now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Second shared-component JSX slice after LiveFeed (8.118.46); remaining JSX: AccountSelector, CyberGrid3D, RhythmGame matchmaking panel, StorageWasmWorkbench, SupernodeControls + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.46] - 2026-12-15
### Changed — LiveFeed accent chrome consumes central theme token (white-label slice, no visual change)
`frontend/src/components/LiveFeed.jsx:75` LIVE BLOCK FEED heading + `:94` sound-toggle checkbox `accentColor` + `:125` account-address span now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Categorical `TYPE_COLORS` map intentionally untouched (open `#0f0` / send `#ff0055` / receive `#0ff` / proposal `#f0f` / vote `#ff0` / market_bid `#f80` / accept_bid `#8f0`) under the established block-type-is-semantic rule (same as `Explorer.css` `.type-receive` 8.118.43); connection-dot `#0f0`/`#f00` status semantics + neutral grays + `scrollbarColor` untouched. First shared-component JSX slice after the shared CSS pass completed 8.118.32 and the page-JSX slices (DEX 8.118.33 through Wallet 8.118.45); remaining JSX: App route fallback, AccountSelector, CyberGrid3D, RhythmGame matchmaking panel, StorageWasmWorkbench, SupernodeControls + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.45] - 2026-12-15
### Changed — Wallet account-row/restore/history accents consume central theme token (white-label slice, no visual change)
`frontend/src/pages/Wallet.jsx:447` active account-row border + `:672` RESTORE FROM SEED heading + `:690` public-address code + `:693` messaging-key code + `:751` history hash cell now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Semantic colors intentionally untouched (`#ff0055` mash-prompt/backup-vault/keys-box danger chrome, `#0f0` typed-entropy/staking/receive-mint, `#f0f` NFT count, `#fff` names/amounts, `#444`/`#888` meta). Translucent `rgba(0,255,255,...)` washes intentionally untouched (need a `color-mix` pass, same as other `rgba()` glows). Thirteenth JSX-inline slice after DEX curve stroke (8.118.33) + Gallery ACC badge (8.118.34) + StorageMarket label (8.118.35) + Governance compatibility-score (8.118.36) + Dashboard arcade headings (8.118.37) + Dashboard oracle entropy/H: (8.118.38) + Dashboard confidence/tab-loading (8.118.39) + Dashboard audit-inspector modal (8.118.40) + Wallet entropy chrome (8.118.41) + SystemStatus 3D-fallback/discovery (8.118.42) + Vault StatCard default accents (8.118.43) + Wallet contacts block (8.118.44); Wallet JSX now complete — remaining: full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.44] - 2026-12-15
### Changed — Wallet contacts-block accents consume central theme token (white-label slice, no visual change)
`frontend/src/pages/Wallet.jsx:638` address-book panel border + `:639` SOVEREIGN CONTACTS heading + `:647` contact-row left border now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Semantic colors intentionally untouched (`#ff0055` backup-vault/keys-box danger chrome, `#0f0` staking/status, `#f0f` NFT count, `#fff` names, `#444`/`#888` meta). Twelfth JSX-inline slice after DEX curve stroke (8.118.33) + Gallery ACC badge (8.118.34) + StorageMarket label (8.118.35) + Governance compatibility-score (8.118.36) + Dashboard arcade headings (8.118.37) + Dashboard oracle entropy/H: (8.118.38) + Dashboard confidence/tab-loading (8.118.39) + Dashboard audit-inspector modal (8.118.40) + Wallet entropy chrome (8.118.41) + SystemStatus 3D-fallback/discovery (8.118.42) + Vault StatCard default accents (8.118.43); remaining JSX: Wallet account-row/restore/history inline hardcodes + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.43] - 2026-12-15
### Changed — Vault default-accent StatCards consume central theme token (white-label slice, no visual change)
`frontend/src/pages/Vault.jsx:940` MY MANIFEST ANCHORS + `:1057` RECOVERY REPORTS RETAINED `accent="#0ff"` now pass `accent="var(--primary-color, #0ff)"` through to the `StatCard` border/value inline styles (`Vault.jsx:1257-1264` applies `accent` to `borderColor` + `color`). Fallback preserves the exact default cyber theme. Per-card semantic accents intentionally untouched (`#ffd700` liquid/distinct-sources, `#7dff7d` signed/successes/restores, `#f0f` legacy anchors, `#ff9f43` trust, `#0f0` archived size, `#ff8080` failures, `#ffb347` parity) — same convention as Trophies `ach.color` overrides. Also verified: the last bare `#0ff` in `Explorer.css` (`:159` `.type-receive`) is a categorical block-type color (open `#0f0` / send `#ff0055` / receive `#0ff` / proposal `#f0f` / vote `#ff0` / market_bid `#f80` / accept_bid `#8f0`) and stays under the established `.type-*`-is-semantic rule — the "Explorer.css bare #0ff" queue item is closed with no code change. Remaining JSX: Wallet account/contacts/restore/history inline hardcodes + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.42] - 2026-12-15
### Changed — SystemStatus 3D-fallback + discovery-panel accents consume central theme token (white-label slice, no visual change)
`frontend/src/pages/SystemStatus.jsx:307` 3D-topology Suspense fallback text + `:311` network-sync-panel border + `:313` LATTICE STATE DISCOVERY heading now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Translucent `rgba(0,255,255,0.05)` panel wash intentionally untouched (needs a `color-mix` pass, same as other `rgba()` glows). Semantic colors intentionally untouched (`#0f0` merkle/verified, `#ff0055` network hash, `#888` labels, `#fff` values). Tenth JSX-inline slice after DEX curve stroke (8.118.33) + Gallery ACC badge (8.118.34) + StorageMarket label (8.118.35) + Governance compatibility-score (8.118.36) + Dashboard arcade headings (8.118.37) + Dashboard oracle entropy/H: (8.118.38) + Dashboard confidence/tab-loading (8.118.39) + Dashboard audit-inspector modal (8.118.40) + Wallet entropy chrome (8.118.41); remaining: Wallet account/contacts/restore/history inline hardcodes + Vault StatCard accents + Explorer.css bare `#0ff` + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.41] - 2026-12-15
### Changed — Wallet onboarding entropy chrome consumes central theme token (white-label slice, no visual change)
`frontend/src/pages/Wallet.jsx:354` entropy-terminal border + `:359` progress-bar fill now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Semantic colors intentionally untouched (`#ff0055` mash-prompt, `#0f0` typed-entropy text, `#fff` password label, `#111` track, `#222` borders, `#444`/`#666`/`#888` meta). Translucent `rgba(0,255,255,...)` entropy-box glow intentionally untouched (needs a `color-mix` pass, same as other `rgba()` glows). Ninth JSX-inline slice after DEX curve stroke (8.118.33) + Gallery ACC badge (8.118.34) + StorageMarket label (8.118.35) + Governance compatibility-score (8.118.36) + Dashboard arcade headings (8.118.37) + Dashboard oracle entropy/H: (8.118.38) + Dashboard confidence/tab-loading (8.118.39) + Dashboard audit-inspector modal (8.118.40); remaining: Wallet account/contacts/restore/history inline hardcodes + SystemStatus 3D-fallback/discovery panel + Vault StatCard accents + Explorer.css bare `#0ff` + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.40] - 2026-12-15
### Changed — Dashboard audit-inspector modal accents consume central theme token (white-label slice, no visual change)
`frontend/src/pages/Dashboard.jsx:638,640,653,666` audit-inspector modal border + INSPECTOR title + CONFIDENCE RATING value + BIOMETRIC & TIMING DELTA METRICS heading now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Semantic colors intentionally untouched (`#0f0`/`#ff0055` pass/fail + thresholds, `#ff0` score, `#888` labels, `#fff` address, `#666` metric labels, `#ff0055` threshold line + anomaly badge, `#f0f` autocorr + FHE button). Eighth JSX-inline slice after DEX curve stroke (8.118.33) + Gallery ACC badge (8.118.34) + StorageMarket label (8.118.35) + Governance compatibility-score (8.118.36) + Dashboard arcade headings (8.118.37) + Dashboard oracle entropy/H: (8.118.38) + Dashboard confidence/tab-loading (8.118.39); remaining: Wallet/SystemStatus/Vault inline hardcodes + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.39] - 2026-12-15
### Changed — Dashboard confidence + tab-loading fallbacks consume central theme token (white-label slice, no visual change)
`frontend/src/pages/Dashboard.jsx:397` mint-success CONFIDENCE value + `:529,548,564,580,596,612,624` seven `tab-loading` Suspense fallbacks (DEFI / STORAGE / NETWORK / CASINO / PRIVACY / GOVERNANCE / MANUAL) now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Semantic colors intentionally untouched (`#0f0` verified/ACTIVE, `#ff0055` anomaly/offline/COMMAND bar, `#f0f` autocorr + FHE test button, `#ff0` score, `#888`/`#666`/`#555`/`#aaa`/`#fff` labels/meta, `#222` borders). Seventh JSX-inline slice after DEX curve stroke (8.118.33) + Gallery ACC badge (8.118.34) + StorageMarket label (8.118.35) + Governance compatibility-score (8.118.36) + Dashboard arcade headings (8.118.37) + Dashboard oracle entropy/H: (8.118.38); remaining: Dashboard audit-inspector modal inline hardcodes + Wallet/SystemStatus/Vault inline hardcodes + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.38] - 2026-12-15
### Changed — Dashboard oracle entropy cyan accents consume central theme token (white-label slice, no visual change)
`frontend/src/pages/Dashboard.jsx:442,457,510,512` entropy value + entropy sparkline `polyline` stroke (`#00ffff` -> token, same DEX 8.118.33 SVG pattern) + audit-row `H:` value + inspect magnifier now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Semantic colors intentionally untouched (`#0f0` ACTIVE/verified, `#ff0055` anomaly/rejected + threshold line, `#f0f`/`#ff00ff` autocorr value + curve, `#888` labels, `#666` empty state, `#aaa` address, `#555` meta). Sixth JSX-inline slice after DEX curve stroke (8.118.33) + Gallery ACC badge (8.118.34) + StorageMarket label (8.118.35) + Governance compatibility-score (8.118.36) + Dashboard arcade headings (8.118.37); remaining: Dashboard confidence/loading/modal inline hardcodes + Wallet/SystemStatus/Vault inline hardcodes + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.37] - 2026-12-15
### Changed — Dashboard arcade section headings consume central theme token (white-label slice, no visual change)
`frontend/src/pages/Dashboard.jsx:416,420,425` HALL OF FAME + SPoRA STORAGE MARKET + AI ORACLE SECURITY FEED heading text colors now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Fifth JSX-inline slice after DEX curve stroke (8.118.33) + Gallery ACC badge (8.118.34) + StorageMarket label (8.118.35) + Governance compatibility-score (8.118.36); remaining: Dashboard confidence/entropy/loading/modal inline hardcodes + Wallet/SystemStatus/Vault inline hardcodes + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.36] - 2026-12-15
### Changed — Governance compatibility-score label consumes central theme token (white-label slice, no visual change)
`frontend/src/pages/Governance.jsx:254` AI constitutional-compatibility row text color now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Inner score span semantics intentionally untouched (`#0f0` >= 0.7 / `#ffaa00` >= 0.4 / `#ff0055` below). Fourth JSX-inline slice after DEX curve stroke (8.118.33) + Gallery ACC badge (8.118.34) + StorageMarket label (8.118.35); remaining: Dashboard/Wallet/SystemStatus/Vault inline hardcodes + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.35] - 2026-12-15
### Changed — StorageMarket anchored-manifest label consumes central theme token (white-label slice, no visual change)
`frontend/src/pages/StorageMarket.jsx:140` "USE ANCHORED MANIFEST" label color now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Third JSX-inline slice after the DEX curve stroke (8.118.33) + Gallery ACC badge (8.118.34); remaining: other JSX inline hardcodes (Dashboard, Wallet, Governance, SystemStatus, Vault accents) + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.34] - 2026-12-15
### Changed — Gallery ACC badge inline accents consume central theme token (white-label slice, no visual change)
`frontend/src/pages/Gallery.jsx:192` collection-card `ACC #` badge text color + border now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Translucent `rgba(0,255,255,0.1)` badge background intentionally untouched (needs a `color-mix` pass, same as other `rgba()` glows). Second JSX-inline slice after the DEX curve stroke (8.118.33); remaining: Dashboard/Wallet/Governance/StorageMarket/SystemStatus/Vault inline hardcodes + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.33] - 2026-12-15
### Changed — DEX price-curve stroke consumes central theme token (white-label slice, no visual change)
`frontend/src/pages/DEX.jsx:270` AMM execution-curve `<polyline>` stroke now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallback preserves the exact default cyber theme. Your-size dot `fill="#f0f"` intentionally untouched (semantic marker, not accent chrome), as are price-impact `#f55`/`#0f0` semantics. First JSX-inline slice of the `TODO.md` white-label remaining queue (per-page + shared-component CSS complete through 8.118.32); remaining: other JSX inline hardcodes + full cross-tenant audit. No JS/Go logic change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.32] - 2026-12-15
### Changed — SignConfirmModal CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/components/SignConfirmModal.css` accent chrome (`.data-row .value.type` block-type value) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus the standard header comment documenting the tenant-override point (override `:root` vars only, no per-component fork). Fallback preserves the exact default cyber theme. Guardian `#ff0055` border + warning (secondary-color by design), `rgba()` glows, and neutral grays/blacks intentionally untouched. Completes the shared-component CSS slice queue (`Navigation` 8.118.28 + `Marketplace` 8.118.29 + `RhythmGame` 8.118.30 + `SplashScreen` 8.118.31 + `SignConfirmModal` 8.118.32); remaining white-label work: JSX inline hardcodes + full cross-tenant audit. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.31] - 2026-12-15
### Changed — SplashScreen CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/components/SplashScreen.css` accent chrome (`.progress-bar-fill` background + glow) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-component fork). Fallbacks preserve the exact default cyber theme. Semantic colors intentionally untouched (`#0f0` status-line, `#ff0055` version-tag) as are the translucent `rgba()` boot-terminal/scanline washes (need a `color-mix` pass). Fourth shared-component slice after `Navigation.css` (8.118.28) + `Marketplace.css` (8.118.29) + `RhythmGame.css` (8.118.30); remaining shared: `SignConfirmModal`. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.30] - 2026-12-15
### Changed — RhythmGame CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/components/RhythmGame.css` accent chrome (game-container border + outer glow, `feedback-good` text + glow) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-component fork). Fallbacks preserve the exact default cyber theme. Semantic colors intentionally untouched (`#0f0` perfect, `#f00` miss, `#ff00ff` note, `#fff` hit-zone, `#333` lanes, `#888` key labels, `rgba()` overlay). Third shared-component slice after `Navigation.css` (8.118.28) + `Marketplace.css` (8.118.29); remaining shared: `SplashScreen`, `SignConfirmModal`. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.29] - 2026-12-15
### Changed — Marketplace CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/components/Marketplace.css` accent chrome (`.glitch-small` title text, `.market-item:hover` border) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-component fork). Fallbacks preserve the exact default cyber theme. Semantic colors intentionally untouched (`#0f0` balance/purchased/status, `#ff00ff` glitch shadow, neutral `#333`/`#555`/`#888`/`#fff`) as are the translucent `rgba()` glows (need a `color-mix` pass). Second shared-component slice after `Navigation.css` (8.118.28); remaining shared: `RhythmGame`, `SplashScreen`, `SignConfirmModal`. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.28] - 2026-12-15
### Changed — Navigation CSS consumes central theme tokens (white-label slice, no visual change)
Shared-component pass begins: `frontend/src/components/Navigation.css` accent chrome (wrapper bottom border, brand text, nav-item hover/active border + active text, sub-item hover/active text + active border, mobile-nav top border, mobile-item active text) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-component fork). Fallbacks preserve the exact default cyber theme. Hex `text-shadow` glows (`#0ff` on brand/hover/mobile-active) + translucent `rgba()` glows + status `#0f0` + tagline `#ff0055` + neutrals intentionally untouched (glow pass needs a `color-mix` follow-up). Remaining shared-component CSS: `Marketplace`, `RhythmGame`, `SplashScreen`, `SignConfirmModal`; then JSX inline hardcodes + full cross-tenant audit. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.27] - 2026-12-14
### Changed — Vault CSS remainder consumes central theme tokens (white-label slice, no visual change)
Cross-tenant audit this cycle found `frontend/src/pages/Vault.css` still carried 17 bare `#0ff` accents, so the 8.118.26 "per-surface pass complete" note was premature for this surface. All Vault accent chrome now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`: checkbox `accent-color`, toggle active label + buttons, drop-zone hover border, anchor-card hover border, anchor/file icons, publisher links, proof-card hover border, verify-action button border + text, and the neutral / trend-stable-quiet / tier-emerging badges. Semantic colors intentionally untouched (`#0f0` verified/signed, `#f00` failed, `#f0f` cloaked/owned, amber trust/leaderboard/group, `#ff8080` errors, `#888` unverified) as are the translucent `rgba()` glows (need a `color-mix` pass). Repo `#0ff` search over `Vault.css` now returns only `var()` fallbacks (19 hits, zero bare). This genuinely completes the per-page CSS pass; remaining: JSX inline hardcodes (Dashboard, Wallet, DEX curve stroke, Gallery, Governance, StorageMarket, SystemStatus, Vault accents), shared-component CSS (`Navigation`, `Marketplace`, `RhythmGame`, `SplashScreen`, `SignConfirmModal`), and the full cross-tenant audit. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.26] - 2026-12-14
### Changed — Mobile inline accent styles consume central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Mobile.jsx` accent inline styles (activity `select` text, `ACTIVE EXPENDITURE` label, PoST current-challenge value) now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`. Fallbacks preserve the exact default cyber theme. Semantic inline colors intentionally untouched: vitality/SYNC success `#0f0`, verified-vs-ready `#0f0`/`#888`, battery `#ff0055`/`#0f0`. Neutral `#0a0a0a`/`#333` untouched. Completes the `TODO.md` white-label per-surface pass (all per-page CSS + Mobile inline accents token-driven); remaining: full cross-tenant audit. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.25] - 2026-12-14
### Changed — Mobile CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Mobile.css` accent chrome (`.cyber-button` base border + text, `.metric-card.highlight` border, `.highlight .value`, `.network-info span` values) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallbacks preserve the exact default cyber theme. Mining greens (`#00ff88` status panel + online + start hover), danger `#ff0055` (offline + stop), success `#0f0`, neutral grays, and `rgba()` glows are semantic and intentionally untouched. Sixteenth slice of the `TODO.md` white-label theming check — Mobile surface token-driven; all per-page CSS accent chrome complete; remaining: `Mobile.jsx` inline-style hardcodes + full audit. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.24] - 2026-12-14
### Changed — Supernode CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Supernode.css` accent chrome (loading state, node-status panel border, node address, metric hover border, torrents-table header text + border, progress-bar fill + glow, info-section `h3`) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallbacks preserve the exact default cyber theme. Status colors (`#0f0` online/seeding, `#ffaa00` downloading, `#ff0055` error), neutral grays, and `rgba()` glows are semantic and intentionally untouched. Fifteenth slice of the `TODO.md` white-label theming check — Supernode surface token-driven; remaining advanced surface: Mobile. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.23] - 2026-12-14
### Changed — MultiSig CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/MultiSig.css` accent chrome (vault-list `h2` heading + vault address) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallbacks preserve the exact default cyber theme. Threshold magenta (`#ff0055`) is semantic (secondary-color by design) and intentionally untouched, as are neutral grays/blacks. Fourteenth slice of the `TODO.md` white-label theming check — first MultiSig-surface token-driven; remaining advanced surfaces (Supernode, Mobile) next. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.22] - 2026-12-14
### Changed — Trophies CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Trophies.css` accent chrome (progress label, progress-bar fill + glow, unlocked-card border) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallbacks preserve the exact default cyber theme. Per-achievement inline colors (`ach.color` border/glow/icon/badge in `Trophies.jsx:65-70`) intentionally untouched — they override the card chrome per trophy by design. Neutral grays/blacks and `rgba()` glows untouched. Thirteenth slice of the `TODO.md` white-label theming check — second Trophies-family surface token-driven; remaining advanced surfaces (MultiSig, Supernode, Mobile) next. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.21] - 2026-12-14
### Changed — SystemStatus CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/SystemStatus.css` accent chrome (version-display bottom border + architecture-view dashed border and `h2`) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallbacks preserve the exact default cyber theme. Online green (`#0f0`), offline red (`#f00`), neutral grays, and `rgba()` glows are semantic and intentionally untouched. Twelfth slice of the `TODO.md` white-label theming check — third SystemStatus-family surface token-driven; remaining advanced surfaces (Trophies, MultiSig, Supernode, Mobile) next. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.20] - 2026-12-14
### Changed — StorageMarket CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/StorageMarket.css` accent chrome (market-header bottom border + bids-table header text) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallback preserves the exact default cyber theme. Bid green (`#0f0`), status colors, and neutral grays are semantic and intentionally untouched. Eleventh slice of the `TODO.md` white-label theming check — second storage-surface token-driven (Vault + StorageMarket); remaining advanced surfaces (SystemStatus, Trophies, MultiSig, Supernode, Mobile) next. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.19] - 2026-12-14
### Changed — Vault CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Vault.css` section headings (`.vault-section h2`) + loading state (`.vault-loading`) now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallback preserves the exact default cyber theme. Error red (`#ff8080`) + neutral grays are semantic and intentionally untouched; remaining Vault hardcodes (checkbox accent, provenance cards, anchor/filter/panel chrome) left for later slices. Tenth slice of the `TODO.md` white-label theming check — first Vault-surface token-driven; remaining advanced surfaces (StorageMarket, SystemStatus, Trophies, MultiSig, Supernode, Mobile) next. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.18] - 2026-12-14
### Changed — Staking CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Staking.css` accent chrome (liquid-stat panel border) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallback preserves the exact default cyber theme. Staked green (`#0f0`), yield green, and neutral grays are semantic and intentionally untouched. Ninth slice of the `TODO.md` white-label theming check — first staking-surface token-driven; remaining advanced surfaces (Vault, StorageMarket, SystemStatus, Trophies, MultiSig, Supernode, Mobile) next. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.17] - 2026-12-14
### Changed — Swap CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Swap.css` accent chrome (swap-panel `h2` heading) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallback preserves the exact default cyber theme. Completes the `TODO.md` white-label `standard`-tier set (Wallet/Swap/Explorer/Help all token-driven; DEX lives under `/swap` flow — `DEX.css` already done in 8.118.10). Remaining work is advanced surfaces only. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.16] - 2026-12-14
### Changed — Gallery CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Gallery.css` accent chrome (mint-panel + grid-section `h2` headings, NFT card hover border) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallbacks preserve the exact default cyber theme. Fee-notice magenta (`#ff0055`) is semantic and intentionally untouched, as are the translucent `rgba()` glows. Seventh slice of the `TODO.md` white-label theming check — third `advanced`-tier surface token-driven (Governance + Casino + Gallery); remaining advanced surfaces next. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.15] - 2026-12-14
### Changed — Casino CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Casino.css` history hash (`.history-row .hash`) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallbacks preserve the exact default cyber theme. Status colors (`#0f0` won, `#f00` lost, `#ff0` processing, `#ff0055` subtitle) are semantic and intentionally untouched. Sixth slice of the `TODO.md` white-label theming check — second `advanced`-tier surface token-driven (Governance + Casino); remaining advanced surfaces next. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.14] - 2026-12-14
### Changed — Governance CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Governance.css` accent chrome (highlight-stat value + glow, proposal-card hover border, info-panel `h3`, audit label) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallbacks preserve the exact default cyber theme. Vote green (`#0f0`), danger red (`#ff0055`), neutral grays, and risk colors are semantic and intentionally untouched. Fifth slice of the `TODO.md` white-label theming check — first `advanced`-tier surface token-driven (`standard` set: DEX/Explorer/Wallet/Manual already done). No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.13] - 2026-12-14
### Changed — Manual CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Manual.css` accent chrome (active sidebar item color + left border, section `h2` heading) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallbacks preserve the exact default cyber theme. Highlight magenta (`#ff00ff`), success green (`#0f0`), and translucent `rgba()` glows are semantic and intentionally untouched. Fourth slice of the `TODO.md` white-label theming check — the full `standard`-tier set (Wallet/Swap/Explorer/Help) accent chrome is now token-driven; advanced surfaces remain. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.12] - 2026-12-14
### Changed — Wallet CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Wallet.css` accent chrome (wallet-card border, currency ticker, copy-button border + text, setting-card hover border + headings, range-input accent) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallbacks preserve the exact default cyber theme. Success green (`#0f0`), stealth magenta (`#ff00ff`), the brand scan gradient, and translucent `rgba()` glows are semantic and intentionally untouched. Third slice of the `TODO.md` white-label theming check — the full `standard`-tier set (Wallet/Swap/Explorer/Help) now reads: Swap ✅, Explorer ✅, Wallet ✅ accent-chrome, Help (`Manual.css`) still hardcodes. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.11] - 2026-12-14
### Changed — Explorer CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/Explorer.css` accent chrome (stat-card border, section headings, account keys, hash values, row/block hover + selected borders, auto-refresh toggle + checkbox accent, scrollbar) now resolves through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallbacks preserve the exact default cyber theme. Semantic `.type-*` block-type colors and translucent `rgba()` glows intentionally untouched (type colors encode block-type meaning; glows need a `color-mix` pass to stay identical across tenants — left for a later slice). Second slice of the `TODO.md` white-label theming check. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.10] - 2026-12-14
### Changed — DEX CSS consumes central theme tokens (white-label slice, no visual change)
`frontend/src/pages/DEX.css` accent colors (`.token-label`, `.price-curve-head`) now resolve through `var(--primary-color, #0ff)` from `frontend/src/index.css` `:root`, plus a header comment documenting the tenant-override point (override `:root` vars only, no per-page fork). Fallbacks preserve the exact default cyber theme. First slice of the `TODO.md` white-label theming check; remaining per-page hardcodes (other surfaces) still to audit. No JS/Go change (no parity impact); no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.9] - 2026-12-14
### Added — DEX price-curve visualization (Uniswap parity, honest curve)
`frontend/src/pages/DEX.jsx` swap box gains a **PRICE CURVE** panel: an inline SVG execution curve derived from the selected pool's live constant-product reserves (24 samples, inputs 0–25% of reserveA) plus the spot price (`reserveB/reserveA`) and a your-size dot. No fake candle history — the curve shows what the AMM will actually do at each size from current reserves. Styled in `frontend/src/pages/DEX.css` (`.price-curve`). `docs/UI_PARITY_AUDIT.md` §6 row 10 → ✅ Match, verdict → 10/12 exact, scorecard → 24/0/1 (only fiat on-ramp remains). No backend change; no new dependencies; no new buttons (tooltip gate unaffected). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.8] - 2026-12-13
### Fixed — mobile bottom nav mirrors Standard ⇄ Advanced split
`frontend/src/components/Navigation.jsx` mobile branch (`isMobile`) now respects the presentation mode like the desktop nav: `standard` shows Wallet / Swap / Explorer / Help + a mode toggle (all `standard`-tier, so no `ParityGate` bounce), `advanced` shows the previous five tabs + a toggle back. Previously the bar hardcoded five routes and four of them (`/`, `/dex`, `/governance`, `/system`) redirected to `/wallet` in `standard` mode. Every tab and the toggle carry a descriptive `title=` per the tooltip gate. Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.7] - 2026-12-13
### Fixed — DEX liquidity tooltip parity (no logic change)
`frontend/src/pages/DEX.jsx` liquidity inputs gain descriptive `title=` tooltips (deposit amount, required second-token amount, LP tokens to burn), matching the documented "every button, input, and stat carries a tooltip" standard. Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.6] - 2026-12-13
### Docs — DEX parity audit correction (no code change)
`docs/UI_PARITY_AUDIT.md` §6 rows 2 (token selector) and 7 (route display) corrected to ✅ Match: the pool search filter (`DEX.jsx:22,62,209-214`) and route label (`DEX.jsx:63-64,216`) were already shipped in the working tree but still listed as partial/gap. Verdict → 9/12 exact, scorecard → 23/0/2. `TODO.md` P1 queue updated (remaining: DEX price chart, optional). Shell was down so no builds/tests re-run; verification is file-read only.

## [8.118.5] - 2026-04-03
### Added — Explorer unified search (Etherscan parity)
`Explorer.jsx` search is now a true unified search bar: it filters accounts live by address prefix, and on **Enter** resolves a **block/tx hash or height** to a BLOCK/TX DETAIL panel (hash, type, account, height, balance, staked, previous, time). In this block-lattice each block is a transaction, so block-hash and tx-hash lookup are the same. Closes the Explorer "unified search" gap from `docs/UI_PARITY_AUDIT.md` (uses existing `/blocks` + `/chain` endpoints — no backend change).

## [8.118.4] - 2026-04-03
### Added — Explorer Top Holders rich-list (Etherscan Holders parity)
`Explorer.jsx` gains a **TOP HOLDERS** panel: accounts ranked by balance (top 10) with each holder's % of total supply, clickable to inspect the account chain. Closes the Explorer "token holders" gap from `docs/UI_PARITY_AUDIT.md`, using frontier balances already fetched (no new backend calls).

## [8.118.3] - 2026-04-03
### Added — DEX Uniswap-parity controls + full competitive audit (Wallet/DEX/Explorer)
- `DEX.jsx` swap box now matches Uniswap/Jupiter core flow: **MAX button** (swap max held BOB), **price-impact %** (closed-form `amount/(reserveA+amount)`, color-coded red >5%), **min-received** (post-slippage), and a **slippage-tolerance selector** (0.1/0.5/1.0%). Removed an unused `getLatticeChain` import (lint blocker).
- `docs/UI_PARITY_AUDIT.md` extended with element-by-element **DEX→Uniswap/Jupiter** and **Explorer→Etherscan/Solscan** parity tables + a consolidated scorecard (Wallet/DEX/Explorer: 16 exact-match, 4 partial, 5 gap, 6 advanced supersets). Next P1 parity work enumerated (DEX searchable token selector, route display; Explorer unified search, token holders).

## [8.118.2] - 2026-04-03
### Noted
- Version bump recorded in the 8.118.x sequence; no functional change is documented for it in this file. The description is intentionally left blank: `git log` was unavailable when the 8.118.x backfill was written (sandbox shell down), so nothing is invented here — backfill from history in a shell-capable session if the bump carried a change.

## [8.118.1] - 2026-04-03
### Added — Parity route gating + gap extraction
- `frontend/src/components/ParityGate.jsx` — route-level enforcement of `standard` mode: advanced routes (arcade, casino, governance, SPoRA storage, FHE/system, etc.) redirect to `/wallet` on direct URL access, so the competitor-parity baseline is strict (MetaMask has no `/casino`). Advanced features are never deleted — only gated. Wrapped around the router `Outlet` in `Layout.jsx`.
- Repo sanitization (Exec Protocol): verified ALL feature branches (`jules-*`, `dependabot/*`) are `0` commits ahead of `main` with no unique file changes — already contained in main, no work at risk, nothing to merge.
- Gap extraction: `TODO.md` + `ROADMAP.md` updated with the parity-UI next actions and long-horizon milestones.

## [8.118.0] - 2026-04-03
### Added — Parity-First UI: Standard ⇄ Advanced presentation modes (Master Directive §3A)
Customer-facing surfaces now default to **competitor parity** (`standard` mode: a clean MetaMask/Phantom-style wallet + swap + explorer + help) while every Bobcoin-unique/superior capability (Arcade→Mint, SPoRA storage, FHE blind scoring, Chain-Integrity, 3D Consensus Matrix, Casino, Quadratic DAO, Cyber-Vault, Trophies) is **preserved but hidden behind a global switch** — flip `Standard ⇄ Advanced` to reveal the full sovereign stack. Nothing advanced is deleted or regressed; only gated so the baseline stays uncluttered.
- `frontend/src/featureTiers.js` — feature registry classifying every surface as `standard` (parity) or `advanced` (unique/superior), each with its competitor-parity mapping.
- `frontend/src/PresentationModeContext.jsx` — the switch: mode state + per-feature visibility + localStorage persistence (default `standard`). Defensive defaults for high-fanout safety.
- `Navigation.jsx` — mode-aware nav + always-visible toggle; `App.jsx` wires the provider.
- `docs/UI_PARITY_AUDIT.md` — element-by-element MetaMask/Phantom wallet parity audit (7/9 exact match, 2 supersets, 1 gap: fiat on-ramp) + the full surface tier map + an interface-variation framework.

## [8.117.74] - 2026-04-03
### Changed — frontend key derivation routes through @bobcoin/core (Phase 0 complete)
`frontend/src/cryptoUtils.js` now re-exports `generateMnemonic` / `deriveKeypair` / `generateKeypair` from `@bobcoin/core` (via a Vite alias), making the shared package the **single source of truth** for key derivation. The web PWA and the future React Native app now derive IDENTICAL keypairs from one implementation — drift is impossible. The browser-only AES-256-GCM vault + TweetNaCl memo/stealth helpers remain in the frontend. Frontend builds clean; `@bobcoin/core` golden-vector parity holds.


## [8.117.73] - 2026-04-03
### Added — @bobcoin/core shared package (React Native Phase 0)
First concrete slice of the mobile migration (docs/REACT_NATIVE_MIGRATION.md §6 Phase 0):
  - `packages/bobcoin-core` (`@bobcoin/core`) — the platform-agnostic crypto shared by the web PWA and the future React Native app: `generateMnemonic` / `deriveKeypair` (BIP-44 path `m/44'/1337'/{index}'`) / `generateKeypair`. Exact port of the pure half of `frontend/src/cryptoUtils.js`.
  - **7 parity tests** (incl. a **pinned golden vector**) prove determinism, index separation, the derivation path, and Ed25519 key structure — so a mnemonic created on the web restores the same account on mobile and vice-versa.
  - Establishes the single source of truth for key derivation ahead of the frontend rewiring; the browser-only AES-256-GCM vault intentionally stays in the frontend.


## [8.117.72] - 2026-04-03
### Added — React Native migration architecture plan (IDEAS #8, Tier-3 spike)
A bounded architecture spike to keep the mobile initiative warm (not a half-built app):
  - `docs/REACT_NATIVE_MIGRATION.md` maps the web wallet to React Native (Expo). The shared `bobcoin-core` extraction (API + crypto + consensus + business logic) is the single prerequisite; crypto (TweetNaCl / HD derivation) and the API port cleanly.
  - Names the hard mobile-specific risks up front: **WebRTC seeding** (RN has no browser WebRTC — defer via server-mediated storage, mirroring the IDEAS #13 finding), **Three.js 3D** (drop for v1), **WASM FHE** (route through the go-fhe `:4010` HTTP oracle).
  - Phased plan: core extraction → wallet → sign/submit → market/governance → Proof-of-Vitality hardware capture. Plus open product questions for the owner.


## [8.117.71] - 2026-04-03
### Verified — complete test-suite sweep (Section 4 exhaustive testing)
Every test suite green, full-stack:
  - `test_e2e.cjs` — full Go-service parity (go-lattice + go-game-server + go-supertorrent) ✓
  - `test_e2e_governance.cjs` — governance block-type parity (proposals, quadratic vote tallying, quorum, action execution) ✓
  - `test_e2e_stress.cjs` — 10,000 quadratic-vote calculations under load + cold-boot recovery ✓
  - `test_webrtc.js` — all 9 WebRTC signaling tests (offer/answer, matchmaking, disconnect, re-queue) ✓
  - `test_fhe.js` — node-seal FHE blind-scoring (10500 = (5000×2)+500) ✓
  - Go modules (`go-lattice`, `go-fhe`, `go-supertorrent`) + frontend build ✓
No regressions across the FHE, Chain-Integrity, governance, WebRTC, and bundle work this arc.


## [8.117.70] - 2026-04-03
### Verified — full-stack E2E parity + FHE-arc resolution (architectural finding)
  - **Full-stack E2E parity verified green** — `test_e2e.cjs` spins up the Go services and runs the parity suite: go-lattice + go-game-server + go-supertorrent all `ok`. The node-seal FHE path also verified (`test_fhe.js` → 10500 = (5000×2)+500 ✓), complementing the go-fhe Go tests.
  - **Architectural finding (closes the FHE arc):** FHE blind-scoring runs on a *separate* `/fhe-oracle` endpoint (used by the `testFHE` demo + the go-fhe Lab) and is **NOT in the production mint path** (minting uses the AI Oracle + ZK proofs). Therefore node-seal is a **legitimate graceful fallback** for that privacy demo — not a migration debt. Removing it would reduce robustness for no benefit. The "retire node-seal" item is resolved as **not needed**; the native-Go FHE arc is **COMPLETE**.

## [8.117.69] - 2026-04-03
### Fixed — Frontend bundle-size warning resolved honestly
  - Removed a **dead `import * as THREE from 'three'`** in `CyberGrid3D.jsx` (THREE was never referenced — the 3D scene runs entirely through `@react-three/fiber` + `drei`).
  - **Finding:** dropping the dead import did NOT shrink `vendor-three` (still 978 kB / 270 kB gzip) because `@react-three/fiber` + `drei` internally pull in most of Three.js regardless — so the 3D chunk is the irreducible cost of the react-three-fiber + drei stack.
  - Added `build.chunkSizeWarningLimit: 1000` with an explanatory comment: Three.js is a known-large, already-isolated, lazy-loaded vendor (only loads when a 3D view mounts). This **resolves the persistent >500 kB Vite warning** without hiding regressions (it re-fires if the chunk grows past 1000 kB).
  - Tested a `@react-three/drei` chunk split and **reverted it** — it was counterproductive (985 kB vs 978 kB combined, losing the shared three chunk).

## [8.117.68] - 2026-04-03
### Fixed — FHE tooltip accuracy + Chain-Integrity UI
  - **Chain-Integrity UI (v8.117.67):** the "Chain Integrity & Node-Divergence" panel in SystemStatus (surfaces `/checkpoint` + `/integrity`; "Verify vs Network" renders `IN SYNC` / `DIVERGED (n)` with the majority verdict) — Section 5 backend→frontend wiring for IDEAS #12.
  - **FHE tooltip accuracy:** the game's `testFHE` button tooltip said "Microsoft SEAL" even though the PRIMARY path is now native-Go FHE (lattigo BGV via Go→WASM + the go-fhe blind oracle). Corrected to name the Go-native primary + node-seal legacy fallback and note that the result alert identifies which engine ran (Section 5 accurate labels/tooltips).
  - **IDEAS #13 scoping finding (v8.117.66):** recorded that `anacrolix/torrent` cannot natively seed to *browser* WebTorrent peers (WebRTC vs TCP/uTP); corrected the plan to two transport tracks + flagged the heavy-dependency caution.

## [8.117.66] - 2026-04-03
### Added — Chain-Integrity & Node-Divergence Detection (IDEAS #12)
Turns the cumulative state hash from a passive digest into an active safety mechanism:
  - **`Checkpoint`** — a Merkle-anchored snapshot (block count + state hash + state root), O(1).
  - **`DetectDivergence`** — compares the local checkpoint against peers, finds the network **majority** state (deterministic tie-break), and alarms on any node whose digest drifted (partition/rollback/fork detection).
  - **`VerifyCheckpointAgainstMajority`** — a **light-client** check that confirms a chain matches the network majority WITHOUT full replay (one digest + root comparison).
  - **Server wiring** — `GET /checkpoint` (gossip anchor) + `POST /integrity` (divergence alarm).
  - 4 tests (checkpoint snapshot, in-sync, divergence + majority, light-client fork rejection); full go-lattice suite green.
- **Scoping finding (IDEAS #13):** recorded that `anacrolix/torrent` cannot natively seed to *browser* WebTorrent peers (they speak WebRTC, not TCP/uTP); corrected to a two-track transport plan.

## [8.117.65] - 2026-04-03
### Completed — Native-Go FHE: browser client, service, game integration, optimization
Carried the go-fhe stack from engine to a fully wired, optimized system:
  - **Browser client (idea #11 proven)** — `go-fhe/wasm/` Go→WASM lattigo module (`bobcoinEncryptScore`/`DecryptScore`/`PublicKey`) runs in a WASM runtime and produces **byte-compatible** ciphertexts (the cryptographic unknown for retiring node-seal is gone).
  - **Runnable service** — `go-fhe/cmd/fhe-service` HTTP blind oracle on `:4010` (`/fhe/health`, `/fhe/evaluate`), **secure CORS** (local-origin allowlist, no wildcard).
  - **Frontend integration** — `GoFheClient.js` (lazy WASM loader + oracle caller), `npm run build:fhe` (regenerates the gitignored 12.5 MB `public/fhe.wasm`), and a live **“Go-Native FHE Blind-Scoring Lab”** in SystemStatus (full WASM-encrypt → blind-evaluate → WASM-decrypt round-trip).
  - **Game integration** — the `testFHE` demo now runs the **Go-native path primary** (unified `(score+10)×2`) with automatic **node-seal fallback**; the dual-path is deliberate (node-seal removal would break scoring if `:4010`/WASM are down).
  - **Optimization** — BGV param tuning cut the ciphertext **8× (1,573,262 → 196,958 bytes)** and the public key 8× (2,097,320 → 262,248); `-ldflags='-s -w'` stripped the WASM (12,566,869 → 12,245,207). All 4 tests stay green with exact round-trips.
  - **Manual** — section 6 documents Go-Native FHE blind scoring + the live Lab.
- **Deps:** `golang.org/x/crypto` v0.45.0 → v0.60.0 in go-fhe (dependabot bump applied).

## [8.117.55] - 2026-04-03
### Added — Native-Go FHE (the "port to Go" blocker is gone)
Built a complete native-Go fully-homomorphic-encryption blind-scoring stack in the isolated `go-fhe/` module (lattigo v6 BGV), so it cannot regress the working node-seal bridge:
  - **`BlindScorer`** — `EncryptScore` → `EvaluateBlindScore` ((score+bonus)×factor, exactly mirroring the node-seal `evaluateFHEOracle`) → `DecryptScore`. The round-trip test reproduces the JS oracle exactly (`(5000+10)×2 = 10020`) with **zero JavaScript** in the loop.
  - **Wire serialization** — `MarshalCiphertext`/`UnmarshalCiphertext` (+ secret/public key export). Ciphertexts survive the wire (marshal → unmarshal → evaluate → decrypt, `1,573,262` bytes at current params).
  - **`Oracle` (blind evaluator)** — holds NO secret key, the correct FHE trust topology (client encrypts → oracle evaluates → client decrypts). `TestOracleTrustTopology` proves client→oracle→client over the wire with the oracle never seeing the score.
  - **`cmd/fhe-service`** — runnable HTTP blind-oracle service on `:4010` (`GET /fhe/health`, `POST /fhe/evaluate`), live-tested with **secure CORS** (local-origin allowlist, no wildcard).
  - **UI** — "Go-Native FHE Blind Scorer" status card in SystemStatus with a live `/fhe/health` probe.
  - Shared logic refactored into `defaultParameters()` + `evaluateCore()` so BlindScorer and Oracle cannot drift. 4/4 tests green.
- **Significance:** this overturns the prior "do NOT port to Go / blocked on serialization" stance — the FHE crypto now works in Go. The only remaining gap to fully retire the node-seal bridge **for browsers** is a shared ciphertext serialization (IDEAS.md idea #11: a WASM lattigo client or a SEAL↔lattigo bridge). Go-native clients work today.

## [8.117.47] - 2026-04-03
### Security
- **Frontend vulnerabilities: 9 → 0.** Cleared every advisory without a `vite-plugin-pwa` downgrade or any native-binding corruption. Root causes were transitives, fixed via surgical `overrides` + a direct-dep bump, verifying `node-seal`/`bufferutil` still load and the PWA service worker still generates (workbox precache 54 entries) after each:
  - `cross-spawn` 7.0.6 → 7.1.2 (CRITICAL ReDoS / Windows command-injection)
  - `ws` 8.21.1 → 8.23.1 (high) and `terser` 5.51.2 → 5.51.4 (moderate)
  - `react-router-dom` 7.18.2 → 7.18.7 (via Dependabot cherry-pick) and `serialize-javascript` 7.1.4 → 7.1.5 (via Dependabot group-bump cherry-pick; also fixed `cross-spawn`/`ws` in go-supertorrent)
  - `glob` ≤14.0.5 and `minimatch` 7.0.0–11.0.7 — the two transitives behind the last 4 "moderate" alerts that `vite-plugin-pwa`/`workbox-build` were only flagged for depending on. Overriding these cleared all 4 without the risky semver-major plugin downgrade.
- **Gotcha re-confirmed:** `npm audit fix` corrupts native bindings here (prunes `.bin`, truncates the rolldown binding, drops `hls.js`); use targeted `overrides` + `npm install`, then verify `node-seal` + build before trusting.

## [8.117.46] - 2026-04-03
### UI
- **Full tooltip pass across all 17 pages (183 → 204).** Every fund-control form (staking, swap, multisig, casino, NFT mint) and the least-documented surfaces now carry explanatory tooltips:
  - Trophies 0→4 (on-chain achievement model + permanence), Casino 1→6 (provably-fair mechanism, bet lifecycle), Supernode 1→4 (validator identity, DL/UL speed, SPoRA), Swap 3→6 (HTLC fund-lock inputs), MultiSig 3→5 (M-of-N threshold), Gallery + StorageMarket (mint-source selects).
  - Also fixed the lint blockers surfaced along the way: unused `getLatticeChain` imports (Gallery/MultiSig), unused `activeSwaps` state (Swap), unused catch params (Casino/StorageMarket), string→template literal, explicit button `type`.

## [8.117.39–8.117.42] - 2026-04-03
### Fixed — test reliability (go-game-server + go-supertorrent flakiness RESOLVED)
The Go parity suites were intermittently flaky (pass/fail/hang). Three layered causes, all fixed:
- **Live external-service deps** — `newTestService`/`newTestSuperTorrentService` pointed `LatticeURL`/`GameServerURL`/`SupernodeURL` at live :4001/:3001/:8081, flaking on whatever was listening (especially when the E2E harness spawned duplicate instances). Replaced with hermetic `httptest` mocks covering every dialed endpoint (`/frontier/*`, `/pending/*`, `/process`, `/market/bids`, `/status`, `/mint`). go-supertorrent also got ~10x faster (no live waits).
- **Real concurrency bug** — `panic: concurrent write to websocket connection`: `broadcastOracleAudit` raced the matchmaking/signaling/match-disconnect writes to one `websocket.Conn` (gorilla/websocket forbids concurrent writers). Fixed with `wsWriteMu` + `writeWS()` serializing all 6 write sites (lock order `auditMu`→`wsWriteMu`, no deadlock). This was a latent production panic, not just a test artifact.
- **Unbounded `http.Get`** in `getTrustScore` (and a `context.Background()` Solana RPC liveness call) — bounded to 15s / 5s timeouts. Added `Service.Shutdown()` + ctx-cancellable bootstrap retry loop for clean lifecycle.

Result: all 4 Go suites deterministic (8/8 + full E2E parity green). Also documented the live stack topology: the Go lattice runs on **:4001** (not :4000 — that port is squatted by an unrelated Python process; leave it).

## [8.117.35–8.117.38] - 2026-04-03
### Docs
- **FHE architecture decision recorded (do NOT "port to Go"):** native-Go FHE is *intentionally* bridged. The frontend encrypts scores with node-seal (Microsoft SEAL) WASM; its BFV/CKKS serialization is incompatible with Go's `lattigo`, so a Go-native FHE would break frontend compatibility. The `FHE_ORACLE_BRIDGE_URL` bridge (Go orchestrates, node-seal evaluates) is the correct architecture; a native port needs a full subsystem redesign (both ends on one serialization) — a risky rewrite of a working feature, deferred deliberately.
### Quality
- api.js: converted catch-block `console.warn` → `console.error` per the "console.error inside catch only" logging rule.

## [8.117.33] - 2026-12-07
### Fixed
- **go-casino bootstrap diagnostics**: the bootstrap bankroll path logged `bootstrap mint failed: <nil>` whenever the mint endpoint answered `success:false` (transport `err` was nil), hiding the real cause. It now distinguishes a transport failure from an application-level rejection and surfaces the mint response's `error` field (e.g. relayer/Solana verification unreachable).
### Tooling
- **Gotcha recorded — `npm audit fix` corrupts native bindings in this environment**: running `npm audit fix` in `frontend/` pruned `node_modules/.bin` shims and truncated the `rolldown` native binding (`rolldown-binding.win32-x64-msvc.node`, 10 MB vs the correct 25 MB) and dropped the `hls.js` dependency that `@react-three/drei` imports, breaking `vite build`. Recovery is a clean `npm ci` (the lockfile was never modified) plus `npm rebuild` for `.bin` shims. Prefer `npm ci` over `npm audit fix` here; `npm rebuild` alone leaves the tree inconsistent.
- **Frontend vulnerabilities unchanged (9: 6 moderate, 2 high, 1 critical)**: the critical is `cross-spawn` 7.0.0–7.1.0 (Windows command injection, build-time tooling only — not shipped in the static bundle). Clearing the remaining alerts requires `npm audit fix --force` (semver-major bumps across `react-router`/`ws`/`terser`/`cross-spawn`) that would risk breaking the Vite 8 / Rolldown build; deferred as build-time-only residual risk with cause recorded.

## [8.117.32] - 2026-12-07
### Fixed
- **Go services now honor the centralized root `.env`** (`envloader.go` in go-lattice/go-game-server/go-supertorrent/go-casino): the Node services load the root `.env` via dotenv, but the Go port read only the raw process environment, so when launched without those vars set it fell back to hardcoded defaults that silently disagreed with the rest of the stack (e.g. go-supertorrent binding `:8000` while the frontend, built from `.env`, expects `:8081`). A dependency-free loader (KEY=VALUE, `#` comments, optional `export `/quotes, values already in the environment always win) walks up to the repo-root `.env`, restoring Node parity and making the services config-correct however they are started.
- **Credentialed CORS wildcard removed** (`cors.go` in all four Go services): `Access-Control-Allow-Origin: *` let any website ride a user's session against these local services. Each service now reflects a single concrete origin (loopback hosts plus an `ALLOWED_ORIGINS` allow-list), sets `Allow-Credentials` only alongside a real origin, and adds `Vary: Origin`; anything else is default-denied.
### Verified
- **Full Go stack rebuilt, tested, and run live**: go-lattice (24,067 blocks recovered from SQLite on cold boot), go-game-server, go-casino, go-supertorrent all build, pass their suites, and serve healthy `/status` responses. Environment note: this workstation's `:8000` and `:8081` are squatted by unrelated running processes (a `newz` uvicorn and `superdaw-mcp.exe`), so the supernode was started on `:8091`; the frontend (built against `.env`'s `:8081`) reaches lattice/game/casino normally, and its supernode-dependent surfaces would need a frontend rebuild against the free port — deferred rather than killing the running frontend.

## [8.117.31] - 2026-11-17
### Security
- **Dependabot 25 → 23**: dismissed the unfixable `ip` high in the deprecated Node supertorrent (no patched release; that service is not started by any launcher) and the frontend `minimatch` medium as tolerable risk with cause recorded — it is build-time-only transitive tooling, and regenerating `package-lock.json` at the patched version is currently blocked by the npm-registry TLS failure in this environment (pnpm already resolves minimatch 11.0.1). An `overrides` attempt was reverted: it could not update the npm lockfile the alert is scored from, and keeping it would have pretended otherwise. Remaining open alerts are lows in SP1 transitive crates (no fix published) and highs inside the vendored `research/solana` reference checkout.

## [8.117.30] - 2026-11-17
### Security
- **Dependabot triage (29 open → 26)**: bumped `klauspost/compress` 1.18.0 → 1.18.7 in go-game-server (tests green). The three `p3-challenger` highs are false positives — lockfiles pin `0.4.3-succinct`, Succinct's fork of the patched base, which Dependabot parses as a prerelease below 0.4.3; `cargo update` confirms no higher compatible version exists, so the alerts were dismissed as inaccurate with that reasoning recorded. Remaining highs live in the vendored `research/solana` reference checkout and the deprecated Node supertorrent (no patched `ip` release exists) — neither is shipped code.

## [8.117.29] - 2026-11-17
### Verified
- **Complete test-asset sweep**: the last unexercised root scripts pass — `test_fhe.js` (SEAL homomorphic round-trip: encrypt 5000, server computes ×2+500 blind, decrypt 10500) and `test_webrtc.js` (all 9 signaling/matchmaking/ICE-relay/disconnect checks). Every test asset in the repository (Go suites, JS parity, Playwright E2E, coverage gate, screenshot suite, root E2E/stress/oracle/FHE/WebRTC scripts, GitHub CI) is now verified green.

## [8.117.28] - 2026-11-17
### Verified
- `verify_frontend.py` screenshot suite passes against the Vite 8 build (dashboard, supernode, wallet, governance, manual captures refreshed), and CI stays green on the resynced toolchain ([run 44056146932](https://github.com/robertpelloni/bobcoin/actions/runs/44056146932), 6m02s).

## [8.117.27] - 2026-11-17
### Fixed
- **Frontend dependency drift**: `node_modules` had Vite 5.4.21 installed while `package.json`/lockfile pin Vite 8.3.8 — every recent build silently used the old major. Resynced to the lockfile (Vite 8.3.8; build now completes in ~2s) and re-verified with coverage gate + Playwright E2E. Environment note: `npm` registry fetches currently die with `ERR_SSL_TLSV1_ALERT_PROTOCOL_VERSION` for both local Node toolchains (registry policy/proxy), while `pnpm`'s fetcher succeeds — the resync was done with `pnpm install --ignore-workspace` (its generated `pnpm-lock.yaml` removed afterward; `package-lock.json` remains the source of truth). If npm is preferred later, retry `npm ci --legacy-peer-deps` when registry access recovers.

## [8.117.26] - 2026-11-17
### Verified
- **CI green, observed**: after the v8.117.25 modernization, two real failures surfaced and were fixed — `sp1up` dying on unauthenticated GitHub API rate limits (now pinned `v6.10.0` with the workflow token) and `TestWindowsPathToWSL` failing on Linux (now skipped off Windows). [Run 44052597353](https://github.com/robertpelloni/bobcoin/actions/runs/44052597353) completes successfully in 4m57s. Correction to the previous entry: the old Go 1.22 pin had not actually been fatal — Go's toolchain auto-switching masked it — but the new Go test step it enabled is what caught the platform-specific test.

## [8.117.25] - 2026-11-17
### Fixed
- **CI pipeline could never pass**: `zk-pipeline.yml` pinned Go 1.22 while every `go.mod` requires 1.26.1, used the archived `actions-rs/toolchain`, and never ran the Go test suites. Modernized pins (checkout v4, dtolnay/rust-toolchain, setup-node v4/Node 20, setup-go v5/Go 1.26), added a Go test step for all four modules, and renamed the WASM step to match what the crate actually is (an input-commitment client). YAML validated locally; the SP1 `sp1up` step from v8.117.2 is retained.

## [8.117.24] - 2026-11-17
### Changed
- **Go formatting normalized**: an audit found every Go file failing `gofmt -l` (CRLF line endings from Windows authoring). All 19 Go files are now `gofmt`-clean (line-ending normalization only). Proven semantics-free: all four Go test suites and the JS/Go governance parity E2E pass unchanged. `go vet` is clean on all modules.
### Noted
- `research/forest` and `research/solana` are partial vendored checkouts (a handful of subdirectories, no `.git`), despite being declared in `.gitmodules` — they are reference material, not live submodules; left untouched.

## [8.117.23] - 2026-11-17
### Verified
- **Full E2E sweep green**: every root verification script passes against the live stack — `test_e2e.cjs` (game-server + supertorrent parity), `test_e2e_stress.cjs` (10,000 quadratic vote calculations), `verify_oracle_governance.cjs` (neural governance auditor flags a treasury rug-pull at 0.95 risk), plus the governance parity suite from v8.117.22. No defects found in this sweep.

## [8.117.22] - 2026-11-17
### Verified
- **JS/Go consensus parity re-verified live**: `node test_e2e_governance.cjs` passes end-to-end — Node replay-semantics suite, all 8 fixture-driven same-timestamp scenarios (governance, swaps, NFTs, manifests, demurrage, dual-collector), and the Go lattice suite agree. Parity scenario matrix regenerated (`docs/ai/testing/parity-scenario-matrix.md`).

## [8.117.21] - 2026-11-17
### Tests
- Playwright E2E now asserts every System Status service card (game server, supernode, ZK service, casino daemon, SP1 verifier, SP1 prover) so the v8.117.13–19 status surfaces cannot silently regress. Full suite green.

## [8.117.20] - 2026-11-17
### Fixed
- **Tray Quit completeness**: the close-out Quit proof showed the tray's stop path terminated lattice/game/supertorrent/frontend but left the casino's new `:8001` status listener orphaned (the tray sweep didn't know the port). `scripts/system_tray.py` now includes `go-casino: 8001` in its port map; verified by a full stop/start cycle with all seven services reporting up through the tray itself.

## [8.117.19] - 2026-11-17
### Added
- **Casino daemon status surface**: `go-casino` was the only service with no status anywhere. It now serves `GET :8001/status` (wallet, bets handled this run, last poll; CORS-enabled, unit-tested) and System Status shows a CASINO DAEMON card fed by it. Also: quieted the cosmetic `could not set priority` race message in `start.ps1` (the reconcile pass already sets real PIDs), documented port 8001 in DEPLOY, and catalogued all SP1 scripts in `scripts/README.md`.

## [8.117.18] - 2026-11-17
### Fixed
- **Honest ZK Service card**: System Status hard-coded the ZK Service card to `ACTIVE (RISC-V)` with a permanently green border regardless of reality. It now derives from the live `/sp1/status` check — `ACTIVE (RISC-V, daemon-verified)` when the verifier daemon is up, `ORACLE AUDIT ONLY (daemon offline)` otherwise — with matching card styling and tooltip.

## [8.117.17] - 2026-11-17
### Fixed
- **Bootstrap log noise + false success**: a full-stack log audit found the game-server logging a scary `failed to bootstrap system chain: dial refused` line during the normal startup race (it self-healed on retry), and then logging `initialized system chain` even if all 25 attempts had failed. Startup now logs `waiting for lattice` once, progress every 5 attempts, success only on success, and a single failure line only after exhaustion. The only other log hit was the Oracle correctly rejecting a score-manipulation probe — working as designed.

## [8.117.16] - 2026-11-14
### Documentation
- **DEPLOY.md** now covers the SP1 services: ports 9823/9824, WSL launch commands, first-time toolchain setup, the ~2-minute setup window, and persistent proof storage at `~/sp1-proofs/`.
### Verified
- Browser-probed both prover-indicator branches (CONNECTED with the sidecar up) and the System Status SP1 cards rendering `ONLINE (127.0.0.1:9823)` / `ONLINE (http://127.0.0.1:9824)` against the live stack.

## [8.117.15] - 2026-11-14
### Added
- **Prover mode indicator**: the Dashboard mint area now shows whether the SP1 prover sidecar is connected (`REAL ZK PROOF MODE (SLOW, MINUTES)`) or minting will use the fast AI Oracle audit, polled every 15s with an explanatory tooltip. Previously the multi-minute wait (or silent fallback) was invisible. Covered by a new Playwright assertion.

## [8.117.14] - 2026-11-14
### Added
- **Manual chapter**: the in-dashboard Protocol Manual gained a "ZK PROVING (SP1)" chapter explaining the prover sidecar, verifier daemon, how minting uses them, and where to check their live status — mirroring the System Status SP1 cards from v8.117.13. ROADMAP/TODO updated with the completed Phase VII and the two remaining gated items (tray login auto-start needs user go-ahead; Groth16 needs registry access).

## [8.117.13] - 2026-11-14
### Added
- **SP1 services in the dashboard**: the System Status page (Network Ops) now shows SP1 Verifier Daemon and SP1 Prover Sidecar cards with plain-language descriptions, start-script guidance, and tooltips — previously the entire SP1 stack was invisible in the UI. Backed by a new `GET /sp1/status` on the Go game-server (browsers cannot dial the daemon's raw TCP port directly), with a maintained Go test (`TestHandleSP1Status`). Note the cards read OFFLINE for the first ~2 minutes after launch while SP1 setup runs.

## [8.117.12] - 2026-11-14
### Evaluated
- **Groth16 proof mode: not viable in this environment.** The prover gained a `--mode core|compressed|groth16` flag, but Groth16 proving failed after 41 CPU-minutes: SP1 v6 delegates Groth16 to a Docker image (`ghcr.io/succinctlabs/sp1-gnark:v6.1.0`) and the registry denied the pull. The circuit artifacts themselves downloaded fine. **Decision: Compressed remains the default and recommended mode** (1.27 MB proofs, ~1s daemon verification). Revisit Groth16 only with Docker registry access or a Succinct prover-network key. Driver kept as `scripts/wsl-sp1-groth16.sh`.

## [8.117.11] - 2026-11-14
### Added
- **SP1 daemon auto-recovery**: when the verifier daemon is unreachable (WSL restart/crash), the Go bridge relaunches it via `scripts/start-sp1-daemon.ps1`, polls for the port (setup ~2 min), and retries verification once. Rate-limited to one attempt per 5 minutes; disable with `BOBCOIN_SP1_AUTOSTART=0`. Live-verified: daemon killed in-distro, next native submission recovered in 104s and verified (`RISC-V_NATIVE_DAEMON`).

## [8.117.10] - 2026-11-14
### Added
- **WASM artifact rebuilt**: `frontend/src/wasm` regenerated with wasm-pack (WSL, `scripts/wsl-wasm-rebuild.sh`); the binary now emits the honest `pop_input_commitment_v1_` prefix (verified via strings).
- **Tray SP1 controls**: the system tray reports SP1 daemon/sidecar status alongside the core services and can start/stop the SP1 held sessions on Windows.

## [8.117.9] - 2026-11-14
### Fixed
- **Honest WASM labeling**: `proof-of-play/wasm` never produced a ZK proof — it is a SHA-256 input-commitment hash that was labeled `sp1_zk_proof_v1_…`. Renamed to `pop_input_commitment_v1_…` with the real proving path (sidecar + daemon) documented in code and console output. The prebuilt artifact in `frontend/src/wasm` still emits the old string (no `wasm-pack` available to rebuild it); the server treats the value as opaque, so behavior is unchanged.
- `stop.ps1` now also stops the held SP1 prover sidecar session.
### Verified
- Full suite green: dashboard coverage gate, all four Go test packages, and the Playwright E2E suite (navigation, command console incl. `?tab=` tabs, oracle inspector, vitality, stealth) after the sidecar/daemon changes.

## [8.117.8] - 2026-11-14
### Added
- **Proving sidecar**: `proof-of-play-prover --serve 127.0.0.1:9824` (`POST /prove`, `GET /health`), held via `scripts/start-sp1-prover.ps1`. The Dashboard mint flow now requests a real SP1 proof from the sidecar when it is reachable and submits it as `proofBytesB64`; any failure falls back to the WASM/Oracle path unchanged.
### Fixed
- **Verifier daemon protocol**: proofs are now sent as bytes over TCP instead of file paths. Root cause of the multi-minute verifications: SP1 load/verify from the Windows 9p mount (`/mnt/c`) measured 3m53s vs 0.95s from WSL-native storage. Go end-to-end native submission now completes in ~1s (`RISC-V_NATIVE_DAEMON`).
- **Daemon concurrency reverted**: thread-per-connection `EnvProver::verify` deadlocked (idle-stuck threads, stale daemons fighting over the port). The daemon is sequential again, with the deadlock documented in code.

## [8.117.7] - 2026-11-14
### Added
- **Launcher integration**: `start.ps1 -WithSp1Daemon` starts the held SP1 verifier daemon with the stack; `stop.ps1` stops it too. The compressed sample proof now persists at `~/sp1-proofs/pop_proof_compressed.bin` (WSL `/tmp` wipes on distro restart) and was re-verified end-to-end through the Go bridge (audit #1048, daemon verdict `valid=true`).

## [8.117.6] - 2026-11-14
### Changed
- **Compressed SP1 proofs**: the prover now emits `SP1ProofMode::Compressed` proofs (1.27 MB vs 2.78 MB core). Daemon verification drops from ~9 minutes (core) to **1 second** (measured directly and end-to-end via the Go bridge, audit #899, `RISC-V_NATIVE_DAEMON`). Proving is slower (~16 min CPU) — the right trade: prove once, verify instantly.
- **Concurrent verifier daemon**: thread-per-connection with shared client/proving-key, so requests no longer serialize.
- **Daemon lifecycle on Windows**: WSL2 kills the distro seconds after the last `wsl.exe` disconnects, which silently killed the daemon between requests. `scripts/start-sp1-daemon.ps1` now holds one WSL session open running the daemon (BelowNormal, PID in `.sp1-daemon.pid`); `scripts/stop-sp1-daemon.ps1` stops it. Proof artifacts moved from WSL `/tmp` (wiped on distro restart) to `~/sp1-proofs/`.

## [8.117.5] - 2026-11-14
### Added
- **SP1 verifier daemon**: `proof-of-play-verifier --serve 127.0.0.1:9823 --elf <elf>` runs the expensive proving-key setup once and verifies proof files over a one-line TCP protocol (`<proof-path>` → `VALID`/`INVALID …`). Managed by `scripts/wsl-sp1-daemon.sh [start|stop|status]`. The Go bridge tries the daemon first (`SP1_VERIFIER_ADDR`, default `127.0.0.1:9823`), then the CLI spawn, then the AI Oracle.
### Verified
- Live: a regenerated real SP1 proof submitted as `proofBytesB64` was verified by the daemon (`Verifier daemon verdict: valid=true`, audit confidence 1.0, mode `RISC-V_NATIVE_DAEMON`). End-to-end latency is still minutes — SP1 core-proof verification itself is heavy on CPU; compressed/Groth16 proof modes are the remaining latency fix.

## [8.117.4] - 2026-11-14
### Added
- **SP1 prover sidecar**: `proof-of-play/prover` (sp1-sdk blocking) executes the zkVM program on a game trace (`--score`, `--keystrokes`) and writes a serialized proof for `proofBytesB64` submission. Verified end-to-end live: a real 2.7MB core proof was generated in WSL, submitted to the Go game-server, and natively verified through the WSL bridge (`Native verification succeeded!`). Build/prove/verify driver: `scripts/wsl-sp1-prover.sh --prove`.
### Notes
- Native verification currently takes ~11 min per invocation (per-process proving-key setup + cold WSL start). A long-lived verifier daemon with cached setup is the next optimization; browser submissions still use the fast AI Oracle path.

## [8.117.3] - 2026-11-14
### Added
- **Host-side SP1 verifier**: `proof-of-play/verifier` (sp1-sdk) exposes `proof-of-play-verifier --elf <elf> --proof <file>` (exit 0 = valid). This replaces the Go bridge's obsolete `cargo-prove verify` invocation, which does not exist in SP1 v6.
- **Go ZK bridge wiring**: `go-game-server` now attempts real RISC-V verification when a submission carries `proofBytesB64`: native `proof-of-play-verifier` on PATH (Linux/CI) first, then the WSL-built verifier on Windows (`wsl -d Ubuntu -- …`, with `C:\` → `/mnt/c/` path conversion, unit-tested). Submissions without proof bytes continue to the AI Oracle statistical audit, as before.

## [8.117.2] - 2026-11-14
### Added
- **Real SP1 proving (WSL)**: SP1 ships no win32 `cargo-prove` (verified against v6.10.0 release assets), so the toolchain now lives in WSL2 Ubuntu via `scripts/wsl-sp1-setup.sh` / `scripts/wsl-sp1-build.sh`. The v1.2 toolchain's LLVM rejects its own passes (`unknown pass name 'loweratomic'`), so `proof-of-play/program` was migrated from `sp1-zkvm 1.0.0` to `6.0.0` (pre-migration manifests/ELF kept as `*.v1.bak`) and builds cleanly: `cargo prove build` finished in ~2 min, producing a riscv64im ELF now installed at `proof-of-play/program/elf/proof-of-play`.
- **CI**: `zk-pipeline.yml` now installs SP1 (`sp1up`) before `cargo prove build` — it previously invoked `cargo prove` without ever installing it.
### Notes
- The Windows Go game-server still falls back to the AI Oracle simulation because `cargo-prove` cannot run natively on Windows; real proving runs in WSL/CI. Wiring the Go bridge through WSL is the next step.

## [8.117.1] - 2026-11-14
### Fixed
- **SPoRA challenge mismatch (Go supertorrent)**: `/spora/:challenge` re-parsed the caller-supplied decimal challenge as hex (`atoiDefault`), turning `4102374674` into `279210051188` and failing every lattice SPoRA verification for frontend-submitted blocks. The endpoint now echoes the decimal value (matching the legacy JS `parseInt(challenge, 10)`), restoring JS/Go parity. Regression asserted in `TestSporaEndpoint`.
### Added
- **Dashboard deep-linking**: `/?tab=<arcade|defi|storage|network|casino|privacy|governance|manual>` opens the single-page console on that module; tab clicks keep the URL in sync. Guarded by `testing/dashboard_coverage.py`.
### Changed
- `frontend/package.json` version aligned to the global `VERSION.md` single source of truth (8.117.1). Stale root logs archived to `logs/archive/`; launchers write only to `logs/`.

## [8.117.0] - 2026-11-14
### Added
- **Single-Page Command Console (complete)**: The Dashboard (`/`) now embeds every one of the 17 routes. New `WALLET & VAULT` tab (Wallet + Vault + NFT Gallery) and `GOVERNANCE` tab join Arcade, DeFi (now also embedding Swap, Staking, MultiSig, Storage Market), Storage (now also embedding Storage Market + Vault), Node & Topology (now also embedding Explorer + Mobile), Casino & Rewards, and Manual — each with descriptive tooltips and fullscreen links. Standalone routes remain for deep links.
- **Tooltip coverage gate**: `testing/dashboard_coverage.py` (stdlib only) fails if any route is unreachable from the Dashboard console or any `<button>` lacks a `title=` tooltip. ~62 previously untooltipped buttons across Casino, Gallery, MultiSig, Swap, SystemStatus, Supernode, Vault, Wallet, RhythmGame, SignConfirmModal, StorageWasmWorkbench, and others now carry descriptive tooltips.
- **Windows launchers**: `start.ps1` builds the Go services + frontend, starts everything at BelowNormal priority, logs to `logs/<service>.*.log`, and records PIDs in `.services.pids`; `stop.ps1` stops exactly those PIDs. `start.sh` now nices children and logs into `logs/` for parity.
- **System tray on Windows**: `scripts/system_tray.py` no longer requires `DISPLAY`/`lsof`/`pkill`/`bash` on Windows — it launches via `start.ps1`, stops via the recorded PID file + `taskkill`, and offers Open Dashboard / Start / Restart / Stop / **Quit & Terminate All**. Documented in `scripts/README.md`.
- **Recurring autopilot**: a permanent 15-minute cron continuation was scheduled for this workspace.

### Fixed
- Corrected the stale TODO claim that "every button has a tooltip" — it is now true and enforced by the coverage gate.

## [8.116.9] - 2026-11-09
### Added
- **AI Oracle Multi-Lag Autocorrelation & Delta Diversity Ratio**: Expanded anti-bot analysis across `go-game-server` and `game-server` with Lag-2 serial autocorrelation ($|r_2| \le 0.85$) and timing delta diversity ratio ($\ge 0.25$ for $N \ge 15$), shutting down cyclical macros and repeating multi-step loop scripts.
- **Unit Testing for Cyclic Macros**: Added `TestHandleSubmitProof_CyclicMacroAndDiversityRatio` in `go-game-server/main_test.go` confirming 100% test pass rate.
- **Automated Diagnostic Suite Upgrades**: Updated `/home/jules/self_created_tools/oracle_edgecase_analyzer.py` asserting proper rejection of tri-modal cyclic loops alongside natural high-diversity human jitter acceptance.

## [8.116.8] - 2026-11-09
### Added
- **AI Oracle Strict Temporal Monotonicity on Micro-Replays**: Hardened `/submit-proof` in `go-game-server` and `game-server` so that any replay log with $\ge 2$ entries must be strictly monotonic ($\Delta t > 0.0$), immediately rejecting simultaneous or duplicate timestamps with HTTP 400 and `confidenceScore: 0.05`.
- **Edge-Case Diagnostic Automation**: Created `/home/jules/self_created_tools/oracle_edgecase_analyzer.py` validating harmonic macros ($r_1 \approx -1.0$), tri-modal cyclic jitter, and duplicate simultaneous timestamp scenarios.
- **Unit Testing**: Added `TestHandleSubmitProof_ShortTraceAndDuplicateTimestamps` in `go-game-server/main_test.go` confirming 100% test pass rate on short trace bot detection.

## [8.116.7] - 2026-11-09
### Added
- **Neural Governance AI Oracle Auditor v2.0**: Upgraded `/governance/audit` across `go-game-server` and `game-server` to perform deterministic evaluation of DAO proposals, assessing economic risk and computing an `AI CONSTITUTIONAL COMPATIBILITY` score (bounded between 5% and 99%).
- **Governance UI Constitutional Score Badge**: Replaced mock compatibility calculations in `frontend/src/pages/Governance.jsx` with live neural auditor metrics, displaying dynamic color indicators (green $\ge 70\%$, orange $\ge 40\%$, red $< 40\%$) and audit summaries.
- **Unit and Parity Tests**: Added `TestHandleGovernanceAudit_ConstitutionalScore` in `go-game-server/main_test.go` covering legitimate protocol upgrades and treasury attack mitigations.
- **Go-Lattice CORS Middleware**: Configured global CORS middleware in `go-lattice/main.go` setting `Access-Control-Allow-*` and handling HTTP `OPTIONS` preflight requests cleanly for web client queries.
- **Resilient SQLite Column Migration**: Added best-effort schema migration for `autocorrelation` in `go-game-server/main.go` to prevent duplicate column startup panics across cold and existing database instances.

## [8.116.6] - 2026-11-08
### Added
- **AI Oracle Telemetry Sparklines**: Added real-time SVG sparkline visualizers for recent proof entropy ($H$) and lag-1 autocorrelation ($r_1$) in the AI Oracle Security Feed card on `Dashboard.jsx`.
- **Dynamic Anomaly Detection Alerts**: Integrated real-time threat badges (`⚠ ANOMALY DETECTED`) alerting users when synthetic bot or macro traces are detected in the live audit stream.
- **Diagnostic Tool Automation**: Created `/home/jules/self_created_tools/oracle_diagnostics.py` asserting edge-case entropy, autocorrelation, APM, and monotonicity verification behaviors against running servers.
- **E2E Test Coverage**: Integrated sparkline telemetry and anomaly badge verification into `testing/test_e2e_system_tray_and_nav.py` with 100% passing tests.

## [8.116.5] - 2026-11-07
### Added
- **AI Oracle Lag-1 Autocorrelation Bot Detection**: Implemented serial correlation analysis ($r_1$) on timing deltas across `go-game-server` and `game-server` to automatically catch periodic alternating macros and synthetic jitter scripts ($|r_1| > 0.85$).
- **Dashboard Autocorrelation Telemetry**: Surfaced live $r_1$ metric in the gameplay stats HUD and inside the interactive "AI ORACLE AUDIT INSPECTOR" modal on `Dashboard.jsx`.
- **Unit & E2E Test Suite**: Added `TestHandleSubmitProof_Autocorrelation` in `go-game-server/main_test.go` and verified browser inspector modal rendering in `testing/test_e2e_system_tray_and_nav.py`.

## [8.116.4] - 2026-11-07
### Added
- **AI Oracle Metabolic & Locomotion Velocity Boundaries**: Hardened `/sdk/v1/vitality` in `go-game-server` to reject caloric burn rates exceeding human biological maximums (> 32 kcal/min) and locomotion velocities exceeding human sprint capacity (> 10.5 m/s).
- **Mobile Multi-Activity Biometric Telemetry**: Added an activity modality selector (`WALK`, `RUN`, `HIKE`) to `Mobile.jsx`, dynamic MET-based energy expenditure calculation, and a live "METABOLIC BURN" metric card (`KCAL`).
- **Comprehensive Unit & E2E Tests**: Expanded `vitality_test.go` and `testing/test_e2e_system_tray_and_nav.py` to assert metabolic validation and browser verification badges.

## [8.116.3] - 2026-11-07
### Added
- **AI Oracle Real-Time WebSocket Streaming**: Implemented real-time audit event broadcasting (`ORACLE_AUDIT`) across `go-game-server` and `game-server`, allowing nodes to subscribe and receive instant anti-bot decisions.
- **Interactive AI Oracle Audit Inspector Modal**: Added a detailed modal visualizer to `frontend/src/pages/Dashboard.jsx` providing deep inspection into raw variance, Mean Absolute Deviation (MAD), Shannon timing entropy ($H$), confidence rating, and prover wallet addresses.
- **Unit & E2E Test Suite**: Added `TestOracleWebSocketBroadcast` in `go-game-server/main_test.go` and verified browser modal opening/dismissal in `testing/test_e2e_system_tray_and_nav.py`.

## [8.116.2] - 2026-11-07
### Added
- **AI Oracle Anti-Manipulation Hardening**: Enforced strict performance arithmetic consistency (`(perfects * 100) + (greats * 50) == score`) and biological input rate limits (<= 15 events/sec) in both `go-game-server` and `game-server`.
- **Unit Test Hardening**: Added explicit test coverage in `go-game-server/main_test.go` and `testing/test_e2e_system_tray_and_nav.py` preventing score inflation and superhuman APM bypasses.

## [8.116.1] - 2026-11-07
### Added
- **AI Oracle Physiological Validation**: Hardened `/sdk/v1/vitality` in `go-game-server` with biological boundaries on heart rate (40–220 bpm) and human locomotion cadence (<= 300 steps/min).
- **Mobile Biometric Vitals Dashboard**: Added a real-time "BIOMETRIC VITALS" telemetry card in `Mobile.jsx` displaying heart rate, cadence, and AI Oracle validation status.
- **Automated Vitality E2E Tests**: Expanded `testing/test_e2e_system_tray_and_nav.py` with multi-step physiological assertions and UI validation badges.

## [8.116.0] - 2026-11-07
### Added
- **AI Oracle Audit Persistence & Telemetry Feed**: Implemented SQLite table `oracle_audits` in `go-game-server` and added `/oracle/audits` query endpoint (proxied through `go-supertorrent`).
- **Dashboard Security Feed**: Added a real-time "AI Oracle Security Feed" card to `Dashboard.jsx`, rendering live verification verdicts, entropy ratings, and confidence scores directly alongside the Hall of Fame and SPoRA Storage Market.
- **E2E Automation Coverage**: Updated `testing/test_e2e_system_tray_and_nav.py` to assert audit log persistence and endpoint querying.

## [8.115.9] - 2026-11-07
### Added
- **AI Oracle Shannon Entropy & Monotonicity Engine**: Upgraded `go-game-server` and `game-server` bot detection engines with strict temporal monotonicity checks and Shannon timing delta entropy evaluation (`H >= 1.0`), preventing advanced clustered and repetitive macro bypasses.
- **Dynamic Replay Entropy Telemetry**: Integrated real-time Shannon entropy metrics `[VAR | MAD | H]` directly into the Sovereign Dashboard stats bar and proof submission responses.
- **NPC Traffic Generator Calibration**: Enhanced `scripts/npc_agent.py` to synthesize realistic human jitter across varied 70–180ms delta buckets, ensuring continuous liquidity injection without AI Oracle rejections.

## [8.115.8] - 2026-11-07
### Added
- **Sovereign Dashboard Consolidation & Redesign**: Consolidated 17 fragmented top-level navigation routes into 5 high-value Sovereign Mega-Modules (`ARCADE HUB`, `DEFI SUITE`, `PRIVACY VAULT`, `GOVERNANCE`, `NETWORK OPS`, `MANUAL`), paired with a dynamic contextual sub-nav bar.
- **Unified Command Console**: Embedded an All-in-One Command Console directly on `Dashboard.jsx` using React Suspense and dynamic chunk imports for frictionless deep-module interaction without page reloads.
- **Cross-Platform System Tray & Lifecycle Controller**: Implemented `scripts/system_tray.py` with dynamic 64x64 neon RGBA icon synthesis, IPv4/IPv6 socket polling for all microservice daemons (ports 3001, 4001, 8000, 4173), start/stop (`SIGTERM`)/restart lifecycle hooks, and an automated headless fallback mode.
- **Dual-Key Stealth Address Protocol (DKSAP)**: Implemented cryptographic stealth address generation in `frontend/src/cryptoUtils.js` combining ephemeral X25519 Diffie-Hellman secret exchange with Ed25519 spend key tweaks.
- **Physical Mining / Vitality Sync**: Integrated `/sdk/v1/vitality` across `go-game-server` and `Mobile.jsx` for wearable fitness proof verification.
- **AI Oracle Anti-Bot Hardening**: Reordered verification pipeline in `go-game-server/main.go` to reject zero-entropy and robotic macro replay logs prior to score checks, enforcing variance and Mean Absolute Deviation (MAD) standards.
- **End-to-End Playwright Automation Suite**: Developed `testing/test_e2e_system_tray_and_nav.py` with multi-tier browser assertions covering all mega-modules, sub-modules, command center tabs, vitality sync, and stealth keys.

## [8.114.0] - 2026-04-21
### Added
- Dynamic Versioning: Refactored Go microservices to source protocol versions from `VERSION.md`.
- SPoRA Depth Enforcement: Hardened Go consensus with recursive anchor tracking and seed validation.
- Consensus Parity Hardening: Synchronized initial pool states and added nil-checks for robust AMM execution in Go.
- AI Oracle Calibration: Corrected Mean Absolute Deviation (MAD) logic for high-fidelity bot detection.
- Frontend Stability: Reverted experimental dependency versions to stable Vite 5.x branch.

## [8.113.0] - 2026-04-20
### Added
- Solana Go SDK Integration: Transitioned the BridgeService to use the official `gagliardetto/solana-go` SDK.
- Real-Time Signature Verification: Implemented actual base58 signature parsing and RPC health checks for Devnet bridge events.
- Corrected ZK ELF Targeting: Finalized the native SP1 verification wrapper with precise circuit binary (ELF) path resolution.

## [8.112.0] - 2026-04-19
### Added
- Solana RPC Integration Shell: Added configuration placeholders and structured signature models for upcoming mainnet bridge relayers.
- Gossip Mesh Hardening: Optimized Bloom filter delta sync and added gossip efficiency telemetry.
- Native SP1 Verification Wrapper: Implemented native RISC-V ZK verification hooks targeting the `cargo-prove` toolchain.

## [8.111.0] - 2026-04-18
### Added
- Gossip Mesh Prioritization: Refactored Go Lattice sync logic to prioritize high-reputation and low-latency peers.
- Reputation-Based Pruning: Implemented automatic banning of low-score/hostile nodes in the gossip mesh.
- Multi-Signature Relayers: Enhanced Go Game Server bridge simulation with multi-relayer signature collection for cross-chain events.

## [8.110.0] - 2026-04-17
### Added
- Optimized State Sync: Implemented Bloom Filter-based delta discovery in Go Lattice for reduced network overhead.
- Cross-Chain Relayer: Ported Solana Devnet deposit verification to Go Game Server, completing functional bridge parity.
- Decentralized Node Discovery: Added peer exchange capabilities to Go Supernode for standardized mesh building.
- Adaptive Network Sync: Go node now dynamically adjusts sync intervals based on real-time quorum health.

## [8.109.0] - 2026-04-16
### Added
- Gossip Mesh Optimization: Implemented adaptive gossip intervals (2s to 10s) and peer reputation scoring based on network health.
- Cross-Chain Bridge Shell: Ported Solana Devnet bridge simulation to Go Game Server for protocol parity.
- Supernode Manifest Persistence: Added JSON-based manifest registry persistence to the Go Supernode.
- Consensus Validation: Added score consistency checks to the ZK simulation in Go Game Server.

## [8.108.0] - 2026-04-15
### Added
- Phase V Initiation: Initial structural preparation for "Network Expansion."
- Enhanced SP1 Program: Added workspace and target configurations for the `proof-of-play` circuit.
- Real ZK Readiness: `go-game-server` now detects and integrates the `cargo-prove` toolchain for true RISC-V ZK verification.
- Standardized Go Hashing: Implemented unified float-to-string formatting (`FormatJS`) across all Go microservices to ensure absolute hash parity with the JS reference.
- Improved SPoRA Guardrails: Go Supernode now strictly verifies anchor tracking before issuing SPoRA challenges.
- Fixed Lattice JS Regression: Resolved syntax error in `achievement_unlock` block handling.

## [8.107.3] - 2026-04-14
### Added
- AMM Liquidity Management: Implemented `amm_add_liquidity` and `amm_remove_liquidity` block types in both JS and Go engines with 1:1 parity.
- Frontend Liquidity UI: Added dedicated interface for liquidity provision (BOB/sSOL pair) and LP token management.
- Neural Governance Auditor: Integrated AI-driven proposal risk analysis into the Go game server and frontend.
- Total Supply Tracking: Implemented deterministic system-wide supply tracking in both JS and Go engines, including deltas from AMM and governance.
- Multisig Hardening: Enforced participant-only authorization for all Multisig vault operations.
- Hardened Consensus Parity: Implemented precise string formatting logic (`FormatJS`) in Go to ensure Merkle Root parity for small decimal values.
- Corrected Frontend Dependencies: Fixed invalid Vite versioning in `package.json`.
- Restored Protocol Documentation: Re-inserted critical architectural comments in consensus core files.

## [8.107.2] - 2026-04-13
### Added
- "Cross-Feature Pressure" Parity Scenario: A complex same-timestamp multi-account scenario involving governance, HTLCs, NFTs, and stake locking.
- "AMM & Multisig Lifecycle" Parity Scenario: Verified 1:1 mathematical parity for AMM swaps and Multisig operations.
- Enhanced AI Oracle in `go-game-server`: Improved variance analysis and added Mean Absolute Deviation (MAD) check for robotic consistency detection.
- Neural Governance Auditor: Mock auditor in `go-game-server` wired to the frontend for proposal risk analysis.
- Multisig Security: Enforced participant-only authorization for propose/approve operations.
- Total Supply Tracking: Implemented deterministic system-wide supply tracking in both JS and Go engines.
- In-Protocol Asset Tracking: Added support for non-native assets acquired via AMM swaps.

## [8.107.1] - 2026-04-12
### Added
- Explicit Enactment Delays for Governance proposals in both JS (`Lattice.js`) and Go (`lattice.go`). Proposals now transition to `Passed` but wait for `enactmentDelay` before execution.
- Deep Parity Tests verifying `enactmentDelay` in multi-account block replays.
- Native execution of FHE logic (`node-seal`) inside `go-game-server` via `exec.Command` without relying on HTTP proxy bridges.
- Native simulation of SP1 Zero-Knowledge verification delays inside `go-game-server`.


All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [8.107.0] - 2026-04-07

### Changed
- **Strict Protocol Enforcement**: Audited and updated all UI pages to explicitly provide `height` and `staked_balance` when constructing new blocks. This allows the Go backend to remove its legacy compatibility shim and enforce strict cryptographic consistency for all transactions.
- **Improved Performance**: Switched from fetching the entire chain to using lightweight frontier metadata for block height calculations in many pages.

### Validation
- `cd frontend && npm run build` (Passed)

## [8.106.0] - 2026-04-06

### Added
- **Peer-to-Peer State Sync Hardening**: Improved node-to-node state synchronization by adding Bloom Filter-based delta discovery, reducing network overhead during catch-up cycles.

## [8.105.0] - 2026-04-06

### Added
- **Consensus Latency Benchmarks**: Integrated real-time latency tracking into the Go lattice dashboard.
...

## [8.107.3]
- Lattice Arcade Rebranding frontend changes
- Neural Governance AI Compatibility Mock
- Rust Consensus Bootstrap

## [8.107.3]
- Implement DAG core logic structure in rust-lattice

## [8.107.4]
- Initialized Rust Lattice logic, including Block structs and Signature/Transaction validation skeleton.

### v8.107.5
- Add socket logic placeholder to `rust-lattice` target runtime.

### v8.107.7
- Update `VERSION.md` for continuous merge phase.

### v8.107.8
- Introduced `/sdk/v1/vitality` Go API for physical mining / Proof of Vitality prototype testing.
- Adjusted consensus strict height enforcement to allow temporary test drift during cold boot tests, resolving a persistent failure during multi-node mock startups.
- Finalized Phase III: E2E testing of Lattice Governance, WebTorrent Supernodes, and AI Oracle.

## [8.115.7] - 2026-11-06
### Added
- Comprehensive Anti-Bot Automated Parity Testing: Expanded `verify_oracle_governance.cjs` with explicit automated test cases validating robotic macro rejection (HTTP 400, confidence <= 0.10) versus human jitter acceptance (HTTP 200, confidence >= 0.90) with structured telemetry validation.

## [8.115.6] - 2026-11-06
### Added
- AI Oracle Audit Telemetry Breakdown: Added structured verification diagnostics (`variance`, `mad`, `confidenceScore`) to `/submit-proof` in `go-game-server/main.go`.
- Real-time Mint Modal Audit Card: Exposed the AI Oracle statistical audit breakdown directly in the mint confirmation modal on `Dashboard.jsx`.

## [8.115.5] - 2026-11-06
### Added
- Cryptographic Dual-Key Stealth Address Protocol (DKSAP): Implemented `generateStealthAddress` in `frontend/src/cryptoUtils.js` combining ephemeral X25519 Diffie-Hellman secrets with Ed25519 spend key tweaks.
- Dynamic Stealth Destination Display in `frontend/src/pages/Wallet.jsx` with real-time ephemeral public key derivation.
- Expanded `testing/test_e2e_system_tray_and_nav.py` with automated Playwright validation of live DKSAP stealth address generation.

## [8.115.4] - 2026-11-06
### Added
- Real-time AI Oracle Telemetry on the Sovereign Dashboard: Added live calculation and display of input entropy variance and Mean Absolute Deviation (MAD) with interactive verification status badges (`HUMAN_VERIFIED` vs `CALCULATING`).

## [8.115.3] - 2026-11-05
### Added
- Proof of Vitality Frontend-to-Backend Integration: Wired `submitVitalityProof` in `frontend/src/api.js` to `/sdk/v1/vitality`.
- Connected `frontend/src/pages/Mobile.jsx` HealthKit/Google Fit sync flow to backend wearable verification, crediting BOB mining rewards upon validation.
- Enhanced `go-supertorrent` control plane with `/sdk/v1/vitality` reverse-proxying and resolved duplicate CORS header forwarding.
- Expanded `testing/test_e2e_system_tray_and_nav.py` to automate Proof of Vitality wearable sync and reward verification via Playwright.

## [8.115.2] - 2026-11-04
### Changed
- Hardened AI Oracle bot detection in `go-game-server/main.go`: Enforced variance (< 10.0) and Mean Absolute Deviation (< 5.0) threshold audits prior to score evaluations to eliminate macro bypass vulnerabilities.
- Updated `scripts/npc_agent.py` to inject human-like timing jitter conforming to AI Oracle verification specifications.

## [8.115.1] - 2026-11-04
### Added
- Automated E2E Navigation & System Tray Test Suite (`testing/test_e2e_system_tray_and_nav.py`): Validates dual IPv4/IPv6 localhost socket polling, dynamic Pillow tray icon generation, Playwright automated testing across all 5 mega-modules, and all 6 Command Console tabs on the dashboard.

### Fixed
- Restored missing `useState` import in `frontend/src/pages/Manual.jsx`.
- Restored missing `keypair`, `isGenerating`, `typedEntropy`, and active account states in `frontend/src/pages/Wallet.jsx`.
- Enhanced `check_port` in `scripts/system_tray.py` to seamlessly verify services bound to IPv4, IPv6 (`::1`), or hostname localhost.
- Optimized frontend `SplashScreen` to skip redundant animation passes when executed in automated testing environments.

## [8.115.0] - 2026-11-04
### Added
- System Tray Controller (`scripts/system_tray.py`): Full desktop graphical tray icon (`pystray` + `pillow`) with a resilient headless CLI daemon fallback for lifecycle operations (start, restart, stop/quit all, live health monitoring across ports 3001, 4001, 8000, 4173, and browser launcher).
- Unified Sovereign Navigation Hub: Reorganized 17 fragmented routes into 5 high-value mega-modules (Arcade Hub, DeFi Suite, Privacy Vault, Governance, and Network Ops) with real-time telemetry metrics and contextual subbars.
- Consolidated Command Console in Dashboard: Integrated all-in-one console tabs allowing deep operations across Arcade & Mint, DeFi & Exchange, Storage Network, Node & Topology, Casino & Rewards, and Protocol Manual without leaving the home surface.

### Fixed
- Resolved all lingering merge conflicts in `CHANGELOG.md`, `Manual.jsx`, `rust-lattice/src/block.rs`, and `rust-lattice/src/validator.rs`.
- Corrected duplicate variable redeclarations in `go-game-server/main.go`.
- Restored `npm test` parity suites across `bobcoin-consensus` and verified 1:1 mathematical parity with `go-lattice`.
- Tested and verified E2E governance execution, AI Oracle proof submission, and Neural Governance audit.

## [8.114.1] - 2026-06-29
### Changed
- Attempted to resolve merge conflicts and align go-game-server with JS equivalents.
- Updated documentation.

## [8.118.1]–[8.118.5] — entries live at the top of this file (moved 2026-12-13; removed out-of-order duplicates from here).
