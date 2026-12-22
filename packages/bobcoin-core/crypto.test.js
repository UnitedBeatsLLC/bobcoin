// crypto.test.js — Phase 0 cross-runtime parity tests for @bobcoin/core.
//
// The whole point of the shared core is that the web PWA and the future React Native app derive
// IDENTICAL keypairs from the same mnemonic + index. These tests pin down determinism, the
// BIP-44-style path, and the key structure so a drift in either runtime fails loudly.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import bs58 from 'bs58';
import { generateMnemonic, deriveKeypair, generateKeypair, isValidKeypairShape } from './crypto.js';

test('generateMnemonic returns 12 NATO words', () => {
    const m = generateMnemonic();
    assert.equal(m.split(' ').length, 12);
});

test('deriveKeypair is deterministic: same mnemonic + index => identical keys', async () => {
    const mnemonic = 'alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima';
    const a = await deriveKeypair(mnemonic, 0);
    const b = await deriveKeypair(mnemonic, 0);
    assert.equal(a.publicKey, b.publicKey);
    assert.equal(a.privateKey, b.privateKey);
});

test('different account index => different key (BIP-44 path is honored)', async () => {
    const mnemonic = 'alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima';
    const a = await deriveKeypair(mnemonic, 0);
    const b = await deriveKeypair(mnemonic, 1);
    assert.notEqual(a.publicKey, b.publicKey);
});

test('derivation path uses m/44\'/1337\'/{index}\'', async () => {
    const kp = await deriveKeypair('alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima', 3);
    assert.equal(kp.derivationPath, "m/44'/1337'/3'");
});

test('public/private keys are base58-encoded 32/64-byte Ed25519 keys', async () => {
    const kp = await deriveKeypair('alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima', 0);
    assert.equal(bs58.decode(kp.publicKey).length, 32); // Ed25519 public key
    assert.equal(bs58.decode(kp.privateKey).length, 64); // Ed25519 secret key (seed + pub)
});

test('generateKeypair returns a usable mnemonic-backed keypair', async () => {
    const kp = await generateKeypair();
    assert.equal(kp.index, 0);
    assert.equal(kp.derivationPath, "m/44'/1337'/0'");
    assert.equal(kp.mnemonic.split(' ').length, 12);
    assert.equal(bs58.decode(kp.publicKey).length, 32);
});

test('isValidKeypairShape accepts derived keypairs, rejects empty/legacy shapes', async () => {
    const kp = await deriveKeypair('alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima', 0);
    assert.equal(isValidKeypairShape(kp), true);
    assert.equal(isValidKeypairShape({}), false); // empty object: truthy but has no publicKey
    assert.equal(isValidKeypairShape(null), false);
    assert.equal(isValidKeypairShape(undefined), false);
    assert.equal(isValidKeypairShape({ address: 'legacy-addr-no-pubkey' }), false);
    assert.equal(isValidKeypairShape({ publicKey: '' }), false);
    assert.equal(isValidKeypairShape({ publicKey: 42 }), false);
});

// GOLDEN VECTOR — locks the exact derivation so a change that breaks cross-runtime parity
// (web <-> mobile) fails here. If this test breaks, existing wallets would NOT restore.
test('golden vector: fixed mnemonic + index 0 yields a stable public key', async () => {
    const kp = await deriveKeypair('alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima', 0);
    // Pinned from the reference implementation. Any change to the seed derivation (SHA-256 input,
    // path format, TweetNaCl usage) shifts this value and breaks wallet restore across runtimes.
    assert.equal(kp.publicKey, '6rpXRDrwaAKjRpiLFpKiNoV1qwo168xmg1pUTDZfmx7L');
});
