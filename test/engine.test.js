import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, LANTERN, PADS, FLAMES, NIGHTS } from '../engine.js';

const moth = (props) => ({ health: 5, maxHealth: 5, speed: 40, carrying: false, slowed: 0, phase: 0, ...props });

test('placing, levelling and releasing frogs keeps the dew balance', () => {
  const game = new Game();
  assert.equal(game.place(0, 'peeper'), true);
  assert.equal(game.place(0, 'toad'), false);
  const frog = game.frogAt(0);
  assert.equal(game.upgrade(frog), true);
  assert.equal(game.dew, 84);
  assert.equal(game.release(frog), true);
  assert.equal(game.dew, 129);
});

test('a flame is lost only when a thief escapes', () => {
  const game = new Game();
  game.moths.push(moth({ ...LANTERN }));
  game.update(0.01);
  assert.equal(game.moths[0].carrying, true);
  assert.equal(game.flames, FLAMES);
  Object.assign(game.moths[0], { x: 1, y: 300 });
  game.update(0.05);
  assert.equal(game.flames, FLAMES - 1);
});

test('a shooed thief drops a spark that returns to the lantern', () => {
  const game = new Game();
  game.place(0, 'peeper');
  game.moths.push(moth({ x: PADS[0].x, y: PADS[0].y - 30, health: 1, carrying: true }));
  game.update(0.01);
  assert.equal(game.inLantern, FLAMES - 1);
  for (let i = 0; i < 200; i++) game.update(0.05);
  assert.equal(game.inLantern, FLAMES);
});

test('surviving the final night wins and losing every flame loses', () => {
  const won = new Game();
  won.night = NIGHTS;
  won.sparks.push({ ...LANTERN });
  won.update(0.01);
  assert.equal(won.result, 'won');

  const lost = new Game();
  lost.flames = 1;
  lost.moths.push(moth({ x: 0, y: 300, carrying: true }));
  lost.update(0.01);
  assert.equal(lost.result, 'lost');
});
