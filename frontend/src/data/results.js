// Sample play-result data + helpers for the Results / Evaluation archetype (PARITY.md §2.4).
// Mirrors one completed stage so the screen is exercisable before live play data is wired.
// Shape is intentionally close to what a real results payload would carry, so swapping in
// live data later won't reshape the UI.

// Judgment timing tiers, best → worst (the genre's canonical feedback ladder).
export const JUDGMENT_TIERS = ['MARVELOUS', 'PERFECT', 'GREAT', 'GOOD', 'BAD', 'MISS'];

// Letter-grade bands (score percentage → grade) — the archetype's summary grade.
export const GRADE_THRESHOLDS = [
    { grade: 'AAA', min: 0.99 },
    { grade: 'AA+', min: 0.95 },
    { grade: 'AA', min: 0.90 },
    { grade: 'A+', min: 0.85 },
    { grade: 'A', min: 0.80 },
    { grade: 'B', min: 0.70 },
    { grade: 'C', min: 0.60 },
    { grade: 'D', min: 0.0 },
];

export function gradeFor(percent) {
    return (GRADE_THRESHOLDS.find((g) => percent >= g.min) || { grade: 'F' }).grade;
}

// A representative completed stage (strong clear). Used until live results are wired.
export const SAMPLE_RESULT = {
    song: {
        title: 'Neon Skyline',
        artist: 'VoltDriver',
        bpm: 128,
        durationSec: 142, // 2:22
        jacket: 'linear-gradient(135deg,#00e5ff,#7c4dff)',
    },
    chart: { difficulty: 'HARD', meter: 10 },
    cleared: true,
    score: 987654,
    maxScore: 1000000, // score percentage = score / maxScore
    maxCombo: 412,
    judgmentTally: { MARVELOUS: 340, PERFECT: 52, GREAT: 14, GOOD: 5, BAD: 1, MISS: 0 },
    calories: 47,
    durationSec: 142,
    personalBest: { previousBest: 934120, isRecord: true },
    // Per-section score-percentage samples feeding the deep-analysis graph (advanced feature).
    scoreGraph: [0.98, 0.99, 0.97, 1.0, 0.99, 0.98, 1.0, 0.99, 0.97, 0.99, 1.0, 0.98],
};

// Sum of all judgment counts (used to sanity-check the tally and to normalize the graph).
export function totalNotes(tally) {
    return JUDGMENT_TIERS.reduce((sum, tier) => sum + (tally[tier] || 0), 0);
}

// Score as a 0..1 percentage — the driver for the letter grade and the performance bar.
export function scorePercent(result) {
    return result.maxScore ? result.score / result.maxScore : 0;
}

// Format seconds as m:ss (matches SongSelect's length display).
export function formatDuration(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
}
