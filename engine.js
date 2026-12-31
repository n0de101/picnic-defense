export const WIDTH = 960;
export const HEIGHT = 600;
export const HILL = { x: 100, y: 108 };
export const CAKE = { x: 820, y: 482 };
export const CANNON_COST = 30;
// Each cannon on the field makes the next one about 1.5x dearer, rounded to 5 coins.
export const cannonPrice = count => Math.round(CANNON_COST * 1.5 ** count / 5) * 5;
export const PATHS = {
  heavy: {
    name: 'Heavy', description: 'Powerful single-target shots', costs: [60, 100, 160],
    specializations: [
      { id: 'splash', name: 'Orchard Burst', description: 'Blast nearby ants; favors groups' },
      { id: 'chill', name: 'Frosted Impact', description: 'Slows the target for 2 seconds' }
    ]
  },
  quick: {
    name: 'Quick', description: 'Faster single-target fire', costs: [40, 75, 120],
    specializations: [
      { id: 'pierce', name: 'Sunbeam', description: 'Shots pass through ants in a line' },
      { id: 'burst', name: 'Firecracker', description: 'Every fourth shot hits three times' }
    ]
  },
  double: {
    name: 'Double', description: 'Fires lighter shots in a fixed fan', costs: [40, 80, 140],
    specializations: [
      { id: 'spread', name: 'Seed Scatter', description: 'Fires five shots in a wider fan' },
      { id: 'poison', name: 'Berry Bramble', description: 'Shots poison ants for 3 seconds' }
    ]
  }
};

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function upgradeOptions(tower) {
  if (!tower || tower.tier >= 3) return [];
  if (!tower.path) {
    return Object.entries(PATHS).map(([id, path]) => ({
      id, name: `${path.name} 1`, description: path.description, cost: path.costs[0]
    }));
  }
  const path = PATHS[tower.path];
  if (tower.tier === 1) {
    return [{ id: tower.path, name: `${path.name} 2`, description: path.description, cost: path.costs[1] }];
  }
  return path.specializations.map(option => ({ ...option, cost: path.costs[2] }));
}

export function towerRange(tower) {
  return 130 + tower.tier * 8;
}

export function muzzleDistance(tower) {
  if (tower.specialization === 'splash') return 34;
  if (tower.specialization === 'chill') return 31;
  if (tower.specialization === 'pierce') return 41;
  if (tower.specialization === 'burst') return 35;
  if (tower.path === 'heavy') return 29;
  if (tower.path === 'quick') return 33;
  return 27;
}

export function muzzlePoint(tower) {
  const length = muzzleDistance(tower);
  return { x: tower.x + Math.cos(tower.angle) * length, y: tower.y + Math.sin(tower.angle) * length };
}

export function doubleBarrels(tower) {
  const count = tower.specialization === 'spread' ? 5 : 1 + tower.tier;
  return Array.from({ length: count }, (_, i) => {
    const angle = tower.angle + (i - (count - 1) / 2) * 0.16;
    return { angle, x: tower.x + Math.cos(angle) * 28, y: tower.y + Math.sin(angle) * 28 };
  });
}

// The first living ant a shot from this barrel would reach.
function firstHit(barrel, ants, reach) {
  const dx = Math.cos(barrel.angle), dy = Math.sin(barrel.angle);
  let hit = null, hitDistance = reach;
  for (const ant of ants) {
    if (ant.remove) continue;
    const x = ant.x - barrel.x, y = ant.y - barrel.y;
    const along = x * dx + y * dy, across = x * dy - y * dx;
    if (along < -12 || Math.abs(across) > 12) continue;
    const halfChord = Math.sqrt(144 - across * across);
    if (along + halfChord < 0) continue;
    const entry = Math.max(0, along - halfChord);
    if (entry <= hitDistance) { hit = ant; hitDistance = entry; }
  }
  return { hit, hitDistance };
}

// The fan angle that would poison the most clean ants, or null if it can't reach any.
function poisonAim(tower, ants) {
  let best = null, bestCount = 0;
  for (const target of ants) {
    const direct = Math.atan2(target.y - tower.y, target.x - tower.x);
    // Half a barrel gap either way lines a barrel up with a distant ant.
    for (const angle of [direct, direct + 0.08, direct - 0.08]) {
      const clean = new Set(doubleBarrels({ ...tower, angle })
        .map(barrel => firstHit(barrel, ants, towerRange(tower) - 28).hit)
        .filter(ant => ant && !ant.poison));
      if (clean.size > bestCount) { best = { target, angle }; bestCount = clean.size; }
    }
  }
  return best;
}

export class Game {
  constructor(random = Math.random) {
    this.random = random;
    this.money = 200;
    this.kills = 0;
    this.elapsed = 0;
    this.spawnTimer = 1;
    this.ants = [];
    this.towers = [];
    this.shots = [];
    this.slices = Array.from({ length: 8 }, (_, id) => ({ id, state: 'cake', x: CAKE.x, y: CAKE.y }));
    this.selected = null;
    this.target = null;
    this.over = false;
  }

  get level() { return 1 + Math.floor(this.elapsed / 35); }
  get remaining() { return this.slices.filter(slice => slice.state !== 'lost').length; }
  get price() { return cannonPrice(this.towers.length); }
  get maxAnts() { return Math.min(10 + this.level * 2, 30); }

  canPlace(x, y) {
    return x >= 28 && x <= WIDTH - 28 && y >= 28 && y <= HEIGHT - 28 &&
      distance({ x, y }, HILL) > 85 && distance({ x, y }, CAKE) > 90 &&
      this.towers.every(tower => distance({ x, y }, tower) >= 48);
  }

  build(x, y) {
    const price = this.price;
    if (this.over || this.money < price || !this.canPlace(x, y)) return false;
    this.money -= price;
    const tower = { x, y, path: null, tier: 0, specialization: null, cooldown: 0, angle: -0.5, invested: price, shotsFired: 0 };
    this.towers.push(tower);
    this.selected = tower;
    return true;
  }

  upgrade(choice) {
    const tower = this.selected;
    const option = upgradeOptions(tower).find(item => item.id === choice);
    if (this.over || !option || this.money < option.cost) return false;
    this.money -= option.cost;
    tower.invested += option.cost;
    if (!tower.path) tower.path = choice;
    else if (tower.tier === 2) tower.specialization = choice;
    tower.tier++;
    return true;
  }

  sell() {
    if (this.over || !this.selected) return false;
    this.money += Math.floor(this.selected.invested * 7 / 10);
    this.towers.splice(this.towers.indexOf(this.selected), 1);
    this.selected = null;
    return true;
  }

  spawn() {
    const level = this.level;
    const health = 5 + (level - 1) * 3.5 + (level - 1) ** 2 * 0.4;
    this.ants.push({
      x: HILL.x, y: HILL.y, health, maxHealth: health, speed: 43 + Math.min(level * 1.2, 20),
      slice: null, wobble: this.random() * Math.PI * 2, offset: (this.random() - 0.5) * 115,
      phase: this.random() * Math.PI * 2, heading: 0, slow: 0, poison: 0
    });
  }

  damage(ant, amount) {
    if (ant.remove) return;
    ant.health -= amount;
    if (ant.health > 0) return;
    ant.remove = true;
    if (ant.slice) { ant.slice.state = 'cake'; ant.slice.x = CAKE.x; ant.slice.y = CAKE.y; ant.slice = null; }
    this.money += 4;
    this.kills++;
    if (this.target === ant) this.target = null;
  }

  update(dt) {
    if (this.over || dt <= 0) return;
    this.elapsed += dt;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      if (this.ants.length < this.maxAnts) this.spawn();
      this.spawnTimer = Math.max(0.55, 1.2 - this.level * 0.03);
    }

    for (const ant of this.ants) {
      if (ant.poison > 0) {
        this.damage(ant, Math.min(dt, ant.poison));
        ant.poison = Math.max(0, ant.poison - dt);
        if (ant.remove) continue;
      }
      const slowedFor = Math.min(dt, ant.slow);
      ant.slow = Math.max(0, ant.slow - dt);
      let destination;
      let waiting = false;
      if (ant.slice) {
        destination = HILL;
      } else {
        const available = this.slices.filter(slice => slice.state === 'cake');
        if (available.length) {
          destination = available.reduce((best, slice) => distance(ant, slice) < distance(ant, best) ? slice : best);
        } else {
          const angle = this.elapsed * 0.65 + ant.phase;
          destination = { x: CAKE.x + Math.cos(angle) * 55, y: CAKE.y + Math.sin(angle) * 55 };
          waiting = true;
        }
      }
      const d = distance(ant, destination);
      if (d < 17 && !waiting) {
        if (ant.slice) {
          ant.slice.state = 'lost';
          ant.slice = null;
          ant.remove = true;
          if (!this.remaining) this.over = true;
        } else {
          destination.state = 'carried';
          ant.slice = destination;
        }
        continue;
      }
      const dx = destination.x - ant.x;
      const dy = destination.y - ant.y;
      const bend = clamp(d / 180, 0, 1) * Math.sin(this.elapsed * 1.3 + ant.phase) * 0.22 + clamp(d / 300, 0, 1) * ant.offset / 400;
      ant.heading = Math.atan2(dy, dx) + bend;
      const move = Math.min(d, ant.speed * (ant.slice ? 0.8 : 1) * (dt - slowedFor * 0.5));
      ant.x = clamp(ant.x + Math.cos(ant.heading) * move, 10, WIDTH - 10);
      ant.y = clamp(ant.y + Math.sin(ant.heading) * move, 10, HEIGHT - 10);
      if (ant.slice) { ant.slice.x = ant.x; ant.slice.y = ant.y; }
    }
    if (this.over) return;

    for (const tower of this.towers) {
      tower.cooldown -= dt;
      // Effect cannons hold their aim between shots so the barrel stays on the shot just fired.
      const applies = tower.specialization === 'chill' || tower.specialization === 'poison';
      if (applies && tower.cooldown > 0) continue;
      const range = towerRange(tower);
      const candidates = this.ants.filter(ant => !ant.remove && distance(tower, ant) <= range);
      candidates.sort((a, b) => distance(tower, a) - distance(tower, b));
      const manual = candidates.includes(this.target) ? this.target : null;
      const aim = !manual && tower.specialization === 'poison' ? poisonAim(tower, candidates) : null;
      const target = manual ?? aim?.target ?? (tower.specialization === 'splash'
        ? candidates.reduce((best, ant) => {
          const neighbors = this.ants.filter(other => !other.remove && distance(ant, other) <= 45).length;
          return !best || neighbors > best.neighbors ? { ant, neighbors } : best;
        }, null)?.ant
        : (tower.specialization === 'chill' && candidates.find(ant => !ant.slow)) || candidates[0]);
      if (!target) continue;
      tower.angle = aim?.angle ?? Math.atan2(target.y - tower.y, target.x - tower.x);
      if (tower.cooldown <= 0) {
        const damage = tower.path === 'heavy' ? 1 + tower.tier * 1.3 : tower.path === 'double' ? 0.7 : 1;
        tower.shotsFired++;
        tower.cooldown = 1 / (tower.path === 'quick' ? 3 + tower.tier * 1.5 : 3);
        if (tower.path === 'double') {
          for (const barrel of doubleBarrels(tower)) {
            const dx = Math.cos(barrel.angle), dy = Math.sin(barrel.angle);
            const { hit, hitDistance } = firstHit(barrel, candidates, range - 28);
            if (hit) {
              this.damage(hit, damage);
              if (!hit.remove && tower.specialization === 'poison') hit.poison = 3;
            }
            this.shots.push({ x1: barrel.x, y1: barrel.y, x2: barrel.x + dx * hitDistance, y2: barrel.y + dy * hitDistance, kind: tower.specialization || 'double', hit: Boolean(hit), life: 0.22 });
          }
          continue;
        }
        let hits = [target];
        if (tower.specialization === 'splash') {
          hits = this.ants.filter(ant => !ant.remove && distance(target, ant) <= 45);
        } else if (tower.specialization === 'pierce') {
          const dx = Math.cos(tower.angle), dy = Math.sin(tower.angle);
          hits = candidates.filter(ant => {
            const x = ant.x - tower.x, y = ant.y - tower.y;
            const along = x * dx + y * dy;
            return along >= 0 && along <= range && Math.abs(x * dy - y * dx) <= 9;
          });
        }
        for (const ant of hits) {
          this.damage(ant, damage * (tower.specialization === 'burst' && tower.shotsFired % 4 === 0 ? 3 : 1));
          if (!ant.remove && tower.specialization === 'chill') ant.slow = 2;
        }
        const muzzle = muzzlePoint(tower);
        const dx = Math.cos(tower.angle), dy = Math.sin(tower.angle);
        const endDistance = tower.specialization === 'pierce'
          ? Math.max(...hits.map(ant => (ant.x - tower.x) * dx + (ant.y - tower.y) * dy))
          : distance(tower, target);
        const visualDistance = Math.max(muzzleDistance(tower), endDistance);
        this.shots.push({
          x1: muzzle.x, y1: muzzle.y, x2: tower.x + dx * visualDistance, y2: tower.y + dy * visualDistance,
          kind: tower.specialization || tower.path || 'garden', hit: true,
          impactX: target.x, impactY: target.y,
          empowered: tower.specialization === 'burst' && tower.shotsFired % 4 === 0,
          life: 0.22
        });
      }
    }
    this.ants = this.ants.filter(ant => !ant.remove);
    for (const shot of this.shots) shot.life -= dt;
    this.shots = this.shots.filter(shot => shot.life > 0);
  }
}
