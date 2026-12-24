/**
 * Sky Flick Arena — pure game logic (no DOM, no external dependencies).
 *
 * Works as a CommonJS module (Node) and as a browser global:
 *   - Node:    const logic = require('./logic.js');
 *   - Browser: window.SkyFlickLogic
 */

'use strict';

/* --------------------------------------------------------------------------
 * Deterministic RNG (LCG)
 * ------------------------------------------------------------------------ */

/**
 * Advance the state's LCG and return a float in [0, 1).
 * Uses the Numerical Recipes constants; Math.imul keeps 32-bit math exact.
 *
 * @param {object} state - game state containing rngState
 * @returns {number} pseudo-random value in [0, 1)
 */
function rand(state) {
  state.rngState = (Math.imul(state.rngState, 1664525) + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

/* --------------------------------------------------------------------------
 * Game state
 * ------------------------------------------------------------------------ */

/**
 * Create a fresh game state.
 *
 * @param {number} [seed] - optional seed for deterministic randomness
 * @returns {object} game state
 */
function createGame(seed) {
  const initialSeed =
    seed === undefined || seed === null ? 12345 : seed >>> 0;

  return {
    score: 0,
    combo: 0,
    bestCombo: 0,
    hits: 0,
    misses: 0,
    shots: 0,
    timeLeft: 60,
    level: 1,
    targets: [],
    nextId: 1,
    running: false,
    finished: false,
    rngState: initialSeed,
    // Internal accumulator used by tick() to pace target spawning.
    spawnAcc: 0
  };
}

/* --------------------------------------------------------------------------
 * Target spawning
 * ------------------------------------------------------------------------ */

/**
 * Current spawn interval in seconds. Shrinks as the level rises,
 * but never drops below 0.35s.
 *
 * @param {object} state
 * @returns {number} seconds between spawns
 */
function spawnInterval(state) {
  return Math.max(0.35, 0.9 - (state.level - 1) * 0.08);
}

/**
 * Spawn one target at a random position inside the play area margins.
 * Kind distribution: normal 70%, fast 20%, gold 7%, bomb 3%.
 *
 * @param {object} state
 * @param {number} width  - play area width
 * @param {number} height - play area height
 * @returns {object} the newly created target
 */
function spawnTarget(state, width, height) {
  // Pick a kind using a single weighted roll.
  const roll = rand(state);
  let kind;
  let points;
  let r;
  let ttl;

  if (roll < 0.7) {
    // Normal target: common, moderate points and lifetime.
    kind = 'normal';
    points = 10;
    r = 34;
    ttl = 2.2;
  } else if (roll < 0.9) {
    // Fast target: smaller, shorter-lived, worth more.
    kind = 'fast';
    points = 25;
    r = 24;
    ttl = 1.4;
  } else if (roll < 0.97) {
    // Gold target: rare, high value, very short lifetime.
    kind = 'gold';
    points = 50;
    r = 26;
    ttl = 1.1;
  } else {
    // Bomb: penalty target, must be avoided.
    kind = 'bomb';
    points = -30;
    r = 30;
    ttl = 2.0;
  }

  // Keep the whole circle inside the play area with a small margin.
  const margin = 8;
  const minX = r + margin;
  const maxX = Math.max(minX, width - r - margin);
  const minY = r + margin;
  const maxY = Math.max(minY, height - r - margin);

  const x = minX + rand(state) * (maxX - minX);
  const y = minY + rand(state) * (maxY - minY);

  const target = {
    id: state.nextId++,
    x,
    y,
    r,
    kind,
    ttl,
    maxTtl: ttl,
    points
  };

  state.targets.push(target);
  return target;
}

/* --------------------------------------------------------------------------
 * Simulation tick
 * ------------------------------------------------------------------------ */

/**
 * Advance the game by dt seconds.
 * Handles the clock, level progression, target aging/expiry and spawning.
 *
 * @param {object} state
 * @param {number} dt     - elapsed seconds
 * @param {number} width  - play area width
 * @param {number} height - play area height
 */
function tick(state, dt, width, height) {
  if (!state.running) return;

  // Advance the countdown, clamped at zero.
  state.timeLeft = Math.max(0, state.timeLeft - dt);

  // Level rises every 12 seconds elapsed (1 + floor(elapsed / 12)).
  state.level = 1 + Math.floor((60 - state.timeLeft) / 12);

  // Age all targets; remove expired ones.
  // Expired non-bomb targets count as a miss and break the combo.
  for (let i = state.targets.length - 1; i >= 0; i--) {
    const target = state.targets[i];
    target.ttl -= dt;

    if (target.ttl <= 0) {
      state.targets.splice(i, 1);
      if (target.kind !== 'bomb') {
        state.misses++;
        state.combo = 0;
      }
    }
  }

  // Spawn new targets while the accumulator allows (only while time remains).
  if (state.timeLeft > 0) {
    state.spawnAcc += dt;
    const interval = spawnInterval(state);

    while (state.spawnAcc >= interval) {
      state.spawnAcc -= interval;
      spawnTarget(state, width, height);
    }
  }

  // End the round when the clock runs out.
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.finished = true;
    state.running = false;
  }
}

/* --------------------------------------------------------------------------
 * Shooting
 * ------------------------------------------------------------------------ */

/**
 * Register a shot at (x, y).
 * Finds the topmost (most recently spawned) target containing the point.
 *
 * @param {object} state
 * @param {number} x
 * @param {number} y
 * @returns {object} result describing the shot
 */
function shoot(state, x, y) {
  state.shots++;

  // Topmost target = last spawned = last in the array.
  let hitIndex = -1;
  for (let i = state.targets.length - 1; i >= 0; i--) {
    const target = state.targets[i];
    const dx = x - target.x;
    const dy = y - target.y;

    if (dx * dx + dy * dy <= target.r * target.r) {
      hitIndex = i;
      break;
    }
  }

  // No target under the crosshair: plain miss.
  if (hitIndex === -1) {
    state.misses++;
    state.combo = 0;
    return { hit: false };
  }

  // Remove the hit target.
  const target = state.targets.splice(hitIndex, 1)[0];

  // Bomb: penalty, breaks combo, counts as a miss, never below zero score.
  if (target.kind === 'bomb') {
    state.score = Math.max(0, state.score - 30);
    state.combo = 0;
    state.misses++;
    return { hit: true, kind: 'bomb', points: -30 };
  }

  // Regular hit: extend combo, award base points plus combo bonus.
  state.combo++;
  if (state.combo > state.bestCombo) {
    state.bestCombo = state.combo;
  }
  state.hits++;

  const bonus = Math.floor(state.combo / 5) * 5;
  const points = target.points + bonus;
  state.score += points;

  return {
    hit: true,
    kind: target.kind,
    points,
    combo: state.combo
  };
}

/* --------------------------------------------------------------------------
 * Stats & ranking
 * ------------------------------------------------------------------------ */

/**
 * Shot accuracy as a rounded percentage (0 when no shots fired).
 *
 * @param {object} state
 * @returns {number} 0..100
 */
function accuracy(state) {
  return state.shots ? Math.round((state.hits / state.shots) * 100) : 0;
}

/**
 * Map a final score to a rank title.
 *
 * @param {number} score
 * @returns {string} rank name
 */
function rankFor(score) {
  if (score >= 900) return 'Sky Legend';
  if (score >= 650) return 'Sharpshooter';
  if (score >= 450) return 'Flick Pro';
  if (score >= 250) return 'Rising Star';
  return 'Warm-Up';
}

/* --------------------------------------------------------------------------
 * Leaderboard helpers
 * ------------------------------------------------------------------------ */

/**
 * Add a score to a leaderboard and return a new sorted top-10 list.
 * Does not mutate the input list.
 *
 * @param {Array<{name:string, score:number, date:string}>} list
 * @param {string} name  - trimmed, max 12 chars, defaults to 'PLAYER'
 * @param {number} score
 * @returns {Array<{name:string, score:number, date:string}>} sorted desc, top 10
 */
function addScore(list, name, score) {
  // Normalize the player name.
  const cleanName =
    String(name === undefined || name === null ? '' : name)
      .trim()
      .slice(0, 12) || 'PLAYER';

  // Normalize the score.
  const numericScore = Number(score);
  const safeScore = Number.isFinite(numericScore) ? numericScore : 0;

  const entry = {
    name: cleanName,
    score: safeScore,
    date: new Date().toISOString()
  };

  // Copy existing entries, append the new one, sort descending, keep top 10.
  const next = Array.isArray(list) ? list.slice() : [];
  next.push(entry);
  next.sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));

  return next.slice(0, 10);
}

/* --------------------------------------------------------------------------
 * Exports
 * ------------------------------------------------------------------------ */

const SkyFlickLogic = {
  createGame,
  rand,
  spawnTarget,
  spawnInterval,
  tick,
  shoot,
  accuracy,
  rankFor,
  addScore
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SkyFlickLogic;
}

if (typeof window !== 'undefined') {
  window.SkyFlickLogic = SkyFlickLogic;
}
