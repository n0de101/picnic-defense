export const WIDTH = 960;
export const HEIGHT = 600;
export const LANTERN = { x: 480, y: 300 };
export const FLAMES = 12;
export const NIGHTS = 10;
export const MAX_LEVEL = 3;

export const PADS = [
  [480, 180], [615, 235], [615, 365], [480, 420], [345, 365], [345, 235],
  [480, 70], [755, 150], [755, 450], [480, 530], [205, 450], [205, 150]
].map(([x, y]) => ({ x, y }));

export const FROGS = {
  peeper: { name: 'Peeper', description: 'Quick tongue', cost: 40, range: 125, damage: 1, delay: 0.4 },
  bullfrog: { name: 'Bullfrog', description: 'Croak hits a cluster', cost: 70, range: 115, damage: 2, delay: 1.2, splash: 60 },
  toad: { name: 'Mud toad', description: 'Slows moths', cost: 55, range: 135, damage: 0.5, delay: 0.8, slow: 2 }
};

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const upgradeCost = frog => Math.round(FROGS[frog.kind].cost * frog.level * 0.9);
export const rangeOf = frog => FROGS[frog.kind].range + (frog.level - 1) * 12;

export class Game {
  constructor(random = Math.random) {
    this.random = random;
    this.dew = 160;
    this.night = 0;
    this.flames = FLAMES;
    this.shooed = 0;
    this.queue = 0;
    this.spawnTimer = 0;
    this.elapsed = 0;
    this.moths = [];
    this.sparks = [];
    this.frogs = [];
    this.zaps = [];
    this.result = null;
  }

  get active() { return this.queue > 0 || this.moths.length > 0 || this.sparks.length > 0; }
  get inLantern() {
    return this.flames - this.sparks.length - this.moths.filter(moth => moth.carrying).length;
  }

  frogAt(pad) { return this.frogs.find(frog => frog.pad === pad); }

  place(pad, kind) {
    const type = FROGS[kind];
    if (this.result || !type || !PADS[pad] || this.frogAt(pad) || this.dew < type.cost) return false;
    this.dew -= type.cost;
    this.frogs.push({ pad, kind, ...PADS[pad], level: 1, cooldown: 0, invested: type.cost });
    return true;
  }

  upgrade(frog) {
    if (this.result || !this.frogs.includes(frog) || frog.level >= MAX_LEVEL) return false;
    const cost = upgradeCost(frog);
    if (this.dew < cost) return false;
    this.dew -= cost;
    frog.invested += cost;
    frog.level++;
    return true;
  }

  release(frog) {
    if (this.result || !this.frogs.includes(frog)) return false;
    this.dew += Math.floor(frog.invested * 3 / 5);
    this.frogs.splice(this.frogs.indexOf(frog), 1);
    return true;
  }

  startNight() {
    if (this.result || this.active || this.night >= NIGHTS) return false;
    this.night++;
    this.queue = 6 + this.night * 3;
    this.spawnTimer = 0;
    return true;
  }

  spawn() {
    const side = Math.floor(this.random() * 4);
    const along = 0.1 + this.random() * 0.8;
    const x = side === 1 ? WIDTH : side === 3 ? 0 : along * WIDTH;
    const y = side === 0 ? 0 : side === 2 ? HEIGHT : along * HEIGHT;
    // Every fifth moth on later nights is a slow, sturdy hawk moth.
    const big = this.night >= 3 && this.queue % 5 === 0;
    const health = (2 + this.night * 0.9) * (big ? 3 : 1);
    this.moths.push({ x, y, health, maxHealth: health, big, speed: (38 + this.night * 2.5) * (big ? 0.7 : 1), carrying: false, slowed: 0, phase: this.random() * Math.PI * 2 });
  }

  update(dt) {
    if (this.result || dt <= 0) return;
    this.elapsed += dt;
    const wasActive = this.active;
    if (this.queue > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawn();
        this.queue--;
        this.spawnTimer = Math.max(0.45, 1.3 - this.night * 0.08);
      }
    }
    this.moveMoths(dt);
    this.attack(dt);
    this.driftSparks(dt);
    for (const zap of this.zaps) zap.life -= dt;
    this.zaps = this.zaps.filter(zap => zap.life > 0);

    if (this.flames <= 0) this.result = 'lost';
    else if (wasActive && !this.active) {
      if (this.night >= NIGHTS) this.result = 'won';
      else this.dew += 25 + this.night * 5;
    }
  }

  moveMoths(dt) {
    for (const moth of this.moths) {
      moth.slowed = Math.max(0, moth.slowed - dt);
      let goal = LANTERN;
      if (moth.carrying) {
        const exits = [{ x: 0, y: moth.y }, { x: WIDTH, y: moth.y }, { x: moth.x, y: 0 }, { x: moth.x, y: HEIGHT }];
        goal = exits.reduce((best, exit) => distance(moth, exit) < distance(moth, best) ? exit : best);
      }
      const step = moth.speed * (moth.slowed ? 0.5 : 1) * dt;
      const gap = distance(moth, goal);
      const flutter = Math.sin(this.elapsed * 5 + moth.phase) * 0.7 * Math.min(1, gap / 120);
      const angle = Math.atan2(goal.y - moth.y, goal.x - moth.x) + flutter;
      const move = Math.min(step, gap);
      moth.x += Math.cos(angle) * move;
      moth.y += Math.sin(angle) * move;
      if (distance(moth, goal) > 10) continue;
      if (moth.carrying) {
        moth.gone = true;
        this.flames--;
      } else if (this.inLantern > 0) {
        moth.carrying = true;
      }
    }
    this.moths = this.moths.filter(moth => !moth.gone);
  }

  attack(dt) {
    for (const frog of this.frogs) {
      frog.cooldown -= dt;
      if (frog.cooldown > 0) continue;
      const type = FROGS[frog.kind];
      const inRange = this.moths.filter(moth => distance(frog, moth) <= rangeOf(frog));
      if (!inRange.length) continue;
      // Thieves first, then whoever is closest to the lantern.
      const urgency = moth => (moth.carrying ? -WIDTH : 0) + distance(moth, LANTERN);
      const target = inRange.reduce((best, moth) => urgency(moth) < urgency(best) ? moth : best);
      const hit = type.splash ? this.moths.filter(moth => distance(moth, target) <= type.splash) : [target];
      for (const moth of hit) {
        moth.health -= type.damage * frog.level;
        if (type.slow) moth.slowed = type.slow;
      }
      frog.cooldown = type.delay;
      this.zaps.push({ kind: frog.kind, from: frog, to: { x: target.x, y: target.y }, life: 0.15 });
      for (const moth of hit.filter(item => item.health <= 0)) {
        if (moth.carrying) this.sparks.push({ x: moth.x, y: moth.y });
        this.dew += moth.big ? 14 : 5;
        this.shooed++;
      }
      this.moths = this.moths.filter(moth => moth.health > 0);
    }
  }

  driftSparks(dt) {
    for (const spark of this.sparks) {
      const gap = distance(spark, LANTERN);
      const move = Math.min(gap, 45 * dt);
      if (gap) {
        spark.x += (LANTERN.x - spark.x) / gap * move;
        spark.y += (LANTERN.y - spark.y) / gap * move;
      }
    }
    this.sparks = this.sparks.filter(spark => distance(spark, LANTERN) > 4);
  }
}
