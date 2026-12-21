// fiatRamp.js — fiat on-ramp interface-variation framework (Parity-First UI, wallet #9).
//
// MetaMask/Phantom parity expects a "Buy" fiat in/out affordance in the wallet
// action row. Bobcoin has no on-ramp provider today (docs/UI_PARITY_AUDIT.md §2
// row 9 stays a ❌ Gap by design until Robert picks one), so this slice is
// framework-only: a provider-agnostic registry + enablement predicate with the
// ramp DISABLED by default and zero UI wired to it.
//
// Slice 1 lays the framework (registry + validation + persistence key + status
// copy). A later slice wires an opt-in, disabled-by-default affordance once an
// owner-approved provider exists; no live keys, redirects, or custody touch
// this repo until that decision lands. Resting wallet renders exactly as
// before — nothing imports this module yet.

export const FIAT_RAMP_PROVIDERS = {
    // No provider configured. Shape of a future entry:
    // EXAMPLE: { id: 'example', label: 'Example On-Ramp', url: 'https://example.com/buy' },
};

export const DEFAULT_FIAT_RAMP_PROVIDER_ID = null;

export const FIAT_RAMP_STORAGE_KEY = 'bobcoin.fiatRampProvider';

export const FIAT_RAMP_ENABLED = false;

export function isValidFiatRampProviderId(value) {
    return typeof value === 'string' && Object.hasOwn(FIAT_RAMP_PROVIDERS, value);
}

export function isFiatRampEnabled() {
    // Single kill-switch: stays false until an owner-approved provider ships
    // with its own enablement slice. No caller may bypass this predicate.
    return FIAT_RAMP_ENABLED;
}

export function listFiatRampProviders() {
    return Object.entries(FIAT_RAMP_PROVIDERS).map(([id, provider]) => ({
        id,
        label: provider.label,
        url: provider.url,
    }));
}

export function describeFiatRamp() {
    if (!isFiatRampEnabled()) {
        return 'Buy with card: not configured — external on-ramp provider pending owner decision.';
    }
    return 'Buy with card via configured on-ramp provider.';
}
