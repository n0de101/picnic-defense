import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, HILL, CAKE } from '../engine.js';

test('placement, path upgrades, and selling preserve the economy', () => {
  const game = new Game(() => 0.5);
  assert.equal(game.build(HILL.x, HILL.y), false);
  assert.equal(game.build(300, 300), true);
  assert.equal(game.money, 270);
  assert.equal(game.build(310, 300), false);
  assert.equal(game.upgrade('heavy'), true);
  assert.equal(game.upgrade('quick'), false);
  assert.equal(game.money, 210);
  assert.equal(game.sell(), true);
  assert.equal(game.money, 273);
  assert.equal(game.towers.length, 0);
});

test('an ant drops its slice when defeated and another ant can recover it', () => {
  const game = new Game(() => 0.5);
  game.spawnTimer = 100;
  game.spawn();
  const ant = game.ants[0];
  ant.x = 300; ant.y = 300; ant.health = 1;
  ant.slice = game.slices[0]; ant.slice.state = 'carried';
  game.build(320, 300);
  game.update(0.01);
  assert.equal(game.slices[0].state, 'dropped');
  assert.equal(game.kills, 1);
  game.towers = [];
  game.spawn();
  const rescuer = game.ants[0];
  rescuer.x = game.slices[0].x; rescuer.y = game.slices[0].y;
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
