import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import { WebSocketServer } from 'ws';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import compression from 'compression';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { Lattice } from './Lattice.js';
import { Block } from './Block.js';

const app = express();
app.use(compression());
const PORT = process.env.LATTICE_PORT || 4000;

app.use(cors());
app.use(express.json());

const lattice = new Lattice();
const peers = new Map();

// Background Gossip Loop
async function gossipLoop() {
    for (const [url, peerData] of peers.entries()) {
        if (peerData?.status === 'banned') continue;
        try {
            const start = Date.now();
            const res = await fetch(`${url}/status`);
            const latency = Date.now() - start;
            if (!res.ok) throw new Error("Offline");
            const stats = await res.json();
            peers.set(url, { status: 'online', latency, stateHash: stats.stateHash });

            if (stats.stateHash && stats.stateHash !== lattice.stateHash) {
                console.log(`[GOSSIP] Divergence with ${url}. Initiating Batch Sync...`);
                let failures = 0;
                while (true) {
                    const syncRes = await fetch(`${url}/blocks?after=${lattice.stateHash}&limit=100`);
                    const newBlocks = await syncRes.json();
                    if (!newBlocks || newBlocks.length === 0) break;
                    
                    for (const bData of newBlocks) {
                        try {
                            const block = new Block(bData);
                            block.hash = bData.hash;
                            block.signature = bData.signature;
                            block.timestamp = bData.timestamp;
                            lattice.processBlock(block);
                        } catch (err) {
                            failures++;
                            console.warn(`[GOSSIP] Invalid block from ${url}:`, err.message);
                            if (failures > 3) {
                                console.error(`[GOSSIP] Banning ${url} for exceeding invalid block threshold.`);
                                peers.set(url, { status: 'banned', latency: 0 });
                                break;
                            }
                        }
                    }
                    if (peers.get(url)?.status === 'banned') break;

                    console.log(`[SYNC] Integrated batch of ${newBlocks.length} blocks`);
                    if (newBlocks.length < 100) break;
                }
            }
        } catch (e) {
            peers.set(url, { status: 'offline', latency: 0 });
        }

        // Update Quorum Score
        let agreeCount = 0;
        let totalOnline = 0;
        for (const [pUrl, pData] of peers.entries()) {
            if (pData.status === 'online') {
                totalOnline++;
                if (pData.stateHash === lattice.stateHash) agreeCount++;
            }
        }
        if (totalOnline > 0) {
            lattice.quorumScore = (agreeCount / totalOnline) * 100.0;
        } else {
            lattice.quorumScore = 100.0; // Solo mode
        }
    }
    setTimeout(gossipLoop, 10000);
}
gossipLoop();

app.get('/status', (req, res) => {
    res.json({
        status: 'online',
        engine: 'Node-Lattice v8.97.0',
        stateHash: lattice.stateHash,
        merkleRoot: lattice.merkleRoot,
        chains: Object.keys(lattice.chains).length,
        blocks: Object.keys(lattice.blocks).length,
        identities: lattice.identities,
        trustScores: lattice.trustScores
    });
});

app.get('/peers', (req, res) => {
    res.json(Object.fromEntries(peers));
});

app.post('/peers', (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'URL required' });
    peers.set(url, { status: 'connecting', latency: 0 });
    res.json({ success: true });
});

app.get('/blocks', (req, res) => {
    const after = req.query.after;
    const limit = parseInt(req.query.limit) || 100;
    const allBlocks = Object.values(lattice.blocks).sort((a,b) => a.timestamp - b.timestamp);
    let delta = [];
    let found = !after;
    for (const b of allBlocks) {
        if (found) {
            delta.push(b);
            if (delta.length >= limit) break;
        } else if (b.hash === after) {
            found = true;
        }
    }
    res.json(delta);
});

// Submit a signed block to the network
app.post('/process', (req, res) => {
    try {
        const blockData = req.body.block;
        if (!blockData) return res.status(400).json({ error: 'Block data required' });

        // Reconstruct block object. NOTE (2026-12-08, OmniCore integration):
        // height and staked_balance MUST be carried over — the Block
        // constructor defaults them to 0, and Lattice.js:217 validates
        // `block.height === frontier.height + 1` for every non-open block,
        // so dropping height here made every send/receive fail with
        // "Invalid link" regardless of what the sender signed.
        const block = new Block({
            type: blockData.type,
            account: blockData.account,
            previous: blockData.previous,
            balance: blockData.balance,
            link: blockData.link,
            spora: blockData.spora,
            payload: blockData.payload,
            height: blockData.height,
            staked_balance: blockData.staked_balance
        });
        block.timestamp = blockData.timestamp;
        block.hash = blockData.hash;
        block.signature = blockData.signature;

        lattice.processBlock(block);

        console.log(`[Lattice] Processed ${block.type} block for ${block.account.substr(0, 8)}...`);
        
        // Broadcast to all WebSocket clients
        broadcastBlock({
            type: block.type,
            account: block.account,
            hash: block.hash,
            balance: block.balance,
            timestamp: block.timestamp,
            link: block.link
        });
        
        res.json({ success: true, hash: block.hash });

    } catch (e) {
        console.error("[Lattice Error]", e.message);
        res.status(400).json({ success: false, error: e.message });
    }
});

// Dry-run a block for the Transaction Guardian (read-only, no state mutation)
app.post('/simulate', (req, res) => {
    try {
        const blockData = req.body.block;
        if (!blockData) return res.status(400).json({ status: 'INVALID', currentBalance: 0, projectedBalance: 0, error: 'Block data required' });
        const block = new Block({
            type: blockData.type,
            account: blockData.account,
            previous: blockData.previous,
            balance: blockData.balance,
            link: blockData.link,
            spora: blockData.spora,
            payload: blockData.payload,
            height: blockData.height,
            staked_balance: blockData.staked_balance
        });
        block.timestamp = blockData.timestamp;
        block.hash = blockData.hash;
        block.signature = blockData.signature;
        // Preserve alternate ZK proof spellings that live outside the constructor.
        if (blockData.zk_proof !== undefined) block.zk_proof = blockData.zk_proof;
        if (blockData.zkProof !== undefined) block.zkProof = blockData.zkProof;
        if (blockData.ZKProof !== undefined) block.ZKProof = blockData.ZKProof;
        const currentBalance = lattice.getBalance(block.account, block.timestamp || Date.now());
        try {
            const result = lattice.simulateBlock(block);
            return res.json(result);
        } catch (e) {
            return res.json({ status: 'INVALID', currentBalance, projectedBalance: block.balance, error: e.message });
        }
    } catch (e) {
        return res.status(400).json({ status: 'INVALID', currentBalance: 0, projectedBalance: 0, error: e.message });
    }
});

// Get pending transactions for an account
app.get('/pending/:account', (req, res) => {
    const account = req.params.account;
    const pending = lattice.pending[account] || [];
    res.json({ pending });
});

// Get balance
app.get('/balance/:account', (req, res) => {
    const account = req.params.account;
    res.json({ balance: lattice.getBalance(account) });
});

// Get frontier hash
app.get('/frontier', (req, res) => {
    const result = {};
    for (const [account, chain] of Object.entries(lattice.chains)) {
        const head = chain[chain.length - 1];
        result[account] = {
            balance: lattice.getBalance(account),
            staked_balance: head ? head.staked_balance : 0,
            height: chain.length,
            headHash: head ? head.hash : null
        };
    }
    res.json(result);
});

app.get('/frontier/:account', (req, res) => {
    const account = req.params.account;
    const frontier = lattice.getFrontier(account);
    res.json({ 
        frontier: frontier ? frontier.hash : null,
        balance: lattice.getBalance(account),
        staked_balance: frontier ? frontier.staked_balance : 0
    });
});

// Get chain
app.get('/chain/:account', (req, res) => {
    const account = req.params.account;
    const chain = lattice.chains[account] || [];
    res.json({ chain });
});

// Governance Endpoints
app.get('/proposals', (req, res) => {
    res.json(Object.values(lattice.proposals));
});

app.get('/votes/:proposalHash', (req, res) => {
    const proposalHash = req.params.proposalHash;
    const votes = lattice.votes[proposalHash] || {};
    res.json(votes);
});

// Market Endpoints
app.get('/market/bids', (req, res) => {
    res.json({ bids: Object.values(lattice.marketBids).filter(b => b.status === 'OPEN') });
});

app.get('/nfts/:account', (req, res) => {
    const account = req.params.account;
    const owned = Object.values(lattice.nfts).filter(n => n.owner === account);
    res.json({ nfts: owned });
});

app.get('/nfts', (req, res) => {
    res.json({ nfts: Object.values(lattice.nfts) });
});

app.get('/anchors', (req, res) => {
    res.json({ anchors: Object.values(lattice.anchors) });
});

app.get('/multisigs', (req, res) => {
    res.json({ multisigs: lattice.multisigs });
});

app.get('/multisig/:account', (req, res) => {
    const account = req.params.account;
    res.json(lattice.multisigs[account] || { error: 'Multisig not found' });
});

// Full state bootstrap for new nodes
app.get('/bootstrap', (req, res) => {
    res.json(lattice.getStateSnapshot());
});

app.post('/bootstrap', (req, res) => {
    const snapshot = req.body;
    if (!snapshot || !snapshot.stateHash) return res.status(400).json({ error: 'Invalid snapshot' });
    lattice.loadStateSnapshot(snapshot);
    res.json({ success: true, stateHash: lattice.stateHash });
});

const server = app.listen(PORT, () => {
    console.log(`[Lattice Node] Operating asynchronously on port ${PORT}`);
});

// --- Real-Time Block Feed via WebSocket ---
const wss = new WebSocketServer({ server });
const wsClients = new Set();

wss.on('connection', (ws) => {
    wsClients.add(ws);
    console.log(`[WS] Block feed client connected. Total: ${wsClients.size}`);
    
    // Send current stats on connect
    const accounts = Object.keys(lattice.chains).length;
    let totalBlocks = 0;
    for (const chain of Object.values(lattice.chains)) totalBlocks += chain.length;
    ws.send(JSON.stringify({ type: 'STATS', accounts, totalBlocks }));
    
    ws.on('close', () => {
        wsClients.delete(ws);
    });
});

// Broadcast new blocks to all connected clients
function broadcastBlock(block) {
    const msg = JSON.stringify({ type: 'NEW_BLOCK', block });
    for (const client of wsClients) {
        if (client.readyState === 1) {
            client.send(msg);
        }
    }
}
