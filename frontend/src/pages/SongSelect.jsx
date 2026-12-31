// Song Select — the heart of the rhythm-dance category archetype (PARITY.md §2.2).
//
// Provides the full selection flow a player expects from the genre: browse songs by
// group/folder, search/sort/filter the catalog, inspect a song (banner, BPM/length/genre,
// Groove-Radar), pick a difficulty, see clear-lamp status and personal best, then launch
// play. Data comes from the local catalog (src/data/songs.js), shaped to swap for a real
// song API later without touching this UI.

import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { FeatureSwitch } from '../components/FeatureSwitch.jsx';
import {
    loadCatalog,
    groupsOf,
    difficultiesOf,
    clearTierOf,
    bestScoreOf,
    maxMeterOf,
    formatLength,
    SORT_MODES,
    DIFFICULTIES,
    RADAR_AXES,
} from '../data/songs.js';
import './SongSelect.css';

export function SongSelect() {
    const navigate = useNavigate();

    const [catalog, setCatalog] = useState([]);
    const [loading, setLoading] = useState(true);

    // Selection / browsing state (the archetype controls).
    const [group, setGroup] = useState('ALL');
    const [query, setQuery] = useState('');
    const [sortMode, setSortMode] = useState('group');
    const [difficultyFilter, setDifficultyFilter] = useState('ALL');
    const [playedFilter, setPlayedFilter] = useState('ALL'); // ALL | PLAYED | UNPLAYED
    const [selectedId, setSelectedId] = useState(null);
    const [difficulty, setDifficulty] = useState(null);

    useEffect(() => {
        let alive = true;
        loadCatalog().then((songs) => {
            if (!alive) return;
            setCatalog(songs);
            setLoading(false);
            // Default selection: first song, on its easiest available difficulty.
            if (songs.length > 0) {
                setSelectedId(songs[0].id);
                const diffs = difficultiesOf(songs[0]);
                setDifficulty(diffs[0] || null);
            }
        });
        return () => {
            alive = false;
        };
    }, []);

    const groups = useMemo(() => ['ALL', ...groupsOf(catalog)], [catalog]);

    // Apply group + search + filters, then sort.
    const visibleSongs = useMemo(() => {
        const q = query.trim().toLowerCase();
        let list = catalog.filter((song) => {
            if (group !== 'ALL' && song.group !== group) return false;
            if (q && !(song.title.toLowerCase().includes(q) || song.artist.toLowerCase().includes(q) || song.genre.toLowerCase().includes(q))) return false;
            if (difficultyFilter !== 'ALL' && !difficultiesOf(song).includes(difficultyFilter)) return false;
            if (playedFilter === 'PLAYED' && bestScoreOf(song) === 0) return false;
            if (playedFilter === 'UNPLAYED' && bestScoreOf(song) > 0) return false;
            return true;
        });

        const cmp = {
            group: (a, b) => a.group.localeCompare(b.group) || a.title.localeCompare(b.title),
            title: (a, b) => a.title.localeCompare(b.title),
            bpm: (a, b) => a.bpm - b.bpm,
            artist: (a, b) => a.artist.localeCompare(b.artist),
            length: (a, b) => a.lengthSec - b.lengthSec,
            difficulty: (a, b) => maxMeterOf(a) - maxMeterOf(b),
            popularity: (a, b) => b.playCount - a.playCount,
            best: (a, b) => bestScoreOf(b) - bestScoreOf(a),
        }[sortMode];
        return [...list].sort(cmp);
    }, [catalog, group, query, sortMode, difficultyFilter, playedFilter]);

    const selected = catalog.find((s) => s.id === selectedId) || visibleSongs[0] || null;
    const selectedChart = selected && difficulty ? selected.charts[difficulty] : null;
    const clearTier = selected ? clearTierOf(selected) : null;
    const bestScore = selectedChart?.best?.score || 0;

    function handleSelect(song) {
        setSelectedId(song.id);
        // Keep the chosen difficulty if the new song has it; otherwise fall back.
        const diffs = difficultiesOf(song);
        if (!difficulty || !diffs.includes(difficulty)) {
            setDifficulty(diffs[0] || null);
        }
    }

    function handlePlay() {
        if (!selected) return;
        // Carry the selection into the gameplay surface (built in the next parity step).
        navigate(`/play?song=${encodeURIComponent(selected.id)}&difficulty=${encodeURIComponent(difficulty || '')}`);
    }

    return (
        <div className="song-select">
            {/* Toolbar: search + sort + difficulty filter + played filter */}
            <div className="ss-toolbar">
                <input
                    className="cyber-input"
                    type="search"
                    placeholder="SEARCH SONGS, ARTISTS, GENRES..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="Search songs"
                />
                <select className="ss-select" value={sortMode} onChange={(e) => setSortMode(e.target.value)} aria-label="Sort by">
                    {SORT_MODES.map((m) => (
                        <option key={m.id} value={m.id}>SORT: {m.label}</option>
                    ))}
                </select>
                <select className="ss-select" value={difficultyFilter} onChange={(e) => setDifficultyFilter(e.target.value)} aria-label="Filter by difficulty">
                    <option value="ALL">ALL DIFFICULTIES</option>
                    {DIFFICULTIES.map((d) => (
                        <option key={d} value={d}>{d.toUpperCase()}</option>
                    ))}
                </select>
                <FeatureSwitch flag="songSelectOrganize">
                    <select className="ss-select" value={playedFilter} onChange={(e) => setPlayedFilter(e.target.value)} aria-label="Filter by played status">
                        <option value="ALL">ALL SONGS</option>
                        <option value="PLAYED">PLAYED</option>
                        <option value="UNPLAYED">UNPLAYED</option>
                    </select>
                </FeatureSwitch>
                <span className="ss-count">{visibleSongs.length} / {catalog.length} SONGS</span>
            </div>

            {/* Group / folder bar */}
            <FeatureSwitch flag="songSelectOrganize">
            <div className="ss-groups" role="tablist" aria-label="Song groups">
                {groups.map((g) => (
                    <button
                        key={g}
                        type="button"
                        role="tab"
                        aria-selected={group === g}
                        className={`ss-group-tab ${group === g ? 'active' : ''}`}
                        onClick={() => setGroup(g)}
                    >
                        {g === 'ALL' ? 'ALL MUSIC' : g.toUpperCase()}
                    </button>
                ))}
            </div>
            </FeatureSwitch>

            {/* Left: selected-song info panel */}
            <aside className="ss-info">
                {selected ? (
                    <>
                        <div className="ss-banner" style={{ background: selected.jacket }}>
                            <div>
                                <div className="ss-banner-title">{selected.title}</div>
                                <div className="ss-banner-artist">{selected.artist}</div>
                            </div>
                        </div>

                        <div>
                            <div className="ss-meta-row"><span>BPM</span><strong>{selected.bpm}</strong></div>
                            <div className="ss-meta-row"><span>LENGTH</span><strong>{formatLength(selected.lengthSec)}</strong></div>
                            <div className="ss-meta-row"><span>GENRE</span><strong>{selected.genre.toUpperCase()}</strong></div>
                            <div className="ss-meta-row"><span>GROUP</span><strong>{selected.group.toUpperCase()}</strong></div>
                        </div>

                        {clearTier && (
                            <div className="ss-clear-badge" style={{ color: clearTier.color, alignSelf: 'flex-start' }}>
                                <span className="ss-clear-dot" />{clearTier.label}
                            </div>
                        )}

                        {/* Difficulty selector */}
                        <div>
                            <div className="ss-diff-title">SELECT DIFFICULTY</div>
                            <div className="ss-diff-list">
                                {difficultiesOf(selected).map((d) => {
                                    const chart = selected.charts[d];
                                    return (
                                        <div
                                            key={d}
                                            className={`ss-diff ${difficulty === d ? 'active' : ''}`}
                                            onClick={() => setDifficulty(d)}
                                            role="button"
                                            tabIndex={0}
                                            onKeyDown={(e) => e.key === 'Enter' && setDifficulty(d)}
                                        >
                                            <span className="ss-diff-name">{d}</span>
                                            <span className="ss-diff-meter">{chart.meter}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Groove-Radar for the selected difficulty */}
                        {selectedChart && (
                            <div className="ss-radar">
                                <div className="ss-diff-title">GROOVE RADAR</div>
                                {RADAR_AXES.map((axis) => (
                                    <div className="ss-radar-row" key={axis}>
                                        <span>{axis}</span>
                                        <div className="ss-radar-bar">
                                            <div className="ss-radar-fill" style={{ width: `${Math.round((selectedChart.radar[axis] || 0) * 100)}%` }} />
                                        </div>
                                        <span className="ss-radar-val">{Math.round((selectedChart.radar[axis] || 0) * 100)}</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Personal best */}
                        <div className="ss-best">
                            <div className="ss-best-label">PERSONAL BEST{difficulty ? ` — ${difficulty.toUpperCase()}` : ''}</div>
                            <div>
                                <span className="ss-best-score">{bestScore.toLocaleString()}</span>
                                {selectedChart?.best?.grade && <span className="ss-best-grade">{selectedChart.best.grade}</span>}
                            </div>
                        </div>

                        <button type="button" className="cyber-button ss-play" onClick={handlePlay}>
                            ▶ PLAY
                        </button>
                    </>
                ) : (
                    <div className="ss-empty">SELECT A SONG</div>
                )}
            </aside>

            {/* Right: song browser grid */}
            <section className="ss-browser" aria-label="Song browser">
                {loading ? (
                    <div className="ss-empty">LOADING CATALOG...</div>
                ) : visibleSongs.length === 0 ? (
                    <div className="ss-empty">NO SONGS MATCH YOUR FILTERS</div>
                ) : (
                    <div className="ss-grid">
                        {visibleSongs.map((song) => {
                            const tier = clearTierOf(song);
                            return (
                                <div
                                    key={song.id}
                                    className={`ss-card ${selectedId === song.id ? 'selected' : ''}`}
                                    onClick={() => handleSelect(song)}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => e.key === 'Enter' && handleSelect(song)}
                                >
                                    <div className="ss-card-jacket" style={{ background: song.jacket }}>♪</div>
                                    <div className="ss-card-body">
                                        <div className="ss-card-title">{song.title}</div>
                                        <div className="ss-card-artist">{song.artist}</div>
                                    </div>
                                    <span className="ss-card-clear" style={{ color: tier.color }} title={tier.label} />
                                    <span className="ss-card-meter">{maxMeterOf(song)}</span>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}
