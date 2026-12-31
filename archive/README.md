# archive/ — retired in place (S7 mechanism, split execution Dec 31, 2026)

Nothing in this folder is built, maintained, or part of the dance loop.
It is kept — not deleted — under Robert's archive-instead-of-delete rule,
as the record of what the silly side retired and why.

| Path | What it was | Why it is here |
|---|---|---|
| `game-server/` | JS game server (4 files + launcher) | Duplicate of `go-game-server/` (the keeper, per split map §4). |
| `rust-lattice/` | Rust block-lattice sketch | Source-only, no tests; the silly keeper is `go-lattice/` (split map §4). |
| `bobcoin-consensus/` (ledger code only) | JS ledger implementation (Block/Lattice/crypto/server) | Archived as code per split map R10/§4. Its test scenarios stay in `bobcoin-consensus/` in place as the retained parity spec, and `casino.js` stays in place pending Robert's separate S5 casino ruling. |

Serious-side note: nothing here is serious-side material. The serious
project inherits code last and least, under its own founding documents.
