import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { RhythmGame } from '../components/RhythmGame';
import { loadCatalog, difficultiesOf } from '../data/songs.js';
import './Play.css';

// Play — the /play surface that closes the dance loop (Dec 31, 2026 wiring).
// SongSelect navigates here as /play?song=<id>&difficulty=<name>. This page
// resolves the selection against the local catalog, mounts RhythmGame for
// the run, accumulates the run's real data from the game's own callbacks,
// and on finish hands a Results-shaped payload to /results (router state +
// a sessionStorage mirror so a refresh keeps it).
//
// Honest mappings, stated once here:
// - RhythmGame is an endless note miner with its own judgment ladder
//   (PERFECT 100 / GOOD 50 / OK 10 / MISS -10). The Results archetype uses
//   the six-tier ladder; the mapping is PERFECT→PERFECT, GOOD→GOOD,
//   OK→GREAT, MISS→MISS (MARVELOUS and BAD stay 0 — the game never emits
//   them).
// - Score percent = positive points earned / (judged notes × 100), then
//   normalized onto the Results archetype's 1,000,000-point scale.
// - The run clock starts on the first judged event and runs for the
//   song's catalog length; FINISH RUN ends early. A run is "cleared" if
//   it reaches full length, or ends early with at least half the song
//   played and at least one judged note; otherwise it is a fail.
// - Calories are a rough estimate at the sample result's ratio
//   (~0.33 kcal/sec of play), labelled as effort, not measurement.

const SECTIONS = 12;
const POINTS = { PERFECT: 100, GOOD: 50, OK: 10, MISS: 0 };
const TIER_OF = { PERFECT: 'PERFECT', GOOD: 'GOOD', OK: 'GREAT', MISS: 'MISS' };

export function Play() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const songId = params.get('song') || '';
    const diffParam = params.get('difficulty') || '';

    // loadCatalog() is async (returns a Promise — SongSelect consumes it with
    // .then). Load in an effect; `song` stays undefined while loading and
    // becomes null when the id is unknown.
    const [song, setSong] = useState(undefined);
    useEffect(() => {
        let live = true;
        loadCatalog().then((catalog) => {
            if (live) setSong(catalog.find((s) => s.id === songId) || null);
        });
        return () => { live = false; };
    }, [songId]);
    const difficultyName = useMemo(() => {
        if (!song) return '';
        const avail = difficultiesOf(song);
        return avail.includes(diffParam) ? diffParam : avail[0];
    }, [song, diffParam]);
    const chart = song ? song.charts[difficultyName] : null;
    const lengthSec = song?.lengthSec || 120;

    const [hudScore, setHudScore] = useState(0);
    const [hudCombo, setHudCombo] = useState(0);
    const [elapsed, setElapsed] = useState(0);
    const [started, setStarted] = useState(false);

    const acc = useRef({
        score: 0, earned: 0, judged: 0, combo: 0, maxCombo: 0,
        tally: { MARVELOUS: 0, PERFECT: 0, GREAT: 0, GOOD: 0, BAD: 0, MISS: 0 },
        sections: Array.from({ length: SECTIONS }, () => ({ earned: 0, judged: 0 })),
        startAt: null, finished: false,
    });

    const finish = useCallback(() => {
        const a = acc.current;
        if (a.finished || !song) return;
        a.finished = true;
        const playedSec = a.startAt ? Math.min(lengthSec, Math.max(0, Math.round((Date.now() - a.startAt) / 1000))) : 0;
        const percent = a.judged ? Math.max(0, a.earned) / (a.judged * 100) : 0;
        const score = Math.round(percent * 1000000);
        const cleared = playedSec >= lengthSec || (a.judged > 0 && playedSec >= lengthSec / 2);

        const bestKey = `bobcoin.best.${song.id}.${difficultyName}`;
        let previousBest = 0;
        try {
            previousBest = Number(localStorage.getItem(bestKey) || 0) || 0;
            if (score > previousBest) localStorage.setItem(bestKey, String(score));
        } catch { /* storage unavailable — personal best just won't persist */ }

        const result = {
            songId: song.id,
            difficulty: difficultyName,
            song: { title: song.title, artist: song.artist, bpm: song.bpm, durationSec: lengthSec, jacket: song.jacket },
            chart: { difficulty: difficultyName.toUpperCase(), meter: chart?.meter ?? 0 },
            cleared,
            score,
            maxScore: 1000000,
            maxCombo: a.maxCombo,
            judgmentTally: a.tally,
            calories: Math.round(playedSec * 0.33),
            durationSec: playedSec,
            personalBest: { previousBest, isRecord: score > previousBest },
            scoreGraph: a.sections.map((s) => (s.judged ? s.earned / (s.judged * 100) : 0)),
        };
        try { sessionStorage.setItem('bobcoin.lastResult', JSON.stringify(result)); } catch { /* mirror is best-effort */ }
        navigate('/results', { state: { result }, replace: true });
    }, [song, difficultyName, chart, lengthSec, navigate]);

    // Run clock: starts on the first judged event, auto-finishes at song length.
    useEffect(() => {
        if (!started) return undefined;
        const t = setInterval(() => {
            const a = acc.current;
            if (!a.startAt) return;
            const el = (Date.now() - a.startAt) / 1000;
            setElapsed(el);
            if (el >= lengthSec) finish();
        }, 250);
        return () => clearInterval(t);
    }, [started, lengthSec, finish]);

    const markStarted = useCallback(() => {
        const a = acc.current;
        if (!a.startAt) { a.startAt = Date.now(); setStarted(true); }
    }, []);

    const onScoreUpdate = useCallback((delta) => {
        markStarted();
        const a = acc.current;
        a.score = Math.max(0, a.score + delta);
        setHudScore(a.score);
    }, [markStarted]);

    const onLogEvent = useCallback((ev) => {
        markStarted();
        const a = acc.current;
        const tier = TIER_OF[ev.result] || 'MISS';
        a.tally[tier] = (a.tally[tier] || 0) + 1;
        a.judged += 1;
        a.earned += POINTS[ev.result] ?? 0;
        if (ev.result === 'MISS') a.combo = 0; else a.combo += 1;
        a.maxCombo = Math.max(a.maxCombo, a.combo);
        setHudCombo(a.combo);
        if (a.startAt) {
            const frac = Math.min(0.999, Math.max(0, (Date.now() - a.startAt) / 1000 / lengthSec));
            const s = a.sections[Math.floor(frac * SECTIONS)];
            s.judged += 1; s.earned += POINTS[ev.result] ?? 0;
        }
    }, [markStarted, lengthSec]);

    if (song === undefined) {
        return (
            <div className="pl-wrap">
                <h2>LOADING CATALOG...</h2>
            </div>
        );
    }

    if (!song) {
        return (
            <div className="pl-wrap">
                <h2>SONG NOT FOUND</h2>
                <p>No catalog entry for “{songId || '(none)'}”.</p>
                <button type="button" className="cyber-button" onClick={() => navigate('/songs')}>SONG SELECT</button>
            </div>
        );
    }

    const remaining = Math.max(0, Math.ceil(lengthSec - elapsed));

    return (
        <div className="pl-wrap">
            <div className="pl-head">
                <div className="pl-song">
                    <span className="pl-title">{song.title}</span>
                    <span className="pl-meta">{song.artist} · {difficultyName} {chart?.meter ?? ''} · {song.bpm} BPM</span>
                </div>
                <div className="pl-hud">
                    <span>SCORE {hudScore.toLocaleString()}</span>
                    <span>COMBO {hudCombo}</span>
                    <span>{started ? `${remaining}s` : `${lengthSec}s`}</span>
                    <button type="button" className="cyber-button small" onClick={finish}>FINISH RUN</button>
                </div>
            </div>
            <RhythmGame onScoreUpdate={onScoreUpdate} onLogEvent={onLogEvent} />
        </div>
    );
}
