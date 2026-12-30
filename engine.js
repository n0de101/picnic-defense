export const WIDTH = 960;
export const HEIGHT = 600;
export const HILL = { x: 100, y: 108 };
export const CAKE = { x: 820, y: 482 };
export const CANNON_COST = 30;
export const PATHS = {
  heavy: { name: 'Heavy', description: 'More damage', costs: [60, 100, 160] },
  quick: { name: 'Quick', description: 'Faster firing', costs: [40, 75, 120] },
  double: { name: 'Double', description: 'Extra shots', costs: [40, 80, 140] }
};

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export class Game {
  constructor(random = Math.random) {
    this.random = random;
    this.money = 300;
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

  canPlace(x, y) {
    return x >= 28 && x <= WIDTH - 28 && y >= 28 && y <= HEIGHT - 28 &&
      distance({ x, y }, HILL) > 85 && distance({ x, y }, CAKE) > 90 &&
      this.towers.every(tower => distance({ x, y }, tower) >= 48);
  }

  build(x, y) {
    if (this.over || this.money < CANNON_COST || !this.canPlace(x, y)) return false;
    this.money -= CANNON_COST;
    const tower = { x, y, path: null, tier: 0, cooldown: 0, angle: -0.5, invested: CANNON_COST };
    this.towers.push(tower);
    this.selected = tower;
    return true;
  }

  upgrade(path) {
    const tower = this.selected;
    if (this.over || !tower || !PATHS[path] || (tower.path && tower.path !== path) || tower.tier >= 3) return false;
    const cost = PATHS[path].costs[tower.tier];
    if (this.money < cost) return false;
    this.money -= cost;
    tower.invested += cost;
    tower.path = path;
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
    const health = 5 + (level - 1) * 2.5;
    this.ants.push({
      x: HILL.x, y: HILL.y, health, maxHealth: health, speed: 43 + Math.min(level * 1.2, 20),
      slice: null, wobble: this.random() * Math.PI * 2, offset: (this.random() - 0.5) * 115,
      phase: this.random() * Math.PI * 2, heading: 0
    });
  }

  update(dt) {
    if (this.over || dt <= 0) return;
    this.elapsed += dt;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawn();
      this.spawnTimer = Math.max(0.55, 1.8 - this.level * 0.035);
    }

    for (const ant of this.ants) {
      let destination;
      if (ant.slice) {
        destination = HILL;
      } else {
        const available = this.slices.filter(slice => slice.state === 'cake' || slice.state === 'dropped');
        if (!available.length) continue;
        destination = available.reduce((best, slice) => distance(ant, slice) < distance(ant, best) ? slice : best);
      }
      const d = distance(ant, destination);
      if (d < 17) {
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
      const move = Math.min(d, ant.speed * (ant.slice ? 0.8 : 1) * dt);
      ant.x = clamp(ant.x + Math.cos(ant.heading) * move, 10, WIDTH - 10);
      ant.y = clamp(ant.y + Math.sin(ant.heading) * move, 10, HEIGHT - 10);
      if (ant.slice) { ant.slice.x = ant.x; ant.slice.y = ant.y; }
    }
    if (this.over) return;

    for (const tower of this.towers) {
      tower.cooldown -= dt;
      const range = 130 + tower.tier * 8;
      const candidates = this.ants.filter(ant => !ant.remove && distance(tower, ant) <= range);
      const target = candidates.includes(this.target) ? this.target : candidates.sort((a, b) => distance(tower, a) - distance(tower, b))[0];
      if (!target) continue;
      tower.angle = Math.atan2(target.y - tower.y, target.x - tower.x);
      if (tower.cooldown <= 0) {
        const damage = tower.path === 'heavy' ? 1 + tower.tier * 1.3 : 1;
        const shots = tower.path === 'double' ? 1 + tower.tier : 1;
        target.health -= damage * shots;
        tower.cooldown = 1 / (tower.path === 'quick' ? 3 + tower.tier * 1.5 : 3);
        this.shots.push({ x1: tower.x, y1: tower.y, x2: target.x, y2: target.y, life: 0.12 });
        if (target.health <= 0) {
          target.remove = true;
          if (target.slice) { target.slice.state = 'dropped'; target.slice.x = target.x; target.slice.y = target.y; }
          this.money += 5 + Math.floor((this.level - 1) / 3);
          this.kills++;
          if (this.target === target) this.target = null;
        }
      }
    }
    this.ants = this.ants.filter(ant => !ant.remove);
    for (const shot of this.shots) shot.life -= dt;
    this.shots = this.shots.filter(shot => shot.life > 0);
  }
}
