// featureTiers.js — Parity-First UI feature registry (Master Directive §3A).
//
// Every customer-facing surface is classified into one of two presentation tiers:
//
//   'standard'  — competitor-parity capability. Shown in BOTH modes. This is the
//                 baseline that matches the layout/mental model of established
//                 competing products (MetaMask/Phantom wallet, Uniswap/Jupiter DEX,
//                 Etherscan explorer, a plain help/manual). Users experience zero
//                 friction because it looks/behaves like what they already know.
//
//   'advanced'  — Bobcoin's unique or superior capability (Arcade→Mint "Play is Work",
//                 FHE blind scoring, SPoRA storage, Chain-Integrity, 3D Consensus Matrix,
//                 Casino, Quadratic DAO, …). NEVER deleted or regressed — only hidden by
//                 default so the baseline stays clean, and revealed by the global
//                 Standard ⇄ Advanced switch ("when we flip a switch we can also do better").
//
// Each entry carries `competitor` (the industry element it maps to) so the parity
// audit (docs/UI_PARITY_AUDIT.md) can be generated and maintained against this table.

export const MODES = {
    STANDARD: 'standard', // default — match competitors
    ADVANCED: 'advanced', // reveal our superior/unique surface
};

// The feature registry. `tier` gates visibility; `competitor` documents parity intent.
export const FEATURES = {
    // ---- STANDARD (competitor parity: MetaMask/Phantom / Uniswap / Etherscan) ----
    wallet:        { tier: 'standard', label: 'Wallet',        route: '/wallet',  competitor: 'MetaMask/Phantom account + token list',  desc: 'Accounts, send/receive, token balances, activity.' },
    swap:          { tier: 'standard', label: 'Swap',          route: '/swap',    competitor: 'Uniswap/Jupiter token swap',             desc: 'Single-flow token exchange with quote + slippage.' },
    explorer:      { tier: 'standard', label: 'Explorer',      route: '/explorer',competitor: 'Etherscan/Solscan block explorer',      desc: 'Blocks, transactions, addresses, token holders.' },
    manual:        { tier: 'standard', label: 'Help',          route: '/manual',  competitor: 'Any product help/FAQ',                   desc: 'User manual and documentation.' },

    // ---- ADVANCED (Bobcoin-unique/superior — hidden by default) ----
    arcade:        { tier: 'advanced', label: 'Arcade → Mint', route: '/',        competitor: null, desc: 'Gameplay produces ZK proofs that mint tokens ("Play is Work").' },
    songSelectOrganize: { tier: 'advanced', label: 'Song Select Organize', route: '/songs', competitor: null, desc: 'Grouping/sort/filter organize controls on the Song Select archetype (FeatureSwitch-gated block).' },
    resultsAnalysis: { tier: 'advanced', label: 'Results Analysis', route: '/results', competitor: null, desc: 'Deep-analysis performance graph on the Results archetype (FeatureSwitch-gated block).' },
    dex:           { tier: 'advanced', label: 'Lattice DEX',   route: '/dex',     competitor: 'Uniswap (extended)',      desc: 'Constant-product AMM, pools, on-chain order flow.' },
    staking:       { tier: 'advanced', label: 'Staking',       route: '/staking', competitor: 'Common staking',          desc: 'Proof-of-Useful-Stake with demurrage-aware yields.' },
    multisig:      { tier: 'advanced', label: 'Multi-Sig',     route: '/multisig',competitor: 'Gnosis Safe',             desc: 'M-of-N sovereign vaults.' },
    storage:       { tier: 'advanced', label: 'SPoRA Storage', route: '/storage', competitor: null, desc: '"Data is the Currency. Seeding is Mining." Storage market + seeding.' },
    supernode:     { tier: 'advanced', label: 'Supernode',     route: '/supernode',competitor: null, desc: 'WebTorrent SPoRA seeding node + mesh.' },
    casino:        { tier: 'advanced', label: 'Casino AMM',    route: '/casino',  competitor: null, desc: 'Autonomous on-chain casino market-maker.' },
    governance:    { tier: 'advanced', label: 'Quadratic DAO', route: '/governance', competitor: 'Snapshot (extended)', desc: 'Quadratic voting, treasury allocation, neural risk audits.' },
    system:        { tier: 'advanced', label: 'Node Ops',      route: '/system',  competitor: null, desc: 'Chain-Integrity & divergence detection, 3D Consensus Matrix, FHE Blind-Scoring Lab, benchmarks.' },
    vault:         { tier: 'advanced', label: 'Cyber-Vault',   route: '/vault',   competitor: 'Basic wallet export',    desc: 'AES-256-GCM encrypted vault + cloaked file storage.' },
    trophies:      { tier: 'advanced', label: 'Trophies',      route: '/trophies',competitor: null, desc: 'On-chain achievements (GIBSON_HACKER, SPORA_LORD, …).' },
    gallery:       { tier: 'advanced', label: 'Gallery',       route: '/gallery', competitor: null, desc: 'On-chain NFT / data-art gallery.' },
    mobile:        { tier: 'advanced', label: 'Mobile',        route: '/mobile',  competitor: null, desc: 'Native/WebView mobile surface + PWA install.' },
};

// Pure visibility predicate: a feature shows if it is `standard`, or if we are in
// `advanced` mode. This is the single source of truth for the whole reveal system.
export function isFeatureVisible(featureId, mode) {
    const f = FEATURES[featureId];
    if (!f) return false;
    return f.tier === 'standard' || mode === MODES.ADVANCED;
}

// Features visible for a given mode (used by Navigation/Dashboard to filter).
export function visibleFeatureIds(mode) {
    return Object.keys(FEATURES).filter((id) => isFeatureVisible(id, mode));
}