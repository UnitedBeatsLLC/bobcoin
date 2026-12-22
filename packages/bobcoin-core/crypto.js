// crypto.js — platform-agnostic key derivation for Bobcoin (Phase 0 shared core).
//
// This is the EXACT port of the pure half of frontend/src/cryptoUtils.js so that the web PWA and
// the future React Native app derive IDENTICAL keypairs from the same mnemonic + index. TweetNaCl
// (Ed25519) and SHA-256 are pure and run unchanged in Node and React Native; the browser vault
// (encryptVault/decryptVault, AES-256-GCM via window.crypto) is browser-only and intentionally
// stays in the frontend.
//
// Cross-runtime parity is the whole point: a mnemonic created on the web must restore the same
// account on mobile, and vice-versa. The derivation path m/44'/1337'/{index}' is the contract.

import nacl from 'tweetnacl';
import bs58 from 'bs58';

/**
 * Generate a 12-word pseudo-mnemonic from a NATO phonetic wordlist.
 *
 * NOTE (documented limitation): this uses Math.random() and is NOT a BIP-39 entropy-secure
 * mnemonic — it is prototype-grade, matching the existing web behavior exactly so keypairs agree
 * across runtimes. A production build should swap the entropy source for a CSPRNG and adopt real
 * BIP-39 wordlists/checksums; that change must be made in BOTH the web app and here to preserve
 * parity. See docs/REACT_NATIVE_MIGRATION.md §3.
 */
export function generateMnemonic() {
    const words = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet", "kilo", "lima", "mike", "november", "oscar", "papa", "quebec", "romeo", "sierra", "tango", "uniform", "victor", "whiskey", "xray", "yankee", "zulu"];
    const mnemonic = [];
    for (let i = 0; i < 12; i++) {
        mnemonic.push(words[Math.floor(Math.random() * words.length)]);
    }
    return mnemonic.join(" ");
}

/**
 * Derive a deterministic Ed25519 (+ X25519 box) keypair from a mnemonic string and account index,
 * using a BIP-44-style path m/44'/1337'/{index}'. The seed is SHA-256(mnemonic + path), so the
 * same (mnemonic, index) always yields the same keys on any runtime with SHA-256 + TweetNaCl.
 */
export async function deriveKeypair(mnemonic, index = 0) {
    const derivationPath = `m/44'/1337'/${index}'`;
    const msgBuffer = new TextEncoder().encode(mnemonic + derivationPath);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const seed = new Uint8Array(hashBuffer);
    const kp = nacl.sign.keyPair.fromSeed(seed);
    const boxKp = nacl.box.keyPair.fromSecretKey(seed);

    return {
        publicKey: bs58.encode(kp.publicKey),
        privateKey: bs58.encode(kp.secretKey),
        boxPublicKey: bs58.encode(boxKp.publicKey),
        boxPrivateKey: bs58.encode(boxKp.secretKey),
        mnemonic: mnemonic,
        index: index,
        derivationPath: derivationPath
    };
}

/**
 * Generate a fresh Ed25519 keypair from a new mnemonic (index 0).
 */
export async function generateKeypair() {
    const mnemonic = generateMnemonic();
    return await deriveKeypair(mnemonic);
}

/**
 * Validate an untrusted stored-wallet shape before the UI treats it as a live keypair.
 *
 * A truthy-but-wrong object (empty `{}`, a legacy schema without `publicKey`) used to pass
 * straight into `setKeypair` and crash the Wallet render on `keypair.publicKey.slice`. The
 * public key is the load-bearing field (balances, history, pending, stealth derivation are all
 * keyed on it), so a non-empty string publicKey is the acceptance gate; anything else falls
 * back to onboarding instead of crashing.
 */
export function isValidKeypairShape(value) {
    return !!value && typeof value === 'object' && typeof value.publicKey === 'string' && value.publicKey.length > 0;
}
