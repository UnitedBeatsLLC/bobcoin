// layoutVariants.js — interface-variation framework (Parity-First UI, layout variants).
//
// Three console densities behind the same Standard ⇄ Advanced switch:
//   'command-driven' — current single-page command console (default, no visual change).
//   'compact'        — denser spacing for small screens / ops walls (future).
//   'guided'         — stepped, one-task-at-a-time flow for newcomers (future).
//
// Slice 1 laid the framework (registry + validation + persistence key). Slice 2
// gave `compact` real density values + consumers in layout-variants.css (centered
// 1100px console, tighter side padding). Slice 3 gives `guided` real values +
// consumers (centered 800px single column, roomier side padding; stepper token
// stays `none` — no stepper component exists yet). Slice 4 wires the switch UI
// (`Navigation.jsx` desktop LAYOUT cycler + mobile 🗂️ buttons, COMMAND → COMPACT
// → GUIDED via `setLayout`). Slice 5 adds the guided stepper
// (`GuidedStepper.jsx` 8-step PLAY → LEARN strip, null unless guided, wired into
// `Dashboard.jsx`; `--console-stepper-display` flips none → flex). Slice 6
// polishes the stepper strip (wrap + gap token + neutral step buttons with an
// accent active step, all scoped under `html[data-layout="guided"]`). Slice 7
// tightens the compact tab bar (narrower `.command-center-tabs` gap/padding +
// smaller tab buttons, all scoped under `html[data-layout="compact"]`). Slice 8
// gives `guided` single-column focus (`.arcade-auxiliary-grid` collapses to one
// column despite its inline auto-fit style, shortcut rows wrap, all scoped
// under `html[data-layout="guided"]`). The
// resting layout stays `command-driven` and every surface renders exactly as
// before until the user opts in.

export const LAYOUTS = {
    COMMAND: 'command-driven',
    COMPACT: 'compact',
    GUIDED: 'guided',
};

export const DEFAULT_LAYOUT = LAYOUTS.COMMAND;

export const LAYOUT_STORAGE_KEY = 'bobcoin.layoutVariant';

export function isValidLayout(value) {
    return value === LAYOUTS.COMMAND || value === LAYOUTS.COMPACT || value === LAYOUTS.GUIDED;
}

export function describeLayout(value) {
    switch (value) {
        case LAYOUTS.COMPACT:
            return 'Compact: denser spacing, same tabs and content.';
        case LAYOUTS.GUIDED:
            return 'Guided: stepped one-task-at-a-time flow, same tabs and content.';
        case LAYOUTS.COMMAND:
        default:
            return 'Command-driven: single-page console, all modules one click away.';
    }
}
