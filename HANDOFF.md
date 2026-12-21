# Session Handoff — 2026-04-03 (v8.118.1)

**Project:** Bobcoin Sovereign Network (`C:/Users/hyper/workspace/bobcoin`, GitHub `robertpelloni/bobcoin`, branch `main`)

> For successors (Gemini / Claude / GPT): everything below is verified against the actual repo and
> builds this session. Non-obvious findings are called out so you don't re-derive them.

## 1. What this session shipped (v8.117.74 → v8.118.1)

### Parity-First Presentation Layer (the active initiative)
Customer-facing surfaces now default to **competitor parity** (`standard` mode: a clean MetaMask/Phantom-style wallet + swap + explorer + help), while every Bobcoin-unique/superior capability (Arcade→Mint, SPoRA storage, FHE blind scoring, Chain-Integrity, 3D Consensus Matrix, Casino, Quadratic DAO, Cyber-Vault) is **preserved but gated** behind a global **Standard ⇄ Advanced** switch. Nothing advanced is deleted — only hidden so the baseline stays uncluttered. This is the "we match them — and with one switch, we do much more" surface, and doubles as a framework to iterate interface layouts.
- `frontend/src/featureTiers.js` — feature registry: every surface tagged `standard` (parity) / `advanced` (unique), each with its competitor-parity mapping + pure visibility helpers.
- `frontend/src/PresentationModeContext.jsx` — the switch: mode state + per-feature visibility + localStorage persistence (default `standard`); defensive defaults (high-fanout shared context).
- `Navigation.jsx` — mode-aware nav + always-visible toggle (renders competitor-style WALLET/SWAP/EXPLORER/HELP in `standard`, full sovereign mega-modules in `advanced`).
- `ParityGate.jsx` + `Layout.jsx` — route-level enforcement: advanced routes redirect to `/wallet` in `standard` mode (strict parity on direct-URL access).
- `docs/UI_PARITY_AUDIT.md` — element-by-element MetaMask/Phantom wallet audit (7/9 match, 2 supersets, 1 gap: fiat on-ramp) + full surface tier map + interface-variation framework.

### Repo sanitization (Executive Protocol) — evidence-based clean
Fetched all; **every** `jules-*` / `dependabot/*` feature branch is `0` commits ahead of `main` (`git rev-list --left-right --count main...<branch>` = `N 0`) with **no unique file changes** → all already contained in `main`. **No un-merged work exists; nothing at risk.** Submodules clean. (The recurring directive fear of "tons of un-merged feature branches" does not apply here.)

## 2. Non-obvious findings (don't re-derive)
1. **SPA fallback is a production-host requirement.** The frontend is `BrowserRouter`; the host must serve `index.html` for all routes or hard-refresh/deep-links `404`. Verified: plain static server = `200` for `/`, `404` for `/wallet`. Use `npx serve -s dist` / nginx `try_files`. (Captured in `DEPLOY.md`.)
2. **Parity runtime logic is verified** (not just compiled): `standard` shows `/wallet`,`/swap` and gates `/`,`/casino`,`/governance`; `advanced` reveals all. Feature is in the shipped bundle (`bobcoin.presentationMode`, `MODE:`, `STANDARD`/`ADVANCED` all present in `dist/assets/index-*.js`).
3. **Two quadratic-voting formulas exist** — frontend `sqrt(staked*2+liquid)` vs Go `sqrt(balance)*trustScore/100`. Likely different semantics; confirm before unifying in `@bobcoin/core`.
4. **`fhe.wasm` is a gitignored build artifact** (`npm run build:fhe`). **FHE is a demo path** (blind scoring on `/fhe-oracle`, used by `testFHE` + the Lab) — node-seal is a legitimate fallback, not a migration debt; the FHE arc is complete.

## 3. Known pre-existing noise (do NOT chase)
- `Groth`→`Growth` spell advisory = false positive (Groth16 = Jens Groth's protocol). Never "fix".
- Background analyzer false positives (e.g. "[slop] Command Injection" on `button.type = 'submit'` in `StorageMarket.jsx` on a different worker checkout `/home/wshen/...`) — not real, not this tree.
- Vite Three.js chunk (~978 kB) is expected & lazy (`chunkSizeWarningLimit` documents it); `chunkSizeWarningLimit: 1000`.
- pi-lens `[slop]` advisories (template literals, `forEach`) in pre-existing `Dashboard.jsx`/`SystemStatus.jsx`.

## 4. Where things stand / what's next
- **Done:** Native-Go FHE · Chain-Integrity · bundle · full test sweep · RN Phase 0 (`@bobcoin/core` crypto) · **Parity-First UI (modes + nav toggle + route gate + audit)**.
- **Remaining (parity-UI next actions, in `TODO.md`):** dashboard consolidation (order nav by frequency-of-use/criticality), DEX→Uniswap + Explorer→Etherscan competitor audits, white-label + mobile parity mirroring, layout variants (`compact`/`guided`/`command-driven`), fiat on-ramp.
- **Long-horizon (`ROADMAP.md`):** RN Phase 1+ screens; IDEAS #13 real BT-wire SPoRA seeding (two-transport model; heavy dep, needs a decision); Groth16/prover-network ⛔ blocked (no Windows `cargo-prove`, Docker denied).
- **Verification status:** frontend builds green; parity runtime logic verified; sanitization clean. Working tree clean.

## 5. Key commands
- Build frontend: `cd frontend && npm run build`
- Go tests: `cd go-lattice && go test ./...` (also `go-fhe`, `go-supertorrent`)
- Shared core tests: `cd packages/bobcoin-core && npm test`
- Full E2E: `node test_e2e.cjs`, `test_e2e_governance.cjs`, `test_e2e_stress.cjs`, `test_webrtc.js`, `test_fhe.js`
- Rebuild FHE WASM: `npm run build:fhe`
- Local SPA preview (with fallback): `cd frontend && npx serve -s dist`

## 6. Cycle note — 8.118.107 (2026-12-21, shell down, uncommitted)
- ROADMAP parity-layer `[ ]` → `[x]` docs close-out (DEX/Explorer audits, dashboard consolidation, white-label, mobile parity, layout variants; evidence pointers in CHANGELOG 8.118.107). No code change; VERSION/package synced.
- Static route/tool manifest verified against code (17 frontend routes, 8 console tabs, go-lattice ~25 endpoints, go-game-server 16, go-supertorrent proxies + storage, go-fhe 2, go-casino status). No live visits — stack down.
- Edge CDP re-checked twice: no Muse.ai tab (Borg ×2, HyperNexus, TabSearch only). No debate posted; no tabs touched.
- Stack probes this pass: 4173/4001/3001/4010 connection refused; port 8000 answers HTTP 404 (unidentified listener — needs a shell-capable session to identify; may be a stale service).
- Blockers: shell (`windows_elevated setup_required`) gates git/build/test/commit/push; owner decisions (fiat provider, IDEAS #13 dep weight, SP1 toolchain, Groth16, RN Phase 1) still open.
- Next (shell-capable session): identify the :8000 listener, start the stack, run the green gate, push 8.118.107.

## 7. Cycle note — 8.118.108 (2026-12-21, shell down, uncommitted)
- Tooltip-gate slice: static audit of all 37 `frontend/src/**/*.jsx` files found one violation (`SystemStatus.jsx:445` FHE demo button, no `title=`); one-line `title=` added, no behavior change. Sitemap idea rejected — no canonical production domain exists (guessing one would violate URL discipline); needs an owner domain decision.
- CDP re-check: still no Muse.ai tab (Tampermonkey/ad iframes, RealEstateCRM, Borg, AngelAgent, HyperNexus only). No debate posted; no tabs touched.
- :8000 now identified as non-bobcoin: `/status` returns `{"status":"ok","api_version":"0.3.1","redis_connected":false}` (Borg-style API, not the supertorrent payload). Bobcoin stack (4173/4001/3001/4010) still refuses connections; 8001 denied to the fetch client.
- Commit/push of 8.118.107 + 8.118.108 still blocked: shell fails `windows_elevated setup_required`, so no builds, tests, or git writes. Owner decisions unchanged (fiat provider, IDEAS #13 dep weight, SP1 toolchain, Groth16, RN Phase 1, canonical domain).
- Next (shell-capable session): start the stack, run the green gate (dashboard_coverage, Go suites, bobcoin-core, frontend build, root E2E), then push 8.118.107 + 8.118.108.

## 8. Cycle note — 8.118.109 (2026-12-21, shell down, uncommitted)
- Parity-audit docs-drift slice: `UI_PARITY_AUDIT.md` §5 item 3 (white-label theming) never got its COMPLETE note although TODO:108 closed it in 8.118.88; now closed with evidence pointers. Same drift class as ROADMAP:119 (8.118.107). No code change.
- Link audit (extends 8.118.108 tooltip audit): all 16 Dashboard fullscreen `<Link>` elements carry `title=`; no `<Link>` exists elsewhere in `frontend/src`. No fix needed.
- CDP re-check (cache-hit, identical bytes): still no Muse.ai tab. Stack unchanged: 4173 refused, :8000 still the non-bobcoin API. No tabs touched; no debate posted.
- Commit/push of 8.118.107–8.118.109 still blocked (shell `windows_elevated setup_required`; no builds/tests/git). Owner items unchanged (fiat provider, IDEAS #13 dep weight, SP1 toolchain, Groth16, RN Phase 1, canonical domain). No secrets touched.
- Next (shell-capable session): start the stack, run the green gate, then push 8.118.107 + 8.118.108 + 8.118.109.

## 9. Cycle note — 8.118.110 (2026-12-21, shell down, uncommitted)
- Select/input affordance slice: audited all 8 `<select>` in `frontend/src` + the single `<img>` (alt present). Only gap: the three Vault filter dropdowns (no label, no tooltip); each gained a plain `title=`. Gallery/StorageMarket/DEX/Mobile selects already titled; AccountSelector has a visible label. No behavior change.
- CDP re-check: no Muse.ai tab among page targets (Tampermonkey/ads, RealEstateCRM, Borg, AngelAgent, HyperNexus only). No tabs touched; no debate posted.
- Stack unchanged: 4173 refused, :8000 still the non-bobcoin API. Commit/push of 8.118.107–8.118.110 blocked (shell `windows_elevated setup_required`; no builds/tests/git). Owner items unchanged (fiat provider, IDEAS #13 dep weight, SP1 toolchain, Groth16, RN Phase 1, canonical domain). No secrets touched.
- Next (shell-capable session): start the stack, run the green gate, then push 8.118.107–8.118.110.

## 10. Cycle note — 8.118.111 (2026-12-21, shell down, uncommitted)
- Input affordance slice: read back every `<input>` in `frontend/src` (text/number/password/file/range/checkbox). Only gap: the storage workbench file picker (no label, no tooltip); one `title=` added. TODO/FIXME-marker sweep clean (only benign hits: `GIBSON_HACKER` id, comments referencing TODO.md).
- CDP re-check (cache-hit, identical bytes): no Muse.ai tab. Stack unchanged: 4173 refused, :8000 still the non-bobcoin API. No tabs touched; no debate posted.
- Commit/push of 8.118.107–8.118.111 blocked (shell `windows_elevated setup_required`; no builds/tests/git). Owner items unchanged. No secrets touched.
- Next (shell-capable session): start the stack, run the green gate, then push 8.118.107–8.118.111.

## 11. Cycle note — 8.118.112 (2026-12-21, shell down, uncommitted)
- Copy-fix slice: the casino status tooltip read `WON / LOUST`; now `WON / LOST` (`Casino.jsx:123`). Disabled-state, version-drift, and parity-doc sweeps all clean.
- CDP re-check (cache-hit, identical bytes): no Muse.ai tab. Stack unchanged: 4173 refused, :8000 still the non-bobcoin API. No tabs touched; no debate posted.
- Commit/push of 8.118.107–8.118.112 blocked (shell `windows_elevated setup_required`; no builds/tests/git). Owner items unchanged. No secrets touched.
- Next (shell-capable session): start the stack, run the green gate, then push 8.118.107–8.118.112.

## 12. Cycle note — 8.118.113 (2026-12-21, shell down, uncommitted)
- Config-parity slice: `GoFheClient.js` was the only service client hardcoding its URL; now honors `VITE_FHE_URL` with identical localhost fallback (same pattern as `api.js`/`storageWasm.js`). Console sweep clean (catch-block errors + intentional diagnostics only).
- CDP: new `127.0.0.1:8377/api/status` page appeared (someone opened an API status page); still no Muse.ai tab. No tabs touched; no debate posted.
- Stack: 4173/4001/3001/4010 refused; `:8000/status` flipped 200 → 404 since last pass — the :8000 occupant is changing between passes (someone/something restarting services). Bobcoin stack itself still down.
- Commit/push of 8.118.107–8.118.113 blocked (shell `windows_elevated setup_required`; no builds/tests/git). Owner items unchanged. No secrets touched.
- Next (shell-capable session): start the stack, run the green gate, then push 8.118.107–8.118.113.

## 13. Cycle note — 8.118.114 (2026-12-21, shell down, uncommitted)
- Completes the 8.118.113 env slice: System Status FHE probe read the same `VITE_FHE_URL` (else tenants would see lab-works/status-OFFLINE split); `DEPLOY.md` documents all seven `VITE_*` overrides (supported in code, never documented). Unset env behaves byte-identically.
- CDP re-check: no Muse.ai tab (Tampermonkey/ads, 8377 status page, RealEstateCRM, Borg, AngelAgent, HyperNexus). No tabs touched; no debate posted.
- Stack unchanged: 4173 refused, :8000 404 (non-bobcoin occupant). Commit/push of 8.118.107–8.118.114 blocked (shell down; no builds/tests/git). Owner items unchanged. No secrets touched.
- Next (shell-capable session): start the stack, run the green gate, then push 8.118.107–8.118.114.

## 14. Verification pass — 8.118.107–8.118.114 intact, no new slice (2026-12-21, shell down, uncommitted)
- Read-back verified every shipped delta: all eight CHANGELOG entries present, `VERSION.md` at 8.118.114, and each code edit in place (Casino `WON / LOST`, Vault filter `title=`s, FHE button `title=`, `VITE_FHE_URL` in client + status probe, `DEPLOY.md` env list, ROADMAP + audit close-outs). No drift, no new gap found this pass — no bump.
- CDP re-check (cache-hit, identical bytes): no Muse.ai tab. Stack unchanged: 4173 refused, :8000 404 (non-bobcoin occupant). No tabs touched; shell not retried per standing tool directive.
- Commit/push of 8.118.107–8.118.114 + live dual-agent QA still blocked (no shell; no builds/tests/git). Owner items unchanged. No secrets touched.
- Next (shell-capable session): start the stack, run the green gate, push 8.118.107–8.118.114, then run the Edge CDP + Muse.ai crawl.

## 15. Cycle note — 8.118.115–8.118.116 (2026-12-21, shell down, uncommitted)
- 8.118.115 verified present (Manual SURFACE chapter; `VERSION.md`/`frontend/package.json` were 8.118.115 before this pass). 8.118.116 docs-only: One-UI FINAL-ruling conflict recorded without code migration — `TODO.md` pending migration item + doctrine note, `ROADMAP.md` parity-layer supersession note, `docs/UI_PARITY_AUDIT.md` header note, `VERSION.md`/`frontend/package.json` → 8.118.116, CHANGELOG entry. No JS/Go change (no parity impact).
- Gap extraction: only new gap is the doctrine conflict itself; fiat on-ramp (owner provider), tray auto-start (needs go-ahead), Groth16/SP1 toolchain, RN Phase 1, IDEAS #13 dep weight, canonical domain stay owner-blocked. Secrets noted only by location (`.env`, `bobcoin-consensus/casino_wallet.json`); no values read/copied.
- Edge CDP + Muse.ai QA: blocked-unknown — no shell, so no CDP listeners, route crawl, or Muse.ai tab work; recorded as unknown, not green. No tabs touched; shell not retried.
- Commit/push of 8.118.107–8.118.116 + live dual-agent QA still blocked (shell `windows_elevated setup_required`; no builds/tests/git). Next (shell-capable session): start stack, run green gate, push queue, then Edge CDP + Muse.ai crawl + One-UI council debate.

## 16. Cycle note — file-first re-verify, no new slice (2026-12-21, shell down, uncommitted)
- VERSION sync verified by search: `VERSION.md`, `frontend/package.json`, `CHANGELOG.md:3`, `README.md:29`, `ROADMAP.md:112`, `TODO.md:113` all read `8.118.116`; no drift, no bump. Fiat ramp still disabled by design (`FIAT_RAMP_ENABLED = false`, disabled BUY WITH CARD, no redirect/keys); marker sweep clean except benign `GIBSON_HACKER` ids.
- Edge CDP re-check this pass: `web_fetch` to `http://127.0.0.1:9222/json/list` needs approval with no approver in headless run, so no fresh tab list; prior verified finding preserved (reachable, general Muse tab, no bobcoin thread verified, no tabs touched). Clock read also blocked (time API + shell both unavailable); 29m budget untracked this pass.
- Shell-only legs stay blocked-unknown: git sanitization/sync, builds/checks, live crawl, push 8.118.107–8.118.116. No green claims. No secrets touched. Next (shell-capable session): start stack, run green gate, push queue, then Edge CDP + Muse.ai crawl + One-UI council debate.

## 17. Cycle note — bodies read-back, no new slice (2026-12-21, shell down, uncommitted)
- Bodies opened: `README.md:28-30` confirms 8.118.116 sync language; `CHANGELOG.md:39-41` confirms 8.118.107 entry present; `frontend/src/fiatRamp.js:15-48` confirms empty provider registry + `FIAT_RAMP_ENABLED = false` kill-switch with no keys/redirects. No drift, no bump.
- Clock read unavailable (shell + time-API fetch both blocked); 29m budget untracked. Shell-only legs stay blocked-unknown with no green claims. No tabs touched. No secrets touched.

## 18. Cycle note — Tier-3 + parity queue re-verify, no new slice (2026-12-21, shell down, uncommitted)
- Bodies opened: `IDEAS.md:60-76` (IDEAS #13 two-transport correction + slices 1-7, real BT-wire still gated on owner dep-weight decision; IDEAS #14 slice 1 framework-only); `docs/REACT_NATIVE_MIGRATION.md:1-40` (Tier-3 plan only, no half-built app; shared API/crypto rules identified); `TODO.md:108-118` (parity queue state re-verified, only fiat + One-UI migration open). No drift, no bump.
- Clock still unreadable file-first; shell legs stay blocked-unknown. No tabs touched. No secrets touched.

## 19. Cycle note — parity-UI bodies read-back, no new slice (2026-12-21, shell down, uncommitted)
- Bodies opened: `frontend/src/featureTiers.js:20-60` (MODES + 4 standard / 10 advanced entries + `isFeatureVisible`/`visibleFeatureIds` predicates intact); `PresentationModeContext.jsx:14-70` (default standard, localStorage persist, layout variant + theme-class effects intact); `MEMORY.md:39` end-of-file confirmed (no hidden tail). Matches shipped blanket system; One-UI migration still pending Robert + council, fiat still gated.
- Verified vs reported vs unknown: file bodies above = verified; prior build/QA/stack claims = reported; git/build/live-crawl/push = unknown-blocked. No green claims. No tabs touched. No secrets touched.

## 20. Cycle note — portfolio re-map + CDP live-check, no new slice (2026-12-21, shell-capable check, uncommitted)
- Git: `main` at `fef401e9` = `origin/main` (v8.118.5 base); working tree holds the 8.118.107–8.118.116 queue (modified docs + frontend/Go slices + new files `fiatRamp.js`, `layoutVariants.js`, `theme-standard.css`, `sp1mode.go`, `testkit.go`, `transport.go`); `jules-*` locals sit at v8.117.71 (stale, contained); research submodules uninitialized (empty status). No fetch/merge/push run — ladder blocks push until green checks pass.
- Portfolio: Tier-1 core (frontend 17 pages, `go-lattice`, `go-game-server`, `go-supertorrent`, consensus parity); Tier-2 supporting (`go-fhe` 4010, `go-casino`, Vault/DEX/Explorer, storage WASM); Tier-3 warm (RN Phase 1+, IDEAS #13 BT-wire, Groth16/prover-net). Scope gate holds: research/ submodules reference-only.
- Gaps: only fiat provider pick, One-UI migration (needs Robert + multi-model council), tray auto-start go-ahead, SP1/Groth16 toolchain, RN Phase 1, IDEAS #13 dep weight, canonical domain. No code gap; parity implementation complete.
- Edge CDP `:9222/json/list` reachable live (200, ~58kB); tab titles all `about:blank`, no Muse.ai/bobcoin thread found — no debate posted, no tabs touched. Stack live-crawl + builds/tests stay unknown-blocked this pass; no green claims. Secrets noted only by location (`.env`, `bobcoin-consensus/casino_wallet.json`); no values read/copied.
- Next (shell-capable session): start stack, run green gate (dashboard_coverage, Go suites, bobcoin-core, frontend build, root E2E), then push 8.118.107–8.118.116 + Edge CDP route crawl + Muse.ai One-UI council.

## 21. Cycle note — green gate GREEN + supertorrent fix (2026-12-21, shell-capable, uncommitted)
- Green gate all green: `testing/dashboard_coverage.py` OK (17 routes, all buttons titled); `@bobcoin/core` 7/7; `frontend` vite build ok (34s, PWA 56 entries); `go-lattice` ok; `go-fhe` ok; `go-game-server` ok (17s); `go-casino` ok (14s); `test_e2e_governance.cjs` full governance parity across both engines; route manifest re-verified (`App.jsx:40-58`, 17 routes).
- Fix: `go-supertorrent/transport_test.go:120` called two-arg `writeServiceStatus(rec, req)` against one-arg `writeServiceStatus(w)` (`main.go:464`) — build failed. Fixed to `service.writeServiceStatus(rec)`; re-run ok (4s). No behavior change.
- Muse.ai sweep: still no Muse.ai/bobcoin thread in Edge CDP tab list — no debate posted, no tabs touched (external send needs Robert + unanimous council anyway).
- Stack start issued for the live CDP crawl; commit/push of 8.118.107–8.118.116 + this fix follows the crawl per the ladder.