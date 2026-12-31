import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, HILL, CAKE, upgradeOptions, doubleBarrels } from '../engine.js';

function setupTower(path, specialization) {
  const game = new Game(() => 0.5);
  game.spawnTimer = 100;
  game.money = 1000;
  game.build(300, 300);
  assert.equal(game.upgrade(path), true);
  assert.equal(game.upgrade(path), true);
  assert.equal(game.upgrade(specialization), true);
  return game;
}

function addAnt(game, x, y, health = 100) {
  game.spawn();
  const ant = game.ants.at(-1);
  Object.assign(ant, { x, y, health, maxHealth: health, speed: 0 });
  return ant;
}

test('placement, path upgrades, and selling preserve the economy', () => {
  const game = new Game(() => 0.5);
  assert.equal(game.build(HILL.x, HILL.y), false);
  assert.equal(game.build(300, 300), true);
  assert.equal(game.money, 170);
  assert.equal(game.build(310, 300), false);
  assert.equal(game.upgrade('heavy'), true);
  assert.equal(game.upgrade('quick'), false);
  assert.equal(game.money, 110);
  assert.equal(game.sell(), true);
  assert.equal(game.money, 173);
  assert.equal(game.towers.length, 0);
});

test('each cannon on the field raises the next price, and selling lowers it again', () => {
  const game = new Game(() => 0.5);
  game.money = 145;
  for (const [x, price] of [[250, 30], [350, 45], [450, 70]]) {
    assert.equal(game.price, price);
    assert.equal(game.build(x, 300), true);
    assert.equal(game.selected.invested, price);
  }
  assert.equal(game.money, 0);
  assert.equal(game.price, 100);
  game.money = 99;
  assert.equal(game.build(550, 300), false);
  assert.equal(game.sell(), true);
  assert.equal(game.price, 70);
  assert.equal(game.money, 148);
});

test('a defeated carrier returns its slice to the cake for another ant to take', () => {
  const game = new Game(() => 0.5);
  game.spawnTimer = 100;
  game.spawn();
  const ant = game.ants[0];
  ant.x = 300; ant.y = 300; ant.health = 1;
  ant.slice = game.slices[0]; ant.slice.state = 'carried';
  game.build(320, 300);
  game.update(0.01);
  assert.equal(game.slices[0].state, 'cake');
  assert.deepEqual({ x: game.slices[0].x, y: game.slices[0].y }, CAKE);
  assert.equal(game.kills, 1);
  game.towers = [];
  game.spawn();
  const rescuer = game.ants[0];
  rescuer.x = CAKE.x; rescuer.y = CAKE.y;
  game.update(0.01);
  assert.equal(rescuer.slice, game.slices[0]);
  assert.equal(game.slices[0].state, 'carried');
});

test('the game ends only after all slices reach the anthill', () => {
  const game = new Game(() => 0.5);
  game.spawnTimer = 100;
  game.slices.slice(0, 7).forEach(slice => { slice.state = 'lost'; });
  game.spawn();
  const ant = game.ants[0];
  ant.x = CAKE.x; ant.y = CAKE.y;
  game.update(0.01);
  assert.equal(game.over, false);
  assert.equal(game.remaining, 1);
  ant.x = HILL.x; ant.y = HILL.y;
  game.update(0.01);
  assert.equal(game.remaining, 0);
  assert.equal(game.over, true);
});

test('ants keep moving while all slices are carried and resume seeking returned cake', () => {
  const game = new Game(() => 0.5);
  game.spawnTimer = 100;
  for (const [i, slice] of game.slices.entries()) {
    game.spawn();
    const carrier = game.ants.at(-1);
    Object.assign(carrier, { x: 400, y: 100 + i * 30, speed: 0, slice });
    slice.state = 'carried';
  }
  const approach = addAnt(game, 200, 300);
  approach.speed = 40;
  const patrol = addAnt(game, CAKE.x - 55, CAKE.y);
  patrol.speed = 40;
  const start = { x: approach.x, y: approach.y };
  const patrolStart = { x: patrol.x, y: patrol.y };
  game.update(0.1);
  assert.ok(Math.hypot(approach.x - start.x, approach.y - start.y) > 0);
  assert.ok(Math.hypot(patrol.x - patrolStart.x, patrol.y - patrolStart.y) > 0);
  assert.equal(patrol.slice, null);

  const slice = game.slices[0];
  game.ants[0].slice = null;
  Object.assign(slice, { state: 'cake', x: CAKE.x, y: CAKE.y });
  Object.assign(patrol, { x: CAKE.x, y: CAKE.y });
  game.update(0.01);
  assert.equal(patrol.slice, slice);
  assert.equal(slice.state, 'carried');
});

test('targeted ants in range take priority over nearer ants', () => {
  const game = new Game(() => 0.5);
  game.spawnTimer = 100;
  game.build(300, 300);
  game.spawn(); game.spawn();
  const [near, far] = game.ants;
  Object.assign(near, { x: 320, y: 300 });
  Object.assign(far, { x: 390, y: 300 });
  game.target = far;
  game.update(0.01);
  assert.equal(near.health, near.maxHealth);
  assert.ok(far.health < far.maxHealth);
});

test('third-tier choices are path-specific, exclusive, and retain invested value', () => {
  const game = new Game();
  game.money = 1000;
  game.build(300, 300);
  assert.equal(game.upgrade('heavy'), true);
  assert.equal(game.upgrade('heavy'), true);
  assert.deepEqual(upgradeOptions(game.selected).map(option => option.id), ['splash', 'chill']);
  assert.equal(game.upgrade('poison'), false);
  assert.equal(game.upgrade('chill'), true);
  assert.equal(game.upgrade('splash'), false);
  assert.equal(game.selected.invested, 350);
  assert.equal(game.sell(), true);
  assert.equal(game.money, 895);
});

test('splash favors clusters, damages ants outside tower range, and honors manual targets', () => {
  const game = setupTower('heavy', 'splash');
  const near = addAnt(game, 310, 300);
  const grouped = addAnt(game, 440, 300);
  const outside = addAnt(game, 460, 300);
  game.update(0.01);
  assert.equal(near.health, 100);
  assert.ok(grouped.health < 100);
  assert.ok(outside.health < 100);
  game.target = near;
  game.selected.cooldown = 0;
  game.update(0.01);
  assert.ok(near.health < 100);
});

test('chill slows movement temporarily and repeated hits refresh rather than stack', () => {
  const game = setupTower('heavy', 'chill');
  const ant = addAnt(game, 350, 300);
  game.update(0.01);
  assert.equal(ant.slow, 2);
  game.selected.cooldown = 0;
  game.update(0.1);
  assert.equal(ant.slow, 2);
  game.towers = [];
  ant.speed = 40;
  const start = { x: ant.x, y: ant.y };
  game.update(1);
  assert.ok(Math.abs(Math.hypot(ant.x - start.x, ant.y - start.y) - 20) < 0.001);
  game.update(1.5);
  assert.equal(ant.slow, 0);
});

test('piercing hits aligned ants and bursts triple every fourth hit', () => {
  const game = setupTower('quick', 'pierce');
  const target = addAnt(game, 340, 300);
  const behind = addAnt(game, 390, 300);
  const aside = addAnt(game, 390, 320);
  game.update(0.01);
  assert.equal(target.health, 99);
  assert.equal(behind.health, 99);
  assert.equal(aside.health, 100);

  const burstGame = setupTower('quick', 'burst');
  const victim = addAnt(burstGame, 340, 300);
  for (let i = 0; i < 4; i++) {
    burstGame.selected.cooldown = 0;
    burstGame.update(0.01);
  }
  assert.equal(victim.health, 94);
  assert.equal(burstGame.shots.at(-1).empowered, true);
});

test('single-barrel shots start at their visible muzzle and preserve their effect type', () => {
  const cases = [
    [null, null, 27, 'garden'],
    ['heavy', null, 29, 'heavy'],
    ['quick', null, 33, 'quick'],
    ['heavy', 'splash', 34, 'splash'],
    ['heavy', 'chill', 31, 'chill'],
    ['quick', 'pierce', 41, 'pierce'],
    ['quick', 'burst', 35, 'burst']
  ];
  for (const [path, specialization, muzzle, kind] of cases) {
    const game = specialization ? setupTower(path, specialization) : new Game(() => 0.5);
    game.spawnTimer = 100;
    if (!specialization) {
      game.build(300, 300);
      if (path) game.upgrade(path);
    }
    addAnt(game, 400, 300);
    if (specialization === 'pierce') addAnt(game, 430, 300);
    game.update(0.01);
    assert.equal(game.shots.length, 1, `${kind} produces one visible shot`);
    const shot = game.shots[0];
    assert.equal(shot.kind, kind);
    assert.equal(shot.x1, 300 + muzzle, `${kind} starts at the muzzle`);
    assert.equal(shot.y1, 300);
    if (kind === 'pierce') assert.equal(shot.x2, 430, 'piercing has one straight beam through both ants');
  }
});

test('double shots fire a fixed fan and stop at the first ant on each ray', () => {
  const spreadGame = setupTower('double', 'spread');
  const blocker = addAnt(spreadGame, 350, 300);
  const target = addAnt(spreadGame, 400, 300);
  const side = addAnt(spreadGame, 380, 326.5);
  const offFan = addAnt(spreadGame, 380, 250);
  spreadGame.target = target;
  spreadGame.update(0.01);
  assert.ok(Math.abs(blocker.health - 97.9) < 0.001);
  assert.equal(target.health, 100);
  assert.ok(Math.abs(side.health - 99.3) < 0.001);
  assert.equal(offFan.health, 100);
  assert.equal(spreadGame.shots.length, 5);
  for (const [i, shot] of spreadGame.shots.entries()) {
    const angle = Math.atan2(shot.y2 - shot.y1, shot.x2 - shot.x1);
    assert.ok(Math.abs(angle - (i - 2) * 0.16) < 1e-10);
    const barrel = doubleBarrels(spreadGame.selected)[i];
    assert.ok(Math.hypot(shot.x1 - barrel.x, shot.y1 - barrel.y) < 1e-10);
  }
});

test('double cannon rays rotate with a manually selected target', () => {
  const game = new Game(() => 0.5);
  game.spawnTimer = 100;
  game.build(300, 300);
  game.upgrade('double');
  const target = addAnt(game, 300, 400);
  const unrelated = addAnt(game, 360, 320);
  game.target = target;
  game.update(0.01);
  assert.equal(game.shots.length, 2);
  for (const [i, shot] of game.shots.entries()) {
    const angle = Math.atan2(shot.y2 - shot.y1, shot.x2 - shot.x1);
    assert.ok(Math.abs(angle - (Math.PI / 2 + (i - 0.5) * 0.16)) < 1e-10);
    const barrel = doubleBarrels(game.selected)[i];
    assert.ok(Math.hypot(shot.x1 - barrel.x, shot.y1 - barrel.y) < 1e-10);
  }
  assert.ok(Math.abs(target.health - 98.6) < 0.001);
  assert.equal(unrelated.health, 100);
});

test('poison expires or defeats a carrier only once', () => {
  const game = setupTower('double', 'poison');
  const carrier = addAnt(game, 340, 300, 3.3);
  carrier.slice = game.slices[0];
  carrier.slice.state = 'carried';
  game.update(0.01);
  assert.ok(Math.abs(carrier.health - 0.5) < 0.001);
  assert.equal(carrier.poison, 3);
  assert.ok(game.shots.every(shot => shot.kind === 'poison' && shot.hit));
  game.towers = [];
  game.update(1);
  assert.equal(game.kills, 1);
  assert.equal(game.slices[0].state, 'cake');
  assert.deepEqual({ x: game.slices[0].x, y: game.slices[0].y }, CAKE);
  game.update(4);
  assert.equal(game.kills, 1);

  const surviving = addAnt(game, 400, 300);
  surviving.poison = 3;
  game.update(4);
  assert.equal(surviving.health, 97);
  assert.equal(surviving.poison, 0);
});

test('the anthill holds back new ants at a cap that grows with level', () => {
  const game = new Game(() => 0.5);
  const fill = () => {
    for (let i = 0; i < 50; i++) {
      game.spawnTimer = 0;
      game.update(0.001);
    }
  };
  fill();
  assert.equal(game.ants.length, 12);
  game.elapsed = 35;
  fill();
  assert.equal(game.ants.length, 14);
  game.elapsed = 1000;
  fill();
  assert.equal(game.ants.length, 30);
});

test('freeze cannons slow every ant in range before repeating a target', () => {
  const game = setupTower('heavy', 'chill');
  const ants = [addAnt(game, 340, 300), addAnt(game, 300, 360), addAnt(game, 220, 300)];
  for (let shot = 1; shot <= 3; shot++) {
    game.selected.cooldown = 0;
    game.update(0.01);
    assert.equal(ants.filter(ant => ant.slow > 0).length, shot);
  }
  const angle = game.selected.angle;
  game.update(0.01);
  assert.equal(game.selected.angle, angle, 'aim holds on the last shot while reloading');
  game.selected.cooldown = 0;
  game.update(0.01);
  assert.ok(ants[0].health < ants[1].health, 'then returns to the nearest ant');
});

test('poison cannons turn to clean ants, including ones off their first line of fire', () => {
  const game = setupTower('double', 'poison');
  const near = addAnt(game, 340, 300);
  const hidden = addAnt(game, 380, 300);
  const far = addAnt(game, 300, 440);
  near.poison = 3;
  game.update(0.01);
  assert.ok(far.poison > 0, 'a distant ant is reached even with an even number of barrels');
  assert.equal(hidden.poison, 0);
  assert.equal(near.health, 99.99);
});

test('a lone cannon or basic spam falls behind while an upgraded defense holds the early waves', () => {
  const random = () => {
    let seed = 1;
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  };
  const positions = [[300, 200], [480, 300], [660, 400], [400, 230], [570, 350], [230, 170], [700, 430], [380, 320], [590, 270]];
  const solo = new Game(random());
  solo.money = 1000;
  solo.build(460, 300);
  solo.upgrade('double');
  solo.upgrade('double');
  solo.upgrade('poison');

  const spam = new Game(random());
  const defense = new Game(random());
  const paths = ['heavy', 'quick', 'double'];
  const specializations = { heavy: 'splash', quick: 'burst', double: 'poison' };
  for (let i = 0; i < 12000; i++) {
    solo.update(0.05);
    spam.update(0.05);
    if (i < 4800) defense.update(0.05);
    if (i % 20 !== 0) continue;
    const spot = positions[spam.towers.length];
    if (spot) spam.build(...spot);
    if (i >= 4800) continue;
    // Keep at most as many cannons as the upgrades can support, then improve them.
    const next = [...defense.towers].sort((a, b) => a.tier - b.tier)[0];
    if (defense.towers.length < 3 || next.tier === 3) {
      defense.build(...positions[defense.towers.length]);
    } else {
      defense.selected = next;
      const path = next.path ?? paths[defense.towers.indexOf(next) % 3];
      defense.upgrade(next.tier === 2 ? specializations[path] : path);
    }
  }
  assert.ok(solo.remaining < 8, 'a single cannon should lose slices within ten minutes');
  assert.equal(spam.over, true, 'basic cannons alone should be overrun within ten minutes');
  assert.equal(defense.remaining, 8, 'an upgraded defense should hold for four minutes');
});
