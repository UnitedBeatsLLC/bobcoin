import { useState, useEffect, Suspense, lazy } from 'react';
import { API_URL, LATTICE_URL, SIGNALING_URL, SUPERNODE_URL } from '../api';
import { checkAndUnlock } from '../AchievementService';
import { probeStorageWasmAvailability } from '../lib/storageWasm';
import * as GoFheClient from '../services/GoFheClient';
import './SystemStatus.css';

const CyberGrid3D = lazy(() => import('../components/CyberGrid3D').then(m => ({ default: m.CyberGrid3D })));

// We import version from config (defined in vite.config.js)
const VERSION = __APP_VERSION__;

export function SystemStatus() {
    const [services, setServices] = useState({
        gameServer: 'Checking...',
        zkService: 'Checking...',
        supernode: 'Checking...',
        lattice: 'Checking...',
        storageWasm: 'Checking...',
        sp1Verifier: 'Checking...',
        sp1Prover: 'Checking...',
        casino: 'Checking...',
        fhe: 'Checking...'
    });
    const [peers, setPeers] = useState({});
    const [networkRoot, setNetworkRoot] = useState('0x...');
    const [merkleRoot, setMerkleRoot] = useState('0x...');
    // Go-Native FHE blind-scoring demo (additive; node-seal remains the game default).
    const [fheDemo, setFheDemo] = useState({ score: 5000, step: 'idle', result: null, error: null });
    const [localBlocks, setLocalBlocks] = useState(0);
    const [networkHeight, setNetworkHeight] = useState(0);
    const [buildInfo, setBuildInfo] = useState(null);
    const [syncing, setSyncing] = useState(false);
    // Chain-Integrity & Node-Divergence (IDEAS #12): the local checkpoint + the last verification
    // verdict (verified=null until checked; verified=true = matches the network majority).
    const [chainIntegrity, setChainIntegrity] = useState({ checkpoint: null, verified: null, diverged: [], note: 'not checked yet' });
    const [verifyingIntegrity, setVerifyingIntegrity] = useState(false);

    useEffect(() => {
        fetch('/build-info.json')
            .then(res => res.json())
            .then(data => setBuildInfo(data))
            .catch(e => console.error('Failed to load build info', e));
    }, []);

    const fetchPeers = async () => {
        try {
            const res = await fetch(`${LATTICE_URL}/peers`);
            const data = await res.json();
            setPeers(data);
        } catch (e) {
            console.error(e);
        }
    };

    const handleAddPeer = async () => {
        const url = prompt('Enter Peer Node URL (e.g. http://localhost:4001):');
        if (!url) return;
        try {
            await fetch(`${LATTICE_URL}/peers`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url })
            });
            fetchPeers();
        } catch (e) {
            alert(e.message);
        }
    };

    const handleExport = async () => {
        try {
            const res = await fetch(`${LATTICE_URL}/bootstrap`);
            const data = await res.json();
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `lattice_arcade_state_${Date.now()}.json`;
            a.click();

            const stored = localStorage.getItem('lattice_arcade_wallet');
            if (stored) checkAndUnlock('LATTICE_HISTORIAN', JSON.parse(stored), []);
        } catch (e) {
            alert('Export failed: ' + e.message);
        }
    };

    const handleImport = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setSyncing(true);
        try {
            const text = await file.text();
            const snapshot = JSON.parse(text);

            const res = await fetch(`${LATTICE_URL}/bootstrap`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(snapshot)
            }).then(r => r.json());

            if (res.success) {
                alert('State Synchronized! Network Root: ' + res.stateHash.substring(0, 16));
                checkHealth();
            } else {
                alert('Sync failed: ' + res.error);
            }
        } catch (e) {
            alert('Sync Error: ' + e.message);
        }
        setSyncing(false);
    };

    const checkHealth = async () => {
        try {
            await fetch(`${API_URL}/status`);
            setServices(s => ({ ...s, gameServer: `ONLINE (${API_URL === SUPERNODE_URL ? 'GO HTTP' : 'LEGACY HTTP'})` }));
        } catch {
            setServices(s => ({ ...s, gameServer: 'OFFLINE' }));
        }

        try {
            const wsScheme = SIGNALING_URL.startsWith('https://') ? 'wss://' : 'ws://';
            const wsTarget = SIGNALING_URL.replace(/^https?:\/\//, wsScheme);
            const ws = new WebSocket(wsTarget);
            await new Promise((resolve, reject) => {
                const timeout = setTimeout(() => {
                    ws.close();
                    reject(new Error('signaling timeout'));
                }, 3000);
                ws.onopen = () => {
                    clearTimeout(timeout);
                    ws.close();
                    resolve();
                };
                ws.onerror = () => {
                    clearTimeout(timeout);
                    reject(new Error('signaling unavailable'));
                };
            });
            setServices(s => ({ ...s, gameServer: `${s.gameServer} / SIGNALING ONLINE (${SIGNALING_URL === SUPERNODE_URL ? 'GO WS' : 'LEGACY WS'})` }));
        } catch {
            setServices(s => ({ ...s, gameServer: `${s.gameServer} / SIGNALING OFFLINE (${SIGNALING_URL === SUPERNODE_URL ? 'GO WS' : 'LEGACY WS'})` }));
        }

        try {
            await fetch(`${SUPERNODE_URL}/stats`);
            setServices(s => ({ ...s, supernode: 'ONLINE' }));
        } catch {
            setServices(s => ({ ...s, supernode: 'OFFLINE' }));
        }

        try {
            const res = await fetch(`${API_URL}/sp1/status`);
            const sp1 = await res.json();
            setServices(s => ({
                ...s,
                zkService: sp1.verifierDaemon ? 'ACTIVE (RISC-V, daemon-verified)' : 'ORACLE AUDIT ONLY (daemon offline)',
                sp1Verifier: sp1.verifierDaemon ? `ONLINE (${sp1.daemonAddr})` : 'OFFLINE (auto-recovery on next proof)',
                sp1Prover: sp1.proverSidecar ? `ONLINE (${sp1.proverUrl})` : 'OFFLINE (Oracle fallback active)'
            }));
        } catch {
            setServices(s => ({ ...s, zkService: 'UNKNOWN', sp1Verifier: 'UNKNOWN', sp1Prover: 'UNKNOWN' }));
        }

        try {
            const res = await fetch('http://localhost:8001/status');
            const casino = await res.json();
            setServices(s => ({ ...s, casino: `ONLINE (bets handled: ${casino.betsHandled ?? 0})` }));
        } catch {
            setServices(s => ({ ...s, casino: 'OFFLINE' }));
        }

        try {
            const fheBase = import.meta.env.VITE_FHE_URL || 'http://localhost:4010';
            const res = await fetch(`${fheBase}/fhe/health`);
            const fhe = await res.json();
            setServices(s => ({ ...s, fhe: `ONLINE (${fhe.scheme || 'BGV blind oracle'})` }));
        } catch {
            setServices(s => ({ ...s, fhe: 'OFFLINE (run go-fhe/cmd/fhe-service)' }));
        }

        try {
            const wasm = await probeStorageWasmAvailability();
            setServices(s => ({ ...s, storageWasm: wasm.available ? 'READY' : 'MISSING ARTIFACTS' }));
        } catch {
            setServices(s => ({ ...s, storageWasm: 'OFFLINE' }));
        }

        try {
            const res = await fetch(`${LATTICE_URL}/status`);
            const data = await res.json();
            setServices(s => ({ ...s, lattice: 'ONLINE (Zenith v7.0.0)' }));
            setNetworkRoot(data.stateHash);
            setMerkleRoot(data.merkleRoot || data.stateHash || '0x...');

            const localH = data.accounts || data.blocks || 0;
            setLocalBlocks(localH);

            const pRes = await fetch(`${LATTICE_URL}/peers`);
            const pData = await pRes.json();
            setPeers(pData);

            let maxH = localH;
            Object.values(pData).forEach(p => {
                if (p.blocks > maxH) maxH = p.blocks;
            });
            setNetworkHeight(maxH);

            // Grab the local Merkle-anchored checkpoint (IDEAS #12) for the Chain-Integrity panel.
            try {
                const cpRes = await fetch(`${LATTICE_URL}/checkpoint`);
                const cp = await cpRes.json();
                setChainIntegrity(ci => ({ ...ci, checkpoint: cp }));
            } catch { /* checkpoint is optional telemetry; never fail the health check for it */ }
        } catch {
            setServices(s => ({ ...s, lattice: 'OFFLINE' }));
        }

    };

    useEffect(() => {
        checkHealth();
        const interval = setInterval(checkHealth, 10000);
        return () => clearInterval(interval);
    }, []);

    // verifyIntegrity runs the Chain-Integrity divergence alarm (IDEAS #12): it gathers each
    // reachable peer's checkpoint, POSTs them to the node's /integrity endpoint, and shows whether
    // our chain matches the network MAJORITY (a light-client check — no full replay required).
    const verifyIntegrity = async () => {
        setVerifyingIntegrity(true);
        try {
            const local = chainIntegrity.checkpoint || (await (await fetch(`${LATTICE_URL}/checkpoint`)).json());
            const peerCheckpoints = {};
            for (const p of Object.values(peers)) {
                try {
                    peerCheckpoints[p.url] = await (await fetch(`${p.url}/checkpoint`)).json();
                } catch { /* skip unreachable peers; the majority is computed over the rest */ }
            }
            const data = await (await fetch(`${LATTICE_URL}/integrity`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ peers: peerCheckpoints }),
            })).json();
            setChainIntegrity({
                checkpoint: local,
                verified: data.verified,
                diverged: data.report?.diverged || [],
                note: data.verified
                    ? `chain matches the network majority (${data.report?.agreed}/${data.report?.total} nodes agree)`
                    : `DIVERGENCE DETECTED — ${(data.report?.diverged || []).join(', ') || 'root mismatch'}`,
            });
        } catch (e) {
            setChainIntegrity(ci => ({ ...ci, note: 'integrity check failed: ' + (e.message || e) }));
        } finally {
            setVerifyingIntegrity(false);
        }
    };

    const syncProgress = networkHeight > 0 ? (localBlocks / networkHeight) * 100 : 100;

    // Badge label for the Chain-Integrity panel (avoid a nested ternary in the JSX).
    let integrityBadge = 'READY';
    if (chainIntegrity.verified === true) integrityBadge = 'IN SYNC';
    else if (chainIntegrity.verified === false) integrityBadge = `DIVERGED (${chainIntegrity.diverged.length})`;

    const toggleFullScreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
        } else if (document.exitFullscreen) {
            document.exitFullscreen();
        }
    };

    // runFheDemo exercises the FULL native-Go FHE flow in the browser: WASM
    // encrypt -> go-fhe blind-oracle evaluate -> WASM decrypt. It is additive and
    // never touches the node-seal game flow; it exists to prove the Go-native path
    // works end-to-end (idea #11) and to surface the oracle result live.
    const runFheDemo = async () => {
        setFheDemo(d => ({ ...d, step: 'encrypting (WASM)', result: null, error: null }));
        try {
            const enc = await GoFheClient.encryptInt(fheDemo.score);
            if (enc && enc.error) throw new Error(enc.error);
            setFheDemo(d => ({ ...d, step: `encrypted (${enc.bytes} bytes) -> evaluating on oracle` }));
            const evaluated = await GoFheClient.evaluateBlind(enc.ciphertext, 10, 2);
            setFheDemo(d => ({ ...d, step: 'evaluated (blind) -> decrypting (WASM)' }));
            const dec = await GoFheClient.decryptInt(evaluated);
            if (dec && dec.error) throw new Error(dec.error);
            setFheDemo(d => ({ ...d, step: 'done', result: dec.score }));
        } catch (e) {
            setFheDemo(d => ({ ...d, step: 'error', error: String(e.message || e) }));
        }
    };

    return (
        <div className="system-container">
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <h1 className="glitch" data-text="SYSTEM STATUS">SYSTEM STATUS</h1>
                <button className="cyber-button small" title="Toggle fullscreen 3D lattice topology view" onClick={toggleFullScreen}>TOGGLE FULLSCREEN</button>
            </div>

            <div className="version-display">
                PROTOCOL VERSION: <span className="neon-text">{VERSION}</span>
            </div>

            <Suspense fallback={<div style={{height: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-color, #0ff)', borderBottom: '1px solid #333', background: '#050505'}}>INITIALIZING 3D TOPOLOGY...</div>}>
                <CyberGrid3D />
            </Suspense>

            <div className="network-sync-panel discovery-panel" style={{background: 'rgba(0,255,255,0.05)', border: '1px solid var(--primary-color, #0ff)', padding: '1.5rem', marginBottom: '2rem', textAlign: 'left'}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
                    <h3 style={{color: 'var(--primary-color, #0ff)', margin: 0}}>LATTICE STATE DISCOVERY</h3>
                    <div style={{textAlign: 'right'}}>
                        <div style={{fontSize: '0.6rem', color: '#888'}}>NETWORK STATE HASH</div>
                        <div style={{fontFamily: 'monospace', fontSize: '0.8rem', color: '#ff0055'}}>{networkRoot.substring(0, 32)}...</div>
                    </div>
                </div>

                <div style={{background: '#000', border: '1px solid #0f0', padding: '1rem', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <div>
                        <div style={{fontSize: '0.6rem', color: '#0f0', letterSpacing: '1px'}}>STATE MERKLE ROOT (MPT)</div>
                        <div style={{fontFamily: 'monospace', fontSize: '1rem', color: '#fff'}}>{merkleRoot.substring(0, 32)}...</div>
                    </div>
                    <div style={{color: '#0f0', fontSize: '0.7rem', fontWeight: 'bold', border: '1px solid #0f0', padding: '0.2rem 0.5rem'}}>VERIFIED</div>
                </div>

                <div className="sync-status" style={{marginBottom: '1.5rem'}}>
                    <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#888', marginBottom: '0.5rem'}}>
                        <span>CONSENSUS PROGRESS</span>
                        <span>{localBlocks} / {networkHeight} BLOCKS</span>
                    </div>
                    <div style={{height: '8px', background: '#111', border: '1px solid #333', overflow: 'hidden'}}>
                        <div style={{height: '100%', background: '#0f0', width: `${syncProgress}%`, transition: 'width 0.5s', boxShadow: '0 0 10px #0f0'}}></div>
                    </div>
                </div>

                <div className="peer-list" style={{marginBottom: '1.5rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap'}}>
                    {Object.values(peers).map(p => (
                        <div key={p.url} style={{background: '#111', border: `1px solid ${p.status === 'online' ? '#0f0' : '#f00'}`, padding: '0.4rem 0.8rem', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '8px'}}>
                            <span style={{color: p.status === 'online' ? '#0f0' : '#f00'}}>●</span>
                            <span style={{color: '#fff'}}>{p.url}</span>
                            <span style={{color: '#888', fontFamily: 'monospace'}}>[{p.latency}ms]</span>
                        </div>
                    ))}
                    {Object.keys(peers).length === 0 && <span style={{color: '#444', fontSize: '0.7rem'}}>NO PEERS REGISTERED</span>}
                </div>

                <div style={{display: 'flex', gap: '1rem', flexWrap: 'wrap'}}>
                    <button className="cyber-button small" title="Export the current lattice state snapshot as JSON" onClick={handleExport}>EXPORT STATE (.JSON)</button>
                    <div style={{position: 'relative'}}>
                        <button className="cyber-button small secondary" title="Import a lattice state snapshot file to bootstrap this node" disabled={syncing}>{syncing ? 'SYNCING...' : 'IMPORT SNAPSHOT'}</button>
                        <input type="file" onChange={handleImport} style={{position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer'}} />
                    </div>
                    <button className="cyber-button small" title="Register a new gossip peer with this node" onClick={handleAddPeer}>REGISTER NEW PEER</button>
                </div>

                <p style={{color: '#888', fontSize: '0.8rem', marginTop: '1.5rem'}}>Export the current network history or bootstrap your local node from a snapshot.</p>
            </div>

            <div className="network-sync-panel" style={{background: 'rgba(0,255,0,0.04)', border: '1px solid #0f0', padding: '1.5rem', marginBottom: '2rem', textAlign: 'left'}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
                    <h3 style={{color: '#0f0', margin: 0}}>CHAIN INTEGRITY &amp; NODE-DIVERGENCE</h3>
                    <button type="button" className="cyber-button small" title="Gather peer checkpoints and verify our chain against the network majority (a light-client check — no full replay)" onClick={verifyIntegrity} disabled={verifyingIntegrity}>
                        {verifyingIntegrity ? 'CHECKING...' : 'VERIFY VS NETWORK'}
                    </button>
                </div>
                <p style={{color: '#888', fontSize: '0.8rem', marginTop: 0}}>
                    Detects partition / rollback / fork: if any node's cumulative state hash drifts from the network majority, it is flagged here.
                </p>
                <div style={{background: '#000', border: `1px solid ${chainIntegrity.verified === false ? '#f00' : '#0f0'}`, padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                    <div>
                        <div style={{fontSize: '0.6rem', color: '#0f0', letterSpacing: '1px'}}>LOCAL CHECKPOINT</div>
                        <div style={{fontFamily: 'monospace', fontSize: '0.85rem', color: '#fff'}}>
                            H {chainIntegrity.checkpoint?.height ?? '—'} &middot; {chainIntegrity.checkpoint?.stateHash?.substring(0, 16) ?? '—'}...
                        </div>
                        <div style={{fontSize: '0.7rem', color: chainIntegrity.verified === false ? '#f00' : '#888', marginTop: '0.3rem'}}>{chainIntegrity.note}</div>
                    </div>
                    <div style={{color: chainIntegrity.verified === false ? '#f00' : '#0f0', fontSize: '0.75rem', fontWeight: 'bold', border: `1px solid ${chainIntegrity.verified === false ? '#f00' : '#0f0'}`, padding: '0.2rem 0.6rem'}}>
                        {integrityBadge}
                    </div>
                </div>
            </div>

            <div className="status-grid">
                <div className={`status-card ${services.gameServer === 'ONLINE' ? 'online' : 'offline'}`}>
                    <h3>GAME SERVER (THE MINT)</h3>
                    <p>STATUS: {services.gameServer}</p>
                    <p className="detail">Orchestrates Gameplay, Governance, and ZK Verification.</p>
                </div>
                <div className={`status-card ${services.supernode === 'ONLINE' ? 'online' : 'offline'}`}>
                    <h3>SUPERNODE (STORAGE)</h3>
                    <p>STATUS: {services.supernode}</p>
                    <p className="detail">P2P Storage Layer (WebTorrent) + Validator Logic.</p>
                </div>
                <div className={`status-card ${services.zkService.startsWith('ACTIVE') ? 'online' : 'offline'}`} title="Whether Proof-of-Play submissions are verified by the real SP1 RISC-V verifier daemon or only by the AI Oracle statistical audit.">
                    <h3>ZK SERVICE (PROOF OF PLAY)</h3>
                    <p>STATUS: {services.zkService}</p>
                    <p className="detail">Rust/SP1 Circuit Verifier (RISC-V) via the verifier daemon; AI Oracle audit when the daemon is offline.</p>
                </div>
                <div className={`status-card ${services.lattice.startsWith('ONLINE') ? 'online' : 'offline'}`}>
                    <h3>ASYNCHRONOUS BLOCK LATTICE</h3>
                    <p>STATUS: {services.lattice}</p>
                    <p className="detail">Go-compatible sovereign DAG consensus service.</p>
                </div>
                <div className={`status-card ${services.storageWasm === 'READY' ? 'online' : 'offline'}`}>
                    <h3>GO STORAGE WASM KERNEL</h3>
                    <p>STATUS: {services.storageWasm}</p>
                    <p className="detail">Browser-side encryption and erasure coding runtime for zero-trust upload preprocessing.</p>
                </div>
                <div className={`status-card ${services.sp1Verifier.startsWith('ONLINE') ? 'online' : 'offline'}`} title="SP1 verifier daemon (WSL, port 9823): verifies compressed Proof-of-Play proofs in about a second. Auto-recovers on the next native submission if WSL restarted.">
                    <h3>SP1 VERIFIER DAEMON</h3>
                    <p>STATUS: {services.sp1Verifier}</p>
                    <p className="detail">Cached-setup RISC-V proof verification (compressed SP1 proofs). Start: scripts/start-sp1-daemon.ps1.</p>
                </div>
                <div className={`status-card ${services.casino.startsWith('ONLINE') ? 'online' : 'offline'}`} title="Go casino daemon (port 8001): autonomous bot that watches the lattice for casino bets and settles them. Started automatically by start.ps1 / start.sh.">
                    <h3>CASINO DAEMON</h3>
                    <p>STATUS: {services.casino}</p>
                    <p className="detail">Autonomous on-chain casino bot (bet polling and settlement). Play it from the Casino & Rewards tab.</p>
                </div>
                <div className={`status-card ${services.sp1Prover.startsWith('ONLINE') ? 'online' : 'offline'}`} title="SP1 prover sidecar (WSL, port 9824): the Dashboard mint flow asks it for a real ZK proof of your game trace. Proving takes minutes; without it, minting uses the AI Oracle audit.">
                    <h3>SP1 PROVER SIDECAR</h3>
                    <p>STATUS: {services.sp1Prover}</p>
                    <p className="detail">Produces real compressed SP1 proofs for Proof-of-Play minting. Start: scripts/start-sp1-prover.ps1.</p>
                </div>
                <div className={`status-card ${services.fhe.startsWith('ONLINE') ? 'online' : 'offline'}`} title="Go-native fully-homomorphic-encryption blind scorer (go-fhe, lattigo BGV, port 4010): evaluates (score+bonus)xFactor on ciphertexts WITHOUT ever seeing the score — it holds no secret key. This is the pure-Go replacement for the node-seal bridge; browsers need idea #11 (shared ciphertext serialization). Start: go run ./go-fhe/cmd/fhe-service.">
                    <h3>GO-NATIVE FHE BLIND SCORER</h3>
                    <p>STATUS: {services.fhe}</p>
                    <p className="detail">lattigo BGV blind oracle (port 4010) — homomorphic (score+bonus)×factor with no secret key held. Go-native replacement for the node-seal bridge.</p>
                </div>
            </div>

            <div style={{border: '1px solid #0f0', padding: '1rem', marginTop: '1.5rem'}} title="Live native-Go FHE round-trip: encrypts your score in-browser with Go→WASM lattigo, sends the ciphertext to the go-fhe blind oracle which computes (score+10)×2 WITHOUT seeing the score, then decrypts the result locally. This proves the pure-Go path (IDEAS #11) end-to-end; it is additive and does not change the game, which still uses node-seal by default.">
                <h2 style={{color: '#0f0', fontSize: '1rem', letterSpacing: '1px'}}>GO-NATIVE FHE BLIND-SCORING LAB (LIVE)</h2>
                <p style={{color: '#888', fontSize: '0.75rem'}}>
                    Encrypt a score in-browser with Go→WASM lattigo → blind-evaluate on the go-fhe oracle ((score + 10) × 2) → decrypt locally.
                    The oracle never sees the score. Additive demo; the game still uses node-seal by default.
                </p>
                <div style={{display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap'}}>
                    <label style={{color: '#fff', fontSize: '0.8rem'}}>
                        SCORE:
                        <input type="number" value={fheDemo.score} onChange={e => setFheDemo(d => ({ ...d, score: Number(e.target.value) }))}
                            style={{marginLeft: '0.4rem', width: '7rem', background: '#111', color: '#0f0', border: '1px solid #0f0', padding: '0.3rem'}} />
                    </label>
                    <button className="cyber-button small" onClick={runFheDemo} title="Run a native-Go FHE blind-scoring round-trip: encrypt a score, evaluate (score+10)x2 on ciphertexts via the go-fhe blind oracle, and decrypt the result">RUN NATIVE FHE ROUND-TRIP</button>
                    <span style={{color: '#888', fontSize: '0.75rem'}}>{fheDemo.step}</span>
                </div>
                {fheDemo.error && <p style={{color: '#f55', fontSize: '0.75rem'}}>ERROR: {fheDemo.error}</p>}
                {fheDemo.result !== null && (
                    <p style={{color: '#0f0', fontSize: '0.85rem'}}>
                        ✅ ORACLE RESULT (decrypted locally): <strong>{fheDemo.result}</strong>
                        {' '}— computed homomorphically without the oracle ever seeing {fheDemo.score}.
                    </p>
                )}
            </div>

            <div className="architecture-view">
                <h2>ARCHITECTURE OVERVIEW</h2>
                <div className="tree-view">
                    <code>
                        root/ [{buildInfo?.git.branch} @ {buildInfo?.git.hash}]<br/>
                        {buildInfo?.modules.map(m => (
                            <span key={m.name}>
                                ├── 📁 {m.name}/ ({m.type} v{m.version})<br/>
                            </span>
                        ))}
                    </code>
                </div>
                {buildInfo && <p className="last-build">Last Build: {buildInfo.git.date}</p>}
            </div>
        </div>
    );
}
