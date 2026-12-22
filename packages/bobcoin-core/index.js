// index.js — @bobcoin/core public surface (Phase 0 shared core).
// Re-exports the platform-agnostic logic shared by the web PWA and the future React Native app.
export { generateMnemonic, deriveKeypair, generateKeypair, isValidKeypairShape } from './crypto.js';
