import { useState } from 'react';
import { checkAndUnlock } from '../AchievementService';
import './Manual.css';

const SECTIONS = {
    INTRO: {
        title: "0. PROTOCOL MANIFESTO",
        content: (
            <>
                <h2>LATTICE_ARCADE: The Protocol of Useful Work</h2>
                <p className="highlight">"Data is the Currency. Seeding is Mining. Play is Work."</p>
                <p>
                    Lattice Arcade is a next-generation decentralized ecosystem built on an asynchronous Block Lattice.
                    It is the native currency for **Bobtorrent** (P2P sharing), **Bobmania**, 
                    and **Bobsgame** (arcade hardware). 
                </p>
                <p>
                    The network is designed for **Sovereignty**. Every user owns their own chain, every transaction is feeless, 
                    and the system is mathematically hardened against centralized capture.
                </p>
                <h3>CORE PILLARS</h3>
                <ul>
                    <li><strong>Block Lattice (Go):</strong> High-performance, multi-threaded consensus engine written in Go.</li>
                    <li><strong>SPoRA Storage:</strong> Mining is backed by physical storage proofs (Succinct Proof of Random Access).</li>
                    <li><strong>Proof-of-Play (ZK):</strong> RISC-V Zero-Knowledge proofs (Succinct SP1) verify game integrity.</li>
                    <li><strong>Privacy by Default (FHE):</strong> Fully Homomorphic Encryption allows blind server computation.</li>
                </ul>
            </>
        )
    },
    DEFI: {
        title: "1. NATIVE DEFI & AMM",
        content: (
            <>
                <h2>THE SOVEREIGN EXCHANGE</h2>
                <p>Lattice Arcade implements high-velocity financial tools directly in the consensus layer.</p>
                <div className="tech-stack">
                    <div className="tech-item">
                        <h4>ON-CHAIN AMM (x * y = k)</h4>
                        <p>A native Constant Product Market Maker is integrated into the Go engine. Swap BOB for simulated assets trustlessly with real-time price impact.</p>
                    </div>
                    <div className="tech-item">
                        <h4>ATOMIC SWAPS (HTLC)</h4>
                        <p>Hashed Time-Lock Contracts allow peer-to-peer asset exchange between separate account chains without intermediaries.</p>
                    </div>
                    <div className="tech-item">
                        <h4>STAKING & YIELD</h4>
                        <p>Proof-of-Stake logic allows you to lock tokens to secure the lattice, earning 12.5% APY and boosting your Quadratic Voting power.</p>
                    </div>
                </div>
            </>
        )
    },
    SECURITY: {
        title: "2. INSTITUTIONAL SECURITY",
        content: (
            <>
                <h2>SHARED SOVEREIGNTY</h2>
                <p>The Block Lattice is designed for mission-critical asset management.</p>
                <div className="tech-stack">
                    <div className="tech-item">
                        <h4>MULTI-SIG SHARED VAULTS</h4>
                        <p>Initialize collective accounts that require M-of-N cryptographic signatures to authorize any transaction.</p>
                    </div>
                    <div className="tech-item">
                        <h4>MNEMONIC HARDENING</h4>
                        <p>Sovereign identities are derived from 12-word seed phrases, allowing for 100% portable and recoverable wealth.</p>
                    </div>
                    <div className="tech-item">
                        <h4>CONSENSUS AUTO-SYNC</h4>
                        <p>Nodes are self-healing, automatically repairing their own ledger history via P2P gossip and block delta syncing.</p>
                    </div>
                </div>
            </>
        )
    },
    DAG: {
        title: "3. ASYNCHRONOUS ARCHITECTURE",
        content: (
            <>
                <h2>BEYOND THE BLOCKCHAIN</h2>
                <p>
                    Instead of a single global chain, Lattice Arcade uses a Directed Acyclic Graph (DAG) of account chains.
                </p>
                <h3>ADVANTAGES</h3>
                <ul>
                    <li><strong>Infinite Scalability:</strong> Transactions settle asynchronously without global bottlenecks.</li>
                    <li><strong>State Roots:</strong> Every node maintains a cumulative network state hash for total accountability.</li>
                    <li><strong>Feeless:</strong> Standard transfers require no gas, only a valid SPoRA storage proof.</li>
                </ul>
            </>
        )
    },
    ZK: {
        title: "4. ZK PROVING (SP1)",
        content: (
            <>
                <h2>REAL ZERO-KNOWLEDGE PROOF-OF-PLAY</h2>
                <p>
                    Minting can carry a real Succinct SP1 (RISC-V) proof of your game trace instead of only a statistical audit.
                    The full chain runs locally: prover sidecar, verifier daemon, and the game server that checks the proof.
                </p>
                <div className="tech-stack">
                    <div className="tech-item">
                        <h4>PROVER SIDECAR (PORT 9824)</h4>
                        <p>Start with scripts/start-sp1-prover.ps1. When it is running, MINT TOKENS automatically asks it to prove your replay (this takes minutes of CPU time). Without it, minting falls back to the AI Oracle audit.</p>
                    </div>
                    <div className="tech-item">
                        <h4>VERIFIER DAEMON (PORT 9823)</h4>
                        <p>Start with scripts/start-sp1-daemon.ps1 (or launch everything with start.ps1 -WithSp1Daemon). It verifies compressed SP1 proofs in about a second and auto-recovers after a WSL restart on the next native submission.</p>
                    </div>
                    <div className="tech-item">
                        <h4>CHECK IT YOURSELF</h4>
                        <p>Open Network Ops → System Status: the SP1 VERIFIER DAEMON and SP1 PROVER SIDECAR cards show live status. They read OFFLINE for the first ~2 minutes after launch while SP1 setup runs.</p>
                    </div>
                </div>
            </>
        )
    },
    TOKENOMICS: {
        title: "5. THE ARCADE ECONOMY",
        content: (
            <>
                <h2>WHITE-MAGIC TOKENOMICS</h2>
                <p>The economy enforces economic velocity through mathematical decay.</p>
                <ul>
                    <li><strong>Demurrage:</strong> 0.01%/min balance decay prevents stagnant hoarding and forces circulation.</li>
                    <li><strong>Quadratic Voting:</strong> DAO power is calculated as SQRT(Balance), preventing whale dominance.</li>
                    <li><strong>Proof-of-Play:</strong> The only way to mint new supply is through human skill and ZK-proofs.</li>
                </ul>
            </>
        )
    },
    FHE: {
        title: "6. NATIVE-GO FHE BLIND SCORING",
        content: (
            <>
                <h2>PRIVACY BY DEFAULT: GO-NATIVE FHE</h2>
                <p>
                    Blind scoring lets the network compute on your game score WITHOUT ever seeing it. Your browser
                    encrypts the score, a blind oracle evaluates <strong>(score + bonus) × factor</strong> on the ciphertext,
                    and only you decrypt the result. The server structurally cannot learn your raw score.
                </p>
                <div className="tech-stack">
                    <div className="tech-item">
                        <h4>GO-NATIVE ENGINE (LATTIGO BGV)</h4>
                        <p>The pure-Go FHE engine (go-fhe) runs a real BGV homomorphic scheme — the Go-native replacement for the old node-seal bridge. It computes (score + bonus) × factor exactly, matching the legacy JS oracle.</p>
                    </div>
                    <div className="tech-item">
                        <h4>BLIND ORACLE (PORT 4010)</h4>
                        <p>The go-fhe service holds NO secret key — it evaluates ciphertexts without ever being able to decrypt them. This is the trust split: you encrypt, the oracle computes blindly, you decrypt.</p>
                    </div>
                    <div className="tech-item">
                        <h4>TRY IT LIVE</h4>
                        <p>Open Network Ops → System Status → "Go-Native FHE Blind-Scoring Lab": enter a score and watch it encrypt in-browser (Go→WASM), get blindly evaluated, and decrypt — without the oracle ever seeing your number. The game's Test FHE button runs the same path (with a node-seal fallback).</p>
                    </div>
                </div>
            </>
        )
    },
    SURFACE: {
        title: "7. SURFACE MODES & LAYOUTS",
        content: (
            <>
                <h2>ONE SURFACE, THREE DENSITIES</h2>
                <p>
                    The console defaults to a competitor-familiar wallet, swap, explorer, and help surface.
                    The full sovereign stack (arcade minting, storage, FHE lab, chain integrity, casino, quadratic DAO)
                    stays one switch away — nothing is deleted, only grouped behind the mode toggle.
                </p>
                <div className="tech-stack">
                    <div className="tech-item">
                        <h4>STANDARD / ADVANCED SWITCH</h4>
                        <p>Use the Navigation toggle to flip modes. Standard is the default and persists in localStorage; advanced routes redirect to Wallet while in standard mode.</p>
                    </div>
                    <div className="tech-item">
                        <h4>LAYOUT DENSITIES</h4>
                        <p>Use the LAYOUT cycler (COMMAND → COMPACT → GUIDED) to change density. Guided shows an 8-step strip; the choice persists as bobcoin.layoutVariant. Resting default is command-driven.</p>
                    </div>
                    <div className="tech-item">
                        <h4>FIAT & SERVICE URLS</h4>
                        <p>BUY WITH CARD stays disabled until a third-party provider is picked — no redirect, key, or custody touch. Service URLs follow VITE_* overrides (lattice, game, signaling, supernode, prover, FHE) with localhost defaults.</p>
                    </div>
                </div>
            </>
        )
    }
};

export function Manual() {
    const [activeSection, setActiveSection] = useState('INTRO');

    const handleNext = () => {
        const keys = Object.keys(SECTIONS);
        const idx = keys.indexOf(activeSection);
        if (idx < keys.length - 1) {
            setActiveSection(keys[idx + 1]);
        } else {
            // Reached the end! Unlock Achievement
            try {
                const stored = localStorage.getItem('lattice_arcade_wallet');
                if (stored) checkAndUnlock('LATTICE_SCHOLAR', JSON.parse(stored), []);
                alert("SOVEREIGN EDUCATION COMPLETE. ACHIEVEMENT UNLOCKED.");
            } catch { /* storage errors are non-fatal for the achievement */ }
        }
    };

    return (
        <div className="manual-container">
            <div className="manual-sidebar">
                <div className="sidebar-header">DOCS v6.1.0</div>
                {Object.keys(SECTIONS).map(key => (
                    <button
                        type="button"
                        key={key}
                        className={`sidebar-btn ${activeSection === key ? 'active' : ''}`}
                        onClick={() => setActiveSection(key)}
                        title={`Read the ${key} chapter of the protocol manual`}
                    >
                        {SECTIONS[key].title}
                    </button>
                ))}
            </div>
            <div className="manual-content">
                <div className="content-scroll">
                    {SECTIONS[activeSection].content}
                    <div style={{marginTop: '3rem', borderTop: '1px solid #333', paddingTop: '2rem', textAlign: 'right'}}>
                        <button type="button" className="cyber-button" title="Continue to the next manual chapter" onClick={handleNext}>
                            {activeSection === 'SURFACE' ? 'COMPLETE INITIATION' : 'NEXT CHAPTER'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
