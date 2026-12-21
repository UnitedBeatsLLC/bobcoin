import { useState, useEffect } from 'react';
import { getManifestAnchors, submitLatticeBlock, getLatticeFrontier, LATTICE_URL } from '../api';
import { Block } from '../Block';
import './Gallery.css';

export function Gallery() {
    const [balance, setBalance] = useState(0);
    const [ownedNfts, setOwnedNfts] = useState([]);
    const [nftName, setNftName] = useState('');
    const [nftMagnet, setNftMagnet] = useState('');
    const [nftDesc, setNftDesc] = useState('');
    const [keypair, setKeypair] = useState(null);
    const [loading, setLoading] = useState(false);
    const [myAnchors, setMyAnchors] = useState([]);

    useEffect(() => {
        const storedKeys = localStorage.getItem('lattice_arcade_wallet');
        if (storedKeys) {
            const kp = JSON.parse(storedKeys);
            setKeypair(kp);
            fetchData(kp.publicKey);
        }
    }, []);

    const fetchData = async (pubkey) => {
        try {
            // Fetch Liquid Balance
            const resBal = await getLatticeFrontier(pubkey);
            setBalance(resBal.balance || 0);

            const resAnchors = await getManifestAnchors(pubkey);
            setMyAnchors(resAnchors.anchors || []);

            // Universal Asset Discovery
            const stored = localStorage.getItem('lattice_arcade_wallet');
            if (stored) {
                const master = JSON.parse(stored);
                let allNfts = [];
                // Scan first 5 indices for artifacts
                for (let i = 0; i < 5; i++) {
                    const { deriveKeypair } = await import('../cryptoUtils');
                    const kp = await deriveKeypair(master.mnemonic, i);
                    const resNft = await fetch(`${LATTICE_URL}/nfts/${kp.publicKey}`).then(r => r.json());
                    if (resNft.nfts) {
                        allNfts = [...allNfts, ...resNft.nfts.map(n => ({ ...n, accountIndex: i }))];
                    }
                }
                setOwnedNfts(allNfts);
            }
        } catch (e) {
            console.error(e);
        }
    };

    const handleMint = async (e) => {
        e.preventDefault();
        if (balance < 50) return alert("Insufficient balance! Minting costs 50 BOB.");
        if (!nftName || !nftMagnet) return alert("Missing metadata");

        setLoading(true);
        try {
            const frontier = await getLatticeFrontier(keypair.publicKey);
            
            const block = new Block({
                type: 'mint_nft',
                account: keypair.publicKey,
                previous: frontier.frontier,
                balance: balance - 50,
                staked_balance: frontier.staked_balance || 0,
                height: frontier.frontier ? (frontier.height + 1) : 0,
                link: 'NFT_MINT',
                payload: { name: nftName, magnet: nftMagnet, description: nftDesc }
            });

            await block.signBlock(keypair.privateKey);
            const res = await submitLatticeBlock(block);

            if (res.success) {
                alert("NFT Minted Successfully! Your digital asset is now on the lattice.");
                setNftName(''); setNftMagnet(''); setNftDesc('');
                fetchData(keypair.publicKey);
            } else {
                alert("Minting failed: " + res.error);
            }
        } catch (e) {
            alert(e.message);
        }
        setLoading(false);
    };

    const handleTransfer = async (nftId) => {
        const recipient = prompt("Enter recipient public key:");
        if (!recipient) return;

        setLoading(true);
        try {
            const frontier = await getLatticeFrontier(keypair.publicKey);
            
            const block = new Block({
                type: 'transfer_nft',
                account: keypair.publicKey,
                previous: frontier.frontier,
                balance: balance - 1, // Transfer fee
                staked_balance: frontier.staked_balance || 0,
                height: frontier.frontier ? (frontier.height + 1) : 0,
                link: nftId,
                payload: { recipient }
            });

            await block.signBlock(keypair.privateKey);
            const res = await submitLatticeBlock(block);

            if (res.success) {
                alert("NFT Transferred!");
                fetchData(keypair.publicKey);
            } else {
                alert("Transfer failed: " + res.error);
            }
        } catch (e) {
            alert(e.message);
        }
        setLoading(false);
    };

    return (
        <div className="gallery-container">
            <h1 className="glitch" data-text="DIGITAL GALLERY">DIGITAL GALLERY</h1>
            <p className="subtitle">LATTICE-NATIVE COLLECTIBLES & ARTIFACTS</p>

            <div className="gallery-layout">
                {/* Minting Form */}
                <div className="mint-panel">
                    <h2>MINT NEW ARTIFACT</h2>
                    <p className="fee-notice">COST: 50 BOB</p>
                    {myAnchors.length > 0 && (
                        <div className="field">
                            <label>MINT FROM ANCHORED MANIFEST</label>
                            <div style={{display: 'flex', gap: '0.5rem'}}>
                                <select
                                    className="cyber-input"
                                    style={{flex: 1}}
                                    title="Pick a storage manifest you've anchored on-chain to mint as an NFT, or type a custom magnet below."
                                    value={myAnchors.some(a => (a.locator || a.magnet) === nftMagnet) ? nftMagnet : ''}
                                    onChange={e => {
                                        if (e.target.value) setNftMagnet(e.target.value);
                                    }}
                                >
                                    <option value="">-- Select from your Archive --</option>
                                    {myAnchors.map(anchor => (
                                        <option key={anchor.blockHash} value={anchor.locator || anchor.magnet}>
                                            {anchor.name || (anchor.locator || anchor.magnet).slice(0, 32) + '...'}
                                        </option>
                                    ))}
                                </select>
                                <button type="button" className="cyber-button small" title="Reload your on-chain NFT artifacts" onClick={() => keypair && fetchData(keypair.publicKey)}>
                                    REFRESH
                                </button>
                            </div>
                        </div>
                    )}
                    <form onSubmit={handleMint}>
                        <div className="field">
                            <label>ARTIFACT NAME</label>
                            <input className="cyber-input" value={nftName} onChange={e => setNftName(e.target.value)} placeholder="Cyber Katana #01..." />
                        </div>
                        <div className="field">
                            <label>ASSET MAGNET LINK</label>
                            <input className="cyber-input" value={nftMagnet} onChange={e => setNftMagnet(e.target.value)} placeholder="magnet:?xt=urn:btih:..." />
                        </div>
                        <div className="field">
                            <label>DESCRIPTION</label>
                            <textarea className="cyber-input" value={nftDesc} onChange={e => setNftDesc(e.target.value)} placeholder="A rare digital relic..." />
                        </div>
                        <button className="cyber-button" title="Mint a new NFT artifact on-chain (costs 50 BOB)" disabled={loading || balance < 50}>MINT ARTIFACT</button>
                    </form>
                </div>

                {/* Display Grid */}
                <div className="nft-grid-section">
                    <h2>YOUR COLLECTION ({ownedNfts.length})</h2>
                    <div className="nft-grid">
                        {ownedNfts.map(nft => (
                            <div key={nft.id} className="nft-card">
                                <div className="nft-visual">
                                    <div className="visual-glitch"></div>
                                    <span className="nft-icon">💎</span>
                                </div>
                                <h3 className="nft-name">{nft.name}</h3>
                                <p className="nft-desc">{nft.description}</p>
                                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                                    <div className="nft-id">ID: {nft.id.substring(0, 8)}...</div>
                                    <div className="acc-badge" style={{fontSize: '0.6rem', color: 'var(--primary-color, #0ff)', background: 'rgba(0,255,255,0.1)', padding: '2px 6px', border: '1px solid var(--primary-color, #0ff)'}}>ACC #{nft.accountIndex}</div>
                                </div>
                                <button className="cyber-button small" title="Transfer this NFT artifact to another account" onClick={() => handleTransfer(nft.id)}>TRANSFER</button>
                            </div>
                        ))}
                        {ownedNfts.length === 0 && <p className="empty">NO ARTIFACTS FOUND IN YOUR CHAIN.</p>}
                    </div>
                </div>
            </div>
        </div>
    );
}
