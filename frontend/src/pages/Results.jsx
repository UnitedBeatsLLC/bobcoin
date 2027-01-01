import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FeatureSwitch } from '../components/FeatureSwitch.jsx';
import {
    JUDGMENT_TIERS,
    gradeFor,
    scorePercent,
    totalNotes,
    formatDuration,
    SAMPLE_RESULT,
} from '../data/results.js';
import './Results.css';

// Results / Evaluation — the archetype's post-stage summary (PARITY.md §2.4).
// Outcome first (clear banner), then the breakdown (judgment tally), then the summary
// stats (score / combo / grade), effort, a deep-analysis graph (advanced), the
// personal-best delta, and the onward action buttons.

// Per-tier accent colors matching the genre's feedback ladder (best → worst).
const TIER_COLORS = {
    MARVELOUS: '#00e5ff',
    PERFECT: '#7c4dff',
    GREAT: '#4caf50',
    GOOD: '#ffc107',
    BAD: '#ff9800',
    MISS: '#f44336',
};

export function Results() {
    const navigate = useNavigate();
    const location = useLocation();
    // Live data first (Dec 31, 2026 wiring): a finished /play run hands its
    // result over via router state, mirrored in sessionStorage so a refresh
    // keeps it. SAMPLE_RESULT remains only as the standalone fallback so the
    // archetype stays exercisable without a run.
    const r = useMemo(() => {
        if (location.state?.result) return location.state.result;
        try {
            const stored = sessionStorage.getItem('bobcoin.lastResult');
            if (stored) return JSON.parse(stored);
        } catch { /* storage unavailable — fall through to the sample */ }
        return SAMPLE_RESULT;
    }, [location.state]);

    const percent = scorePercent(r);
    const grade = gradeFor(percent);
    const notes = totalNotes(r.judgmentTally);
    const isRecord = r.personalBest?.isRecord;

    return (
        <div className="rs-wrap">
            {/* Outcome banner — the result is stated first, unambiguously. */}
            <div className={`rs-banner ${r.cleared ? 'rs-cleared' : 'rs-failed'}`} role="status">
                <span className="rs-banner-title">{r.cleared ? 'STAGE CLEARED' : 'STAGE FAILED'}</span>
                <span className="rs-banner-song">
                    {r.song.title} — {r.song.artist} · {r.chart.difficulty} {r.chart.meter}
                </span>
            </div>

            <div className="rs-grid">
                {/* Summary stats: grade, score, max combo. */}
                <section className="rs-card rs-summary" aria-label="Performance summary">
                    <div className="rs-grade" style={{ color: grade === 'F' ? '#f44336' : '#00e5ff' }}>
                        {grade}
                    </div>
                    <div className="rs-score">{r.score.toLocaleString()}</div>
                    <div className="rs-score-pct">{(percent * 100).toFixed(2)}%</div>
                    <div className="rs-stat-row">
                        <span>MAX COMBO</span>
                        <strong>{r.maxCombo.toLocaleString()}</strong>
                    </div>
                    <div className="rs-stat-row">
                        <span>NOTES</span>
                        <strong>{notes.toLocaleString()}</strong>
                    </div>
                    {/* Score-to-previous-best delta (parity: a record callout competitors always show). */}
                    <div className={`rs-pb ${isRecord ? 'rs-pb-record' : ''}`}>
                        {isRecord ? (
                            <>
                                <span className="rs-pb-tag">★ NEW RECORD</span>
                                <span className="rs-pb-prev">
                                    prev {r.personalBest.previousBest.toLocaleString()} (+{(r.score - r.personalBest.previousBest).toLocaleString()})
                                </span>
                            </>
                        ) : (
                            <span className="rs-pb-prev">
                                BEST {r.personalBest?.previousBest?.toLocaleString() || '—'}
                            </span>
                        )}
                    </div>
                </section>

                {/* Judgment tally — the breakdown of how the score was built. */}
                <section className="rs-card rs-tally" aria-label="Judgment tally">
                    <div className="rs-card-title">JUDGMENT</div>
                    {JUDGMENT_TIERS.map((tier) => {
                        const count = r.judgmentTally[tier] || 0;
                        const width = notes ? (count / notes) * 100 : 0;
                        return (
                            <div className="rs-tally-row" key={tier}>
                                <span className="rs-tally-label" style={{ color: TIER_COLORS[tier] }}>
                                    {tier}
                                </span>
                                <div className="rs-tally-bar">
                                    <div
                                        className="rs-tally-fill"
                                        style={{ width: `${width}%`, background: TIER_COLORS[tier] }}
                                    />
                                </div>
                                <span className="rs-tally-count">{count}</span>
                            </div>
                        );
                    })}
                </section>

                {/* Effort / fitness value (parity: Just Dance-class titles surface calories). */}
                <section className="rs-card rs-effort" aria-label="Effort">
                    <div className="rs-card-title">EFFORT</div>
                    <div className="rs-stat-row">
                        <span>CALORIES</span>
                        <strong>{r.calories}</strong>
                    </div>
                    <div className="rs-stat-row">
                        <span>DURATION</span>
                        <strong>{formatDuration(r.durationSec)}</strong>
                    </div>
                    <div className="rs-stat-row">
                        <span>BPM</span>
                        <strong>{r.song.bpm}</strong>
                    </div>
                </section>

                {/* Deep-analysis graph — bobmania's added analysis layer (advanced, gated). */}
                <FeatureSwitch flag="resultsAnalysis">
                    <section className="rs-card rs-graph" aria-label="Performance graph">
                        <div className="rs-card-title">PERFORMANCE GRAPH</div>
                        <div className="rs-graph-plot">
                            {r.scoreGraph.map((v, i) => (
                                <div
                                    key={i}
                                    className="rs-graph-bar"
                                    style={{ height: `${Math.round(v * 100)}%` }}
                                    title={`Section ${i + 1}: ${(v * 100).toFixed(1)}%`}
                                />
                            ))}
                        </div>
                        <div className="rs-graph-note">Score % per section</div>
                    </section>
                </FeatureSwitch>
            </div>

            {/* Onward actions — every button routes somewhere real; the unavailable one
                is disabled with a tooltip explaining why (Section 3A zero-ambiguity). */}
            <div className="rs-actions">
                <button type="button" className="cyber-button rs-btn" onClick={() => navigate('/songs')}>
                    SONG SELECT
                </button>
                <button
                    type="button"
                    className="cyber-button rs-btn"
                    disabled={!r.songId}
                    title={r.songId ? 'Play this song again.' : 'Replay needs a live run — finish a song from Song Select first.'}
                    onClick={() => r.songId && navigate(`/play?song=${encodeURIComponent(r.songId)}&difficulty=${encodeURIComponent(r.difficulty || '')}`)}
                >
                    RETRY
                </button>
                <button type="button" className="cyber-button rs-btn" onClick={() => navigate('/')}>
                    HOME
                </button>
            </div>
        </div>
    );
}
