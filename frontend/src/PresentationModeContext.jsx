// PresentationModeContext.jsx — the global Standard ⇄ Advanced switch (Master Directive §3A).
//
// Provides the whole app with the active presentation mode and per-feature visibility.
// 'standard' (default) matches competitors and hides Bobcoin's superior/unique features;
// 'advanced' reveals them. Persisted to localStorage so the choice survives reloads.
// Consumers call usePresentationMode() and read isFeatureVisible(id) / isAdvanced.

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { MODES, isFeatureVisible as featureVisible, visibleFeatureIds } from './featureTiers';
import { DEFAULT_LAYOUT, LAYOUT_STORAGE_KEY, isValidLayout } from './layoutVariants';
import './theme-standard.css';
import './layout-variants.css';

const PresentationModeContext = createContext({
    // Safe defaults if ever rendered outside the provider (defensive: high-fanout shared context).
    mode: MODES.STANDARD,
    isAdvanced: false,
    setMode: () => {},
    toggleMode: () => {},
    isFeatureVisible: () => true,
    visibleFeatureIds: () => [],
    MODES,
    layout: DEFAULT_LAYOUT,
    setLayout: () => {},
});
const STORAGE_KEY = 'bobcoin.presentationMode';

export function PresentationModeProvider({ children }) {
    // Default to STANDARD — parity with competitors is the resting state per the directive.
    const [mode, setModeState] = useState(() => {
        try {
            return localStorage.getItem(STORAGE_KEY) || MODES.STANDARD;
        } catch {
            return MODES.STANDARD;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, mode);
        } catch { /* private mode / storage full — non-fatal */ }
    }, [mode]);

    // Layout variant (slice 1): persisted, defaults to command-driven so there is no
    // visual change. Applied as <html data-layout="…"> for the layout-variants.css hooks.
    const [layout, setLayoutState] = useState(() => {
        try {
            const stored = localStorage.getItem(LAYOUT_STORAGE_KEY);
            return isValidLayout(stored) ? stored : DEFAULT_LAYOUT;
        } catch {
            return DEFAULT_LAYOUT;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(LAYOUT_STORAGE_KEY, layout);
        } catch { /* private mode / storage full — non-fatal */ }
    }, [layout]);

    useEffect(() => {
        try {
            document.documentElement.dataset.layout = layout;
        } catch { /* non-DOM render — non-fatal */ }
    }, [layout]);

    // Visual parity: swap the whole-app theme by toggling a class on <html>. `standard` gets a
    // clean competitor-neutral look (theme-standard.css); `advanced` keeps the cyber-neon theme.
    // Applied on documentElement so :root CSS variables + body are overridable globally.
    useEffect(() => {
        document.documentElement.classList.toggle('theme-standard', mode === MODES.STANDARD);
    }, [mode]);

    const setMode = useCallback((next) => {
        setModeState(next === MODES.ADVANCED ? MODES.ADVANCED : MODES.STANDARD);
    }, []);

    const toggleMode = useCallback(() => {
        setModeState((m) => (m === MODES.ADVANCED ? MODES.STANDARD : MODES.ADVANCED));
    }, []);

    const setLayout = useCallback((next) => {
        setLayoutState(isValidLayout(next) ? next : DEFAULT_LAYOUT);
    }, []);

    const isAdvanced = mode === MODES.ADVANCED;
    const isFeatureVisible = useCallback((id) => featureVisible(id, mode), [mode]);

    return (
        <PresentationModeContext.Provider
            value={{
                mode,
                isAdvanced,
                setMode,
                toggleMode,
                isFeatureVisible,
                visibleFeatureIds: () => visibleFeatureIds(mode),
                MODES,
                layout,
                setLayout,
            }}
        >
            {children}
        </PresentationModeContext.Provider>
    );
}

export function usePresentationMode() {
    return useContext(PresentationModeContext);
}