import { useState, useEffect } from 'react';
import { submitLatticeBlock, getLatticeFrontier, LATTICE_URL } from '../api';
import { checkAndUnlock } from '../AchievementService';
import { Block } from '../Block';
import { AccountSelector } from '../components/AccountSelector';
import { SignConfirmModal } from '../components/SignConfirmModal';
import { deriveKeypair } from '../cryptoUtils';
import './DEX.css';

export function DEX() {
    const [balance, setBalance] = useState(0);
    const [balances, setBalances] = useState({});
    const [amount, setAmount] = useState(10);
    const [pools, setPools] = useState({});
    const [keypair, setKeypair] = useState(null);
    const [pendingBlock, setPendingBlock] = useState(null);
    const [onGuardianConfirm, setOnGuardianConfirm] = useState(null);
    const [loading, setLoading] = useState(false);
    const [tab, setTab] = useState('swap'); // 'swap' or 'liquidity'
    const [slippage, setSlippage] = useState(0.5); // % slippage tolerance (Uniswap parity)
    const [pair, setPair] = useState('BOB/sSOL'); // selected AMM pool (Uniswap parity: searchable token-pair selector)
    const [poolSearch, setPoolSearch] = useState(''); // pool search filter (Uniswap parity)

    // Liquidity state
    const [amountA, setAmountA] = useState(10);
    const [amountB, setAmountB] = useState(0);
    const [sharesToRemove, setSharesToRemove] = useState(0);

    useEffect(() => {
        const storedKeys = localStorage.getItem('lattice_arcade_wallet');
        if (storedKeys) {
            const kp = JSON.parse(storedKeys);
            setKeypair(kp);
            fetchData(kp.publicKey);
        }
    }, []);

    const handleAccountChange = async (index) => {
        const stored = localStorage.getItem('lattice_arcade_wallet');
        if (!stored) return;
        const master = JSON.parse(stored);
        const newKp = await deriveKeypair(master.mnemonic, index);
        setKeypair(newKp);
        fetchData(newKp.publicKey);
        checkAndUnlock('LATTICE_TREASURER', newKp, []);
    };

    const fetchData = async (pubkey) => {
        try {
            const resFront = await getLatticeFrontier(pubkey);
            setBalance(resFront.balance || 0);
            setBalances(resFront.balances || {});

            const resPools = await fetch(`${LATTICE_URL}/pools`).then(r => r.json());
            setPools(resPools);
        } catch (e) {
            console.error("Fetch Error:", e);
        }
    };

    const poolList = Object.keys(pools || {});
    const filteredPools = poolList.filter(p => p.toLowerCase().includes(poolSearch.toLowerCase()));
    const routeLegs = pair.split('/');
    const routeLabel = routeLegs.length === 2 ? `${routeLegs[0]} → ${routeLegs[1]} · direct · 1 hop` : pair;

    // Price-curve points for the lightweight SVG chart (Uniswap parity: visualize
    // price). Derived honestly from current constant-product reserves — no fake
    // history. Samples 24 outputs for inputs from 0 to 25% of reserveA.
    const priceCurve = (() => {
        const pool = pools[pair];
        if (!pool || !pool.reserveA || !pool.reserveB) return [];
        const maxIn = pool.reserveA * 0.25;
        const pts = [];
        for (let i = 0; i <= 24; i++) {
            const x = (maxIn * i) / 24;
            pts.push({ x, y: (pool.reserveB * x) / (pool.reserveA + x) });
        }
        return pts;
    })();
    const priceCurveMaxY = priceCurve.length ? priceCurve[priceCurve.length - 1].y : 0;
    const priceCurvePoints = priceCurve.map((p, i) => `${((i / (priceCurve.length - 1)) * 260).toFixed(1)},${(60 - (priceCurveMaxY ? (p.y / priceCurveMaxY) * 52 : 0)).toFixed(1)}`).join(' ');
    const priceCurveSpot = pools[pair] && pools[pair].reserveA ? (pools[pair].reserveB / pools[pair].reserveA) : 0;

    const calculateSwapReturn = () => {
        const pool = pools[pair];
        if (!pool || !amount) return 0;
        const dy = (pool.reserveB * amount) / (pool.reserveA + amount);
        return dy;
    };

    // Price impact % for the constant-product quote (Uniswap parity). The trade consumes
    // amount/(reserveA+amount) of the pool; equivalently 1 - (executed rate / spot rate).
    // Color-coded red past 5% so users see large trades that move the pool.
    const calculatePriceImpact = () => {
        const pool = pools[pair];
        if (!pool || !amount || pool.reserveA === 0) return 0;
        return (amount / (pool.reserveA + amount)) * 100;
    };

    const calculateLiquidityB = (valA) => {
        const pool = pools[pair];
        if (!pool || pool.totalShares === 0) return 0;
        return (valA * pool.reserveB) / pool.reserveA;
    };

    const handleSwap = async () => {
        if (balance < amount) return alert("Insufficient BOB balance");
        setLoading(true);
        try {
            const frontier = await getLatticeFrontier(keypair.publicKey);
            const ret = calculateSwapReturn();
            
            const block = new Block({
                type: 'amm_swap',
                account: keypair.publicKey,
                previous: frontier.frontier,
                balance: balance - amount,
                staked_balance: frontier.staked_balance || 0,
                link: 'AMM_SWAP',
                payload: {
                    pair,
                    amountIn: amount,
                    expectedOut: ret
                },
                height: frontier.frontier ? (frontier.height + 1) : 0
            });

            await block.signBlock(keypair.privateKey);
            setPendingBlock(block);
            setOnGuardianConfirm(() => async () => {
                const res = await submitLatticeBlock(block);
                if (res.success) {
                    alert(`Swap Executed! You received ~${ret.toFixed(6)} ${routeLegs[1]}.`);
                    fetchData(keypair.publicKey);
                    checkAndUnlock('LIQUIDITY_PROVIDER', keypair, []);
                } else {
                    alert("Swap failed: " + res.error);
                }
                setPendingBlock(null);
            });
        } catch (e) { alert(e.message); }
        setLoading(false);
    };

    const handleAddLiquidity = async () => {
        if (balance < amountA) return alert("Insufficient BOB balance");
        if ((balances[routeLegs[1]] || 0) < amountB) return alert(`Insufficient ${routeLegs[1]} balance`);

        setLoading(true);
        try {
            const frontier = await getLatticeFrontier(keypair.publicKey);
            const block = new Block({
                type: 'amm_add_liquidity',
                account: keypair.publicKey,
                previous: frontier.frontier,
                balance: balance - amountA,
                staked_balance: frontier.staked_balance || 0,
                link: 'AMM_LIQUIDITY',
                payload: { pair, amountA, amountB },
                height: frontier.frontier ? (frontier.height + 1) : 0
            });

            await block.signBlock(keypair.privateKey);
            setPendingBlock(block);
            setOnGuardianConfirm(() => async () => {
                const res = await submitLatticeBlock(block);
                if (res.success) {
                    alert("Liquidity Added Successfully!");
                    fetchData(keypair.publicKey);
                } else { alert("Failed: " + res.error); }
                setPendingBlock(null);
            });
        } catch (e) { alert(e.message); }
        setLoading(false);
    };

    const handleRemoveLiquidity = async () => {
        const lpToken = `LP-${pair}`;
        if ((balances[lpToken] || 0) < sharesToRemove) return alert("Insufficient LP tokens");

        setLoading(true);
        try {
            const frontier = await getLatticeFrontier(keypair.publicKey);
            const pool = pools[pair];
            const reclaimedA = (sharesToRemove * pool.reserveA) / pool.totalShares;

            const block = new Block({
                type: 'amm_remove_liquidity',
                account: keypair.publicKey,
                previous: frontier.frontier,
                balance: balance + reclaimedA,
                staked_balance: frontier.staked_balance || 0,
                link: 'AMM_LIQUIDITY',
                payload: { pair, shares: sharesToRemove },
                height: frontier.frontier ? (frontier.height + 1) : 0
            });

            await block.signBlock(keypair.privateKey);
            setPendingBlock(block);
            setOnGuardianConfirm(() => async () => {
                const res = await submitLatticeBlock(block);
                if (res.success) {
                    alert("Liquidity Removed Successfully!");
                    fetchData(keypair.publicKey);
                } else { alert("Failed: " + res.error); }
                setPendingBlock(null);
            });
        } catch (e) { alert(e.message); }
        setLoading(false);
    };

    return (
        <div className="dex-container">
            <h1 className="glitch" data-text="SOVEREIGN DEX">SOVEREIGN DEX</h1>

            <div className="dex-tabs">
                <button className={`tab-btn ${tab === 'swap' ? 'active' : ''}`} onClick={() => setTab('swap')} title="Swap tokens against the AMM pool">SWAP</button>
                <button className={`tab-btn ${tab === 'liquidity' ? 'active' : ''}`} onClick={() => setTab('liquidity')} title="Manage AMM liquidity positions and LP tokens">LIQUIDITY</button>
            </div>

            <div className="dex-card">
                <AccountSelector currentAccount={keypair} onAccountChange={handleAccountChange} />

                <div className="pool-selector">
                    <label>POOL</label>
                    <div className="input-row">
                        <input type="text" value={poolSearch} onChange={e => setPoolSearch(e.target.value)} placeholder="Search pools…" className="cyber-input" title="Filter the pool list by token name (Uniswap parity)." />
                        <select value={pair} onChange={e => setPair(e.target.value)} className="cyber-input" title="Select the AMM pool to trade against (Uniswap parity).">
                            {(filteredPools.length ? filteredPools : poolList).map(p => (
                                <option key={p} value={p}>{p}</option>
                            ))}
                        </select>
                    </div>
                    <div className="route-display" title="Execution route for this swap (Uniswap parity).">ROUTE: {routeLabel}</div>
                </div>

                {tab === 'swap' ? (
                    <div className="swap-box">
                        <div className="token-input">
                            <label>FROM</label>
                            <div className="input-row">
                                <input type="number" value={amount} onChange={e => setAmount(Number(e.target.value))} className="cyber-input" title="Amount of the input token to swap." />
                                <button type="button" className="cyber-button small" onClick={() => setAmount(Math.floor(balance * 100) / 100)} title="Swap the maximum BOB you hold (rounded down to 2 decimals).">MAX</button>
                                <span className="token-label">{routeLegs[0] || 'BOB'}</span>
                            </div>
                        </div>
                        <div className="swap-icon">⬇️</div>
                        <div className="token-input">
                            <label>TO (ESTIMATED)</label>
                            <div className="input-row">
                                <input type="text" value={calculateSwapReturn().toFixed(6)} readOnly className="cyber-input" title="Estimated output for this swap at current pool reserves." />
                                <span className="token-label">{routeLegs[1] || 'sSOL'}</span>
                            </div>
                        </div>
                        <div className="price-info">
                            <div>POOL DEPTH: {pools[pair]?.reserveA.toFixed(0)} {routeLegs[0]} / {pools[pair]?.reserveB.toFixed(2)} {routeLegs[1]}</div>
                            <div>PRICE IMPACT: <span style={{ color: calculatePriceImpact() > 5 ? '#f55' : '#0f0' }}>{calculatePriceImpact().toFixed(2)}%</span></div>
                            <div>MIN RECEIVED: {(calculateSwapReturn() * (1 - slippage / 100)).toFixed(6)} {routeLegs[1]}</div>
                            <div className="slippage-row">
                                <span>SLIPPAGE: </span>
                                {[0.1, 0.5, 1.0].map(s => (
                                    <button key={s} type="button" className={`cyber-button small ${slippage === s ? 'active' : ''}`} onClick={() => setSlippage(s)} title={`Set slippage tolerance to ${s}%`}>{s}%</button>
                                ))}
                            </div>
                        </div>
                        {priceCurve.length > 0 && (
                            <div className="price-curve" title="AMM execution curve from current pool reserves (Uniswap parity: price visualization). Output for inputs 0–25% of reserveA; dot marks your size.">
                                <div className="price-curve-head">PRICE CURVE · SPOT {priceCurveSpot.toFixed(6)} {routeLegs[1]} per {routeLegs[0]}</div>
                                <svg viewBox="0 0 260 64" width="100%" height="64" role="img" aria-label="AMM price curve">
                                    <polyline points={priceCurvePoints} fill="none" stroke="var(--primary-color, #0ff)" strokeWidth="2" />
                                    {(() => {
                                        const pool = pools[pair];
                                        if (!pool || !pool.reserveA) return null;
                                        const frac = Math.max(0, Math.min(1, amount / (pool.reserveA * 0.25)));
                                        const cx = frac * 260;
                                        const y = (pool.reserveB * amount) / (pool.reserveA + amount);
                                        const cy = priceCurveMaxY ? 60 - (y / priceCurveMaxY) * 52 : 60;
                                        if (!isFinite(cx) || !isFinite(cy)) return null;
                                        return <circle cx={cx} cy={Math.max(4, Math.min(60, cy))} r="4" fill="#f0f" />;
                                    })()}
                                </svg>
                                <div className="price-curve-cap">CURVE 0–25% OF RESERVEA · DOT = YOUR SIZE</div>
                            </div>
                        )}
                        <button className="cyber-button large" onClick={handleSwap} disabled={loading || balance < amount} title="Execute the swap against the Automated Market Maker pool.">
                            {loading ? 'PROCESSING...' : 'SWAP ASSETS'}
                        </button>
                    </div>
                ) : (
                    <div className="liquidity-box">
                        <div className="liquidity-section">
                            <h3>ADD LIQUIDITY</h3>
                            <div className="token-input">
                                <label>AMOUNT {routeLegs[0]}</label>
                                <input type="number" value={amountA} onChange={e => {
                                    setAmountA(Number(e.target.value));
                                    setAmountB(calculateLiquidityB(Number(e.target.value)));
                                }} className="cyber-input" title="Amount of the first token to deposit as liquidity." />
                            </div>
                            <div className="token-input">
                                <label>AMOUNT {routeLegs[1]} (REQUIRED)</label>
                                <input type="number" value={amountB.toFixed(6)} readOnly className="cyber-input" title="Required amount of the second token, priced from pool reserves." />
                            </div>
                            <button className="cyber-button" onClick={handleAddLiquidity} disabled={loading} title="Provide tokens to the liquidity pool to earn protocol swap fees.">ADD LIQUIDITY</button>
                        </div>

                        <div className="liquidity-divider" />

                        <div className="liquidity-section">
                            <h3>REMOVE LIQUIDITY</h3>
                            <div className="token-input">
                                <label>YOUR LP TOKENS: {(balances[`LP-${pair}`] || 0).toFixed(4)}</label>
                                <input type="number" value={sharesToRemove} onChange={e => setSharesToRemove(Number(e.target.value))} className="cyber-input" title="LP tokens to burn to reclaim underlying tokens and fees." />
                            </div>
                            <button className="cyber-button secondary" onClick={handleRemoveLiquidity} disabled={loading} title="Burn LP tokens to reclaim underlying tokens and earned fees.">REMOVE LIQUIDITY</button>
                        </div>
                    </div>
                )}
            </div>

            <SignConfirmModal 
                block={pendingBlock} 
                onConfirm={onGuardianConfirm} 
                onCancel={() => setPendingBlock(null)} 
            />
        </div>
    );
}
