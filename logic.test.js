const test = require('node:test');
const assert = require('node:assert');
const logic = require('./logic.js');

test('createGame initializes correctly with default seed', t => {
  const game = logic.createGame();
  assert.strictEqual(game.score, 0);
  assert.strictEqual(game.combo, 0);
  assert.strictEqual(game.bestCombo, 0);
  assert.strictEqual(game.hits, 0);
  assert.strictEqual(game.misses, 0);
  assert.strictEqual(game.shots, 0);
  assert.strictEqual(game.timeLeft, 60);
  assert.strictEqual(game.level, 1);
  assert.deepStrictEqual(game.targets, []);
  assert.strictEqual(game.nextId, 1);
  assert.strictEqual(game.running, false);
  assert.strictEqual(game.finished, false);
  assert.strictEqual(game.rngState, 12345);
  assert.strictEqual(game.spawnAcc, 0);
});

test('rand produces deterministic sequence', t => {
  const state = { rngState: 0 };
  const first = logic.rand(state);
  // first call sets rngState = 1013904223
  assert.strictEqual(state.rngState, 1013904223);
  assert.strictEqual(first, 1013904223 / 4294967296);
  const second = logic.rand(state);
  assert.strictEqual(state.rngState, (1013904223 * 1664525 + 1013904223) >>> 0);
  assert.strictEqual(second, state.rngState / 4294967296);
});

test('spawnInterval respects lower bound', t => {
  const state = { level: 1 };
  assert.strictEqual(logic.spawnInterval(state), 0.9);
  state.level = 10; // 0.9 - 9*0.08 = 0.18 -> clamped to 0.35
  assert.strictEqual(logic.spawnInterval(state), 0.35);
});

test('spawnTarget creates target with correct properties', t => {
  const state = logic.createGame(1);
  const width = 200;
  const height = 200;
  const target = logic.spawnTarget(state, width, height);
  assert.strictEqual(target.id, 1);
  assert.ok(['normal', 'fast', 'gold', 'bomb'].includes(target.kind));
  const kindMap = {
    normal: { points: 10, r: 34, ttl: 2.2 },
    fast: { points: 25, r: 24, ttl: 1.4 },
    gold: { points: 50, r: 26, ttl: 1.1 },
    bomb: { points: -30, r: 30, ttl: 2.0 }
  };
  const spec = kindMap[target.kind];
  assert.strictEqual(target.points, spec.points);
  assert.strictEqual(target.r, spec.r);
  assert.strictEqual(target.ttl, spec.ttl);
  assert.strictEqual(target.maxTtl, spec.ttl);
  // Position must be inside margins
  const margin = 8;
  const minX = target.r + margin;
  const maxX = Math.max(minX, width - target.r - margin);
  const minY = target.r + margin;
  const maxY = Math.max(minY, height - target.r - margin);
  assert.ok(target.x >= minX && target.x <= maxX);
  assert.ok(target.y >= minY && target.y <= maxY);
  // State updated
  assert.strictEqual(state.targets.length, 1);
  assert.strictEqual(state.nextId, 2);
});

test('tick updates time, level, spawns, expires and finishes', t => {
  const state = logic.createGame();
  state.running = true;
  const width = 200;
  const height = 200;

  // Simulate 1 second tick – should spawn one target (interval 0.9)
  logic.tick(state, 1, width, height);
  assert.strictEqual(state.timeLeft, 59);
  assert.strictEqual(state.level, 1);
  assert.strictEqual(state.targets.length, 1);
  assert.ok(Math.abs(state.spawnAcc-0.1)<1e-9); // 1 - 0.9 = 0.1 leftover

  // Add a fast‑expiring target manually and tick past its ttl
  const fast = {
    id: 999,
    x: 100,
    y: 100,
    r: 24,
    kind: 'fast',
    ttl: 0.5,
    maxTtl: 0.5,
    points: 25
  };
  state.targets.push(fast);
  logic.tick(state, 0.6, width, height);
  // fast target should be removed and count as a miss, combo reset
  assert.strictEqual(state.targets.find(t => t.id === 999), undefined);
  assert.strictEqual(state.misses, 1);
  assert.strictEqual(state.combo, 0);

  // Advance time to end of round
  state.timeLeft = 0.5;
  logic.tick(state, 1, width, height);
  assert.strictEqual(state.timeLeft, 0);
  assert.strictEqual(state.finished, true);
  assert.strictEqual(state.running, false);
});

test('shoot hits normal target, updates combo and score', t => {
  const state = logic.createGame();
  state.running = true;
  // create a known normal target at (50,50)
  const target = {
    id: 1,
    x: 50,
    y: 50,
    r: 34,
    kind: 'normal',
    ttl: 2,
    maxTtl: 2,
    points: 10
  };
  state.targets.push(target);
  const result = logic.shoot(state, 50, 50);
  assert.deepStrictEqual(result, {
    hit: true,
    kind: 'normal',
    points: 10, // combo =1, bonus =0
    combo: 1
  });
  assert.strictEqual(state.shots, 1);
  assert.strictEqual(state.hits, 1);
  assert.strictEqual(state.misses, 0);
  assert.strictEqual(state.combo, 1);
  assert.strictEqual(state.bestCombo, 1);
  assert.strictEqual(state.score, 10);
  assert.strictEqual(state.targets.length, 0);
});

test('shoot bomb penalises score and resets combo', t => {
  const state = logic.createGame();
  state.running = true;
  state.score = 20;
  const bomb = {
    id: 2,
    x: 30,
    y: 30,
    r: 30,
    kind: 'bomb',
    ttl: 2,
    maxTtl: 2,
    points: -30
  };
  state.targets.push(bomb);
  const result = logic.shoot(state, 30, 30);
  assert.deepStrictEqual(result, { hit: true, kind: 'bomb', points: -30 });
  assert.strictEqual(state.score, 0); // never below zero
  assert.strictEqual(state.combo, 0);
  assert.strictEqual(state.misses, 1);
  assert.strictEqual(state.shots, 1);
});

test('shoot miss increments misses and resets combo', t => {
  const state = logic.createGame();
  state.running = true;
  state.combo = 3;
  const result = logic.shoot(state, 999, 999);
  assert.deepStrictEqual(result, { hit: false });
  assert.strictEqual(state.misses, 1);
  assert.strictEqual(state.combo, 0);
  assert.strictEqual(state.shots, 1);
});

test('combo bonus increments every 5 hits', t => {
  const state = logic.createGame();
  state.running = true;
  // simulate 5 normal hits
  for (let i = 0; i < 5; i++) {
    const t = {
      id: i,
      x: i * 10,
      y: i * 10,
      r: 34,
      kind: 'normal',
      ttl: 2,
      maxTtl: 2,
      points: 10
    };
    state.targets.push(t);
    const res = logic.shoot(state, t.x, t.y);
    assert.strictEqual(res.combo, i + 1);
    if (i === 4) {
      // after 5th hit, bonus = floor(5/5)*5 =5
      assert.strictEqual(res.points, 15);
    } else {
      assert.strictEqual(res.points, 10);
    }
  }
  assert.strictEqual(state.score, 10 * 4 + 15);
  assert.strictEqual(state.bestCombo, 5);
});

test('accuracy calculation', t => {
  const state = logic.createGame();
  state.shots = 10;
  state.hits = 7;
  assert.strictEqual(logic.accuracy(state), 70);
  state.shots = 0;
  assert.strictEqual(logic.accuracy(state), 0);
});

test('rankFor thresholds', t => {
  assert.strictEqual(logic.rankFor(950), 'Sky Legend');
  assert.strictEqual(logic.rankFor(900), 'Sky Legend');
  assert.strictEqual(logic.rankFor(850), 'Sharpshooter');
  assert.strictEqual(logic.rankFor(650), 'Sharpshooter');
  assert.strictEqual(logic.rankFor(600), 'Flick Pro');
  assert.strictEqual(logic.rankFor(450), 'Flick Pro');
  assert.strictEqual(logic.rankFor(300), 'Rising Star');
  assert.strictEqual(logic.rankFor(250), 'Rising Star');
  assert.strictEqual(logic.rankFor(200), 'Warm-Up');
});

test('addScore normalises name, score, sorts and caps at 10 entries', t => {
  const list = [
    { name: 'AAA', score: 100, date: '2020-01-01' },
    { name: 'BBB', score: 200, date: '2020-01-02' }
  ];
  const newList = logic.addScore(list, '  VeryLongPlayerNameExceedingLimit  ', '300');
  assert.strictEqual(newList.length, 3);
  // name trimmed and sliced to 12 chars
  assert.strictEqual(newList[0].name, 'VeryLongPlay');
  assert.strictEqual(newList[0].score, 300);
  // original list unchanged
  assert.strictEqual(list.length, 2);
  // sorting descending
  assert.deepStrictEqual(newList.map(e => e.score), [300, 200, 100]);

  // test default name when empty/undefined
  const def = logic.addScore([], undefined, 50);
  assert.strictEqual(def[0].name, 'PLAYER');

  // test non‑finite score becomes 0
  const zeroScore = logic.addScore([], 'Bob', NaN);
  assert.strictEqual(zeroScore[0].score, 0);

  // test top‑10 truncation
  const many = [];
  for (let i = 0; i < 15; i++) {
    many.push({ name: `P${i}`, score: i, date: '' });
  }
  const top10 = logic.addScore(many, 'Top', 1000);
  assert.strictEqual(top10.length, 10);
  assert.strictEqual(top10[0].score, 1000);
  assert.strictEqual(top10[0].name, 'Top');
});
