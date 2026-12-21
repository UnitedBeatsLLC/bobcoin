// GuidedStepper.jsx — layout-variants slice 5 (guided stepper, opt-in only).
//
// Renders nothing unless the persisted layout is `guided`, so the resting
// `command-driven` console (and `compact`) render exactly as before.
// When guided is active it shows a one-task-at-a-time step strip that mirrors
// the Dashboard `?tab=` console tabs: PLAY → TRADE → STORE → NETWORK →
// REWARDS → WALLET → VOTE → LEARN. All buttons carry `title=` tooltips so the
// dashboard coverage gate stays green. Styling lives in layout-variants.css
// (`.guided-stepper` hidden by default, flex only under
// `html[data-layout="guided"]`).

import { usePresentationMode } from '../PresentationModeContext';
import { LAYOUTS } from '../layoutVariants';

const GUIDED_STEPS = [
    { id: 'arcade', label: '1 · PLAY', title: 'Guided step 1 of 8: play the rhythm game and mint. Switches the console to the Arcade tab.' },
    { id: 'defi', label: '2 · TRADE', title: 'Guided step 2 of 8: trade on the DEX, swap, stake, or multisig. Switches the console to the DeFi tab.' },
    { id: 'storage', label: '3 · STORE', title: 'Guided step 3 of 8: publish and seed storage on the supernode. Switches the console to the Storage tab.' },
    { id: 'network', label: '4 · NETWORK', title: 'Guided step 4 of 8: inspect lattice status, explorer, and live feed. Switches the console to the Network tab.' },
    { id: 'casino', label: '5 · REWARDS', title: 'Guided step 5 of 8: casino games, Hall of Fame, and trophies. Switches the console to the Casino tab.' },
    { id: 'wallet', label: '6 · WALLET', title: 'Guided step 6 of 8: wallet, encrypted vault, and gallery. Switches the console to the Wallet tab.' },
    { id: 'governance', label: '7 · VOTE', title: 'Guided step 7 of 8: vote on lattice governance proposals. Switches the console to the Governance tab.' },
    { id: 'manual', label: '8 · LEARN', title: 'Guided step 8 of 8: read the protocol manual. Switches the console to the Manual tab.' },
];

export function GuidedStepper({ current, onSelect }) {
    const { layout } = usePresentationMode();
    if (layout !== LAYOUTS.GUIDED) return null;
    return (
        <div className="guided-stepper" role="navigation" aria-label="Guided console steps">
            {GUIDED_STEPS.map((step) => (
                <button
                    key={step.id}
                    type="button"
                    className={current === step.id ? 'guided-step active' : 'guided-step'}
                    onClick={() => onSelect?.(step.id)}
                    title={step.title}
                    aria-current={current === step.id ? 'step' : undefined}
                >
                    {step.label}
                </button>
            ))}
        </div>
    );
}
