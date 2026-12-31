// Local song catalog backing the Song Select archetype.
//
// There is no song API on the bobcoin backend (api.js is all lattice/supernode/crypto),
// so this module provides a structured in-memory catalog. Its shape is intentionally the
// shape a real song service would return, so we can later replace `loadCatalog()` with a
// fetch from api.js (or a dedicated song service) without touching the SongSelect UI.
//
// Element vocabulary matches the rhythm-dance category archetype (see PARITY.md §2.2):
// grouping/folders, sort orders, filters, banner/jacket, song info (BPM/length/genre),
// difficulty meters, clear-lamp status, personal best, and Groove-Radar stats.

export const DIFFICULTIES = ['Beginner', 'Easy', 'Medium', 'Hard', 'Challenge'];

// Groove-Radar axes (0..1) — the song-characteristic radar used across the category.
export const RADAR_AXES = ['stream', 'voltage', 'air', 'freeze', 'chaos'];

export const SORT_MODES = [
  { id: 'group', label: 'GROUP' },
  { id: 'title', label: 'TITLE' },
  { id: 'bpm', label: 'BPM' },
  { id: 'artist', label: 'ARTIST' },
  { id: 'length', label: 'LENGTH' },
  { id: 'difficulty', label: 'DIFFICULTY' },
  { id: 'popularity', label: 'PLAYS' },
  { id: 'best', label: 'BEST SCORE' },
];

// Clear-lamp tiers (higher = better mastery). Drives the border/badge color per song.
export const CLEAR_TIERS = {
  unplayed: { id: 'unplayed', label: 'NOT PLAYED', color: '#555' },
  failed: { id: 'failed', label: 'FAILED', color: '#7a2b2b' },
  clear: { id: 'clear', label: 'CLEAR', color: '#8a2be2' },
  fc_good: { id: 'fc_good', label: 'GOOD FULL COMBO', color: '#2b7bff' },
  fc_great: { id: 'fc_great', label: 'GREAT FULL COMBO', color: '#28d17c' },
  fc_perfect: { id: 'fc_perfect', label: 'PERFECT FULL COMBO', color: '#ffd24a' },
};

// Sample catalog. `jacket` is a CSS gradient so no image assets are required; a real
// catalog would carry a banner/jacket URL here.
const CATALOG = [
  {
    id: 'neon-skyline', title: 'Neon Skyline', artist: 'VoltDriver', group: 'Originals',
    genre: 'Electronica', bpm: 128, lengthSec: 142, playCount: 214, jacket: 'linear-gradient(135deg,#0ff,#0050ff)',
    charts: {
      Beginner: { meter: 2, radar: { stream: 0.2, voltage: 0.3, air: 0.1, freeze: 0.2, chaos: 0.1 }, best: { score: 920000, grade: 'AA', clear: 'fc_great' } },
      Easy: { meter: 5, radar: { stream: 0.4, voltage: 0.5, air: 0.3, freeze: 0.3, chaos: 0.2 }, best: { score: 845000, grade: 'A', clear: 'clear' } },
      Medium: { meter: 8, radar: { stream: 0.6, voltage: 0.7, air: 0.5, freeze: 0.5, chaos: 0.4 }, best: null },
      Hard: { meter: 11, radar: { stream: 0.8, voltage: 0.8, air: 0.7, freeze: 0.6, chaos: 0.6 }, best: null },
      Challenge: { meter: 14, radar: { stream: 1, voltage: 0.9, air: 0.9, freeze: 0.8, chaos: 0.9 }, best: null },
    },
  },
  {
    id: 'midnight-circuit', title: 'Midnight Circuit', artist: 'Parallax', group: 'Originals',
    genre: 'Techno', bpm: 150, lengthSec: 128, playCount: 187, jacket: 'linear-gradient(135deg,#ff0055,#ff8a00)',
    charts: {
      Easy: { meter: 6, radar: { stream: 0.5, voltage: 0.6, air: 0.3, freeze: 0.4, chaos: 0.3 }, best: { score: 780000, grade: 'B', clear: 'failed' } },
      Medium: { meter: 9, radar: { stream: 0.7, voltage: 0.8, air: 0.5, freeze: 0.6, chaos: 0.5 }, best: null },
      Hard: { meter: 12, radar: { stream: 0.9, voltage: 0.9, air: 0.8, freeze: 0.7, chaos: 0.7 }, best: null },
      Challenge: { meter: 15, radar: { stream: 1, voltage: 1, air: 1, freeze: 0.9, chaos: 1 }, best: null },
    },
  },
  {
    id: 'aurora-run', title: 'Aurora Run', artist: 'Lumen', group: 'Originals',
    genre: 'Trance', bpm: 140, lengthSec: 165, playCount: 156, jacket: 'linear-gradient(135deg,#7c4dff,#0ff)',
    charts: {
      Beginner: { meter: 1, radar: { stream: 0.15, voltage: 0.2, air: 0.1, freeze: 0.15, chaos: 0.1 }, best: { score: 990000, grade: 'AAA', clear: 'fc_perfect' } },
      Easy: { meter: 4, radar: { stream: 0.35, voltage: 0.4, air: 0.25, freeze: 0.3, chaos: 0.2 }, best: { score: 910000, grade: 'AA', clear: 'fc_good' } },
      Medium: { meter: 7, radar: { stream: 0.55, voltage: 0.6, air: 0.45, freeze: 0.5, chaos: 0.4 }, best: { score: 800000, grade: 'A', clear: 'clear' } },
      Hard: { meter: 10, radar: { stream: 0.75, voltage: 0.8, air: 0.65, freeze: 0.6, chaos: 0.6 }, best: null },
      Challenge: { meter: 13, radar: { stream: 0.95, voltage: 0.9, air: 0.85, freeze: 0.8, chaos: 0.85 }, best: null },
    },
  },
  {
    id: 'pixel-storm', title: 'Pixel Storm', artist: '8-Bit Ronin', group: 'Classics',
    genre: 'Chiptune', bpm: 172, lengthSec: 110, playCount: 203, jacket: 'linear-gradient(135deg,#00ff88,#0050ff)',
    charts: {
      Easy: { meter: 7, radar: { stream: 0.7, voltage: 0.7, air: 0.6, freeze: 0.3, chaos: 0.6 }, best: { score: 700000, grade: 'B', clear: 'failed' } },
      Medium: { meter: 10, radar: { stream: 0.85, voltage: 0.85, air: 0.75, freeze: 0.5, chaos: 0.8 }, best: null },
      Hard: { meter: 13, radar: { stream: 1, voltage: 0.95, air: 0.9, freeze: 0.7, chaos: 0.95 }, best: null },
    },
  },
  {
    id: 'crimson-pulse', title: 'Crimson Pulse', artist: 'Vanta', group: 'Classics',
    genre: 'Drum & Bass', bpm: 174, lengthSec: 132, playCount: 141, jacket: 'linear-gradient(135deg,#ff0055,#7c4dff)',
    charts: {
      Medium: { meter: 9, radar: { stream: 0.8, voltage: 0.9, air: 0.7, freeze: 0.5, chaos: 0.7 }, best: { score: 650000, grade: 'C', clear: 'failed' } },
      Hard: { meter: 12, radar: { stream: 0.95, voltage: 1, air: 0.85, freeze: 0.7, chaos: 0.9 }, best: null },
      Challenge: { meter: 16, radar: { stream: 1, voltage: 1, air: 1, freeze: 0.9, chaos: 1 }, best: null },
    },
  },
  {
    id: 'starlight-saga', title: 'Starlight Saga', artist: 'Hikari', group: 'Anime',
    genre: 'J-Pop', bpm: 132, lengthSec: 155, playCount: 178, jacket: 'linear-gradient(135deg,#ff8a00,#ff0055)',
    charts: {
      Beginner: { meter: 2, radar: { stream: 0.25, voltage: 0.3, air: 0.2, freeze: 0.2, chaos: 0.15 }, best: { score: 880000, grade: 'A', clear: 'clear' } },
      Easy: { meter: 5, radar: { stream: 0.45, voltage: 0.5, air: 0.35, freeze: 0.35, chaos: 0.3 }, best: null },
      Medium: { meter: 8, radar: { stream: 0.65, voltage: 0.65, air: 0.55, freeze: 0.5, chaos: 0.45 }, best: null },
      Hard: { meter: 11, radar: { stream: 0.8, voltage: 0.8, air: 0.7, freeze: 0.65, chaos: 0.6 }, best: null },
    },
  },
  {
    id: 'mecha-hearts', title: 'Mecha Hearts', artist: 'K-On! Machine', group: 'Anime',
    genre: 'J-Rock', bpm: 155, lengthSec: 148, playCount: 132, jacket: 'linear-gradient(135deg,#0ff,#ff0055)',
    charts: {
      Easy: { meter: 6, radar: { stream: 0.55, voltage: 0.6, air: 0.5, freeze: 0.4, chaos: 0.4 }, best: { score: 720000, grade: 'B', clear: 'clear' } },
      Medium: { meter: 9, radar: { stream: 0.75, voltage: 0.75, air: 0.65, freeze: 0.6, chaos: 0.55 }, best: null },
      Hard: { meter: 12, radar: { stream: 0.9, voltage: 0.9, air: 0.8, freeze: 0.75, chaos: 0.75 }, best: null },
      Challenge: { meter: 15, radar: { stream: 1, voltage: 0.95, air: 0.95, freeze: 0.9, chaos: 0.95 }, best: null },
    },
  },
  {
    id: 'gravity-drop', title: 'Gravity Drop', artist: 'Orbit', group: 'Electronica',
    genre: 'Future Bass', bpm: 145, lengthSec: 138, playCount: 165, jacket: 'linear-gradient(135deg,#28d17c,#0ff)',
    charts: {
      Beginner: { meter: 3, radar: { stream: 0.3, voltage: 0.35, air: 0.25, freeze: 0.25, chaos: 0.2 }, best: null },
      Easy: { meter: 6, radar: { stream: 0.5, voltage: 0.55, air: 0.45, freeze: 0.4, chaos: 0.35 }, best: { score: 810000, grade: 'A', clear: 'clear' } },
      Medium: { meter: 9, radar: { stream: 0.7, voltage: 0.75, air: 0.6, freeze: 0.55, chaos: 0.5 }, best: null },
      Hard: { meter: 12, radar: { stream: 0.9, voltage: 0.9, air: 0.8, freeze: 0.7, chaos: 0.7 }, best: null },
    },
  },
  {
    id: 'velocity', title: 'Velocity', artist: 'Mach', group: 'Electronica',
    genre: 'Hardstyle', bpm: 160, lengthSec: 122, playCount: 198, jacket: 'linear-gradient(135deg,#ffd24a,#ff0055)',
    charts: {
      Medium: { meter: 10, radar: { stream: 0.85, voltage: 0.9, air: 0.7, freeze: 0.5, chaos: 0.7 }, best: { score: 600000, grade: 'C', clear: 'failed' } },
      Hard: { meter: 13, radar: { stream: 1, voltage: 1, air: 0.9, freeze: 0.75, chaos: 0.9 }, best: null },
      Challenge: { meter: 17, radar: { stream: 1, voltage: 1, air: 1, freeze: 0.95, chaos: 1 }, best: null },
    },
  },
];

/** Simulated async catalog load — swap for a real fetch (api.js) later. */
export function loadCatalog() {
  return Promise.resolve(CATALOG.map((s) => ({ ...s })));
}

/** Group names in catalog order (the folder bar / sections). */
export function groupsOf(catalog) {
  const seen = [];
  for (const song of catalog) {
    if (!seen.includes(song.group)) seen.push(song.group);
  }
  return seen;
}

/** Available difficulties for a song, in archetype order. */
export function difficultiesOf(song) {
  return DIFFICULTIES.filter((d) => song.charts && song.charts[d]);
}

/** Highest clear tier across a song's charts — the song-level clear-lamp. */
export function clearTierOf(song) {
  const order = ['unplayed', 'failed', 'clear', 'fc_good', 'fc_great', 'fc_perfect'];
  let best = 'unplayed';
  for (const d of difficultiesOf(song)) {
    const clear = song.charts[d].best?.clear;
    if (clear && order.indexOf(clear) > order.indexOf(best)) best = clear;
  }
  return CLEAR_TIERS[best];
}

/** Best score across a song's charts (for the "BEST SCORE" sort + info panel). */
export function bestScoreOf(song) {
  let best = 0;
  for (const d of difficultiesOf(song)) {
    const s = song.charts[d].best?.score || 0;
    if (s > best) best = s;
  }
  return best;
}

/** Highest available meter (for the "DIFFICULTY" sort). */
export function maxMeterOf(song) {
  let m = 0;
  for (const d of difficultiesOf(song)) m = Math.max(m, song.charts[d].meter);
  return m;
}

/** Format seconds as m:ss. */
export function formatLength(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
