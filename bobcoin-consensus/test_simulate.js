import assert from 'node:assert/strict';
import crypto from 'crypto';
import { Block } from './Block.js';
import { Lattice } from './Lattice.js';
import { deriveKeypair } from './cryptoUtils.js';

function validSpora(previousHash) {
  const challenge = parseInt(previousHash.slice(0, 8), 16);
  const infoHash = 'anchor-seed';
  return {
    infoHash,
    challenge,
    chunkHash: crypto.createHash('sha256').update(infoHash + challenge).digest('hex'),
  };
}

function signed(data, timestamp, privateKey) {
  const block = new Block(data);
  block.timestamp = timestamp;
  block.hash = block.calculateHash();
  block.signBlock(privateKey);
  return block;
}

// Guardian /simulate parity: valid send simulates VALID without mutation,
// overspend simulates INVALID with a usable currentBalance.
const alice = deriveKeypair('simulate-guardian-alice');
const lattice = new Lattice();
const genesis = signed({
  type: 'open', account: alice.publicKey, previous: null,
  balance: 1000, link: 'SYSTEM_GENESIS', height: 0, staked_balance: 0,
}, 1000000, alice.privateKey);
lattice.processBlock(genesis);

const before = Object.keys(lattice.blocks).length;
const head = lattice.getFrontier(alice.publicKey);
const ts = 1001000;
const good = signed({
  type: 'send', account: alice.publicKey, previous: head.hash,
  balance: lattice.getBalance(alice.publicKey, ts) - 10,
  link: 'recipient-account', height: head.height + 1,
  staked_balance: head.staked_balance, spora: validSpora(head.hash),
}, ts, alice.privateKey);

const result = lattice.simulateBlock(good);
assert.equal(result.status, 'VALID');
assert.ok(typeof result.currentBalance === 'number' && result.currentBalance > 0);
assert.equal(result.projectedBalance, good.balance);
assert.equal(Object.keys(lattice.blocks).length, before, 'simulate must not mutate');

const bad = signed({
  type: 'send', account: alice.publicKey, previous: head.hash,
  balance: 9999, link: 'recipient-account', height: head.height + 1,
  staked_balance: head.staked_balance, spora: validSpora(head.hash),
}, ts, alice.privateKey);
assert.throws(() => lattice.simulateBlock(bad), /Insufficient bal/);
assert.equal(Object.keys(lattice.blocks).length, before, 'failed simulate must not mutate');

console.log('simulate parity ok: VALID + INVALID without mutation');
