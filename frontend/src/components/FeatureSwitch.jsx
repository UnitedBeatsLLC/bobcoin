// FeatureSwitch.jsx — component-level sibling of ParityGate (Master Directive §3A).
//
// ParityGate gates whole routes; FeatureSwitch gates a block inside a page.
// It renders its children only when the named feature is visible in the
// active presentation mode (featureTiers.js owns the tier policy;
// PresentationModeContext carries the mode). Advanced extras stay in the
// tree — never deleted — and appear when the Standard ⇄ Advanced switch is
// flipped to Advanced.
//
// This component was missing from the tree while two parity archetype pages
// (SongSelect, Results) already imported it, which broke the frontend build
// outright; it was created Dec 31, 2026 as part of the dance-loop wiring,
// following the house pattern exactly.

import { usePresentationMode } from '../PresentationModeContext';

export function FeatureSwitch({ flag, children }) {
    const { isFeatureVisible } = usePresentationMode();
    return isFeatureVisible(flag) ? children : null;
}
