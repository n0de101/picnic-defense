import { Game, WIDTH, HEIGHT, HILL, CAKE, PATHS, towerRange, upgradeOptions, muzzleDistance, doubleBarrels } from './engine.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const $ = selector => document.querySelector(selector);
const ui = Object.fromEntries(['cake', 'cake-meter', 'money', 'kills', 'level', 'hint', 'build', 'selection', 'pause', 'speed', 'overlay', 'overlay-text'].map(id => [id, $(`#${id}`)]));
const theme = $('#theme');
theme.value = document.documentElement.dataset.theme || 'system';
theme.addEventListener('change', () => {
  if (theme.value === 'system') {
    delete document.documentElement.dataset.theme;
    localStorage.removeItem('picnic-defense-theme');
  } else {
    document.documentElement.dataset.theme = theme.value;
    localStorage.setItem('picnic-defense-theme', theme.value);
  }
});
let game = new Game();
let placing = false;
let paused = false;
let speed = 1;
let pointer = null;
let lastTime = 0;
let uiSnapshot = '';

function reset() {
  game = new Game();
  placing = false;
  paused = false;
  speed = 1;
  pointer = null;
  lastTime = 0;
  ui.overlay.hidden = true;
  uiSnapshot = '';
  updateUI();
}

function updateUI() {
  const tower = game.selected;
  const snapshot = JSON.stringify([game.money, game.price, game.kills, game.level, game.remaining, placing, paused, speed, tower && [tower.x, tower.y, tower.path, tower.tier, tower.specialization, tower.invested]]);
  if (snapshot === uiSnapshot) return;
  uiSnapshot = snapshot;
  ui.build.querySelector('.price').textContent = `● ${game.price}`;
  ui.cake.innerHTML = `${game.remaining} <small>/ 8</small>`;
  ui.money.textContent = game.money;
  ui.kills.textContent = game.kills;
  ui.level.textContent = game.level;
  ui['cake-meter'].innerHTML = Array.from({ length: 8 }, (_, i) => `<i class="${i >= game.remaining ? 'lost' : ''}"></i>`).join('');
  ui.build.classList.toggle('active', placing);
  ui.build.setAttribute('aria-pressed', String(placing));
  ui.pause.textContent = paused ? '▶  Resume' : 'Ⅱ  Pause';
  ui.speed.textContent = `▶▶  ${speed}× speed`;
  ui.hint.textContent = placing ? 'Click an open patch of grass to place your cannon. Esc to cancel.' : tower ? 'Choose an upgrade, or select an ant to focus your fire.' : 'Choose a cannon, then click the grass to place it.';
  if (!tower) {
    ui.selection.innerHTML = '<div class="empty-selection"><span>✣</span><p><b>Make yourself at home</b><br>Select a cannon to see its upgrades.</p></div>';
    return;
  }
  const options = upgradeOptions(tower);
  const specialization = tower.path && PATHS[tower.path].specializations.find(option => option.id === tower.specialization);
  ui.selection.innerHTML = `<p class="selected-title">${specialization ? specialization.name : `${tower.path ? PATHS[tower.path].name : 'Garden'} cannon`}${tower.tier ? ` · ${tower.tier}` : ''}</p>
    <p class="selected-meta">Range ${towerRange(tower)} · Sell value ${Math.floor(tower.invested * 7 / 10)} coins</p>
    ${specialization ? `<p class="selected-meta">${specialization.description}</p>` : ''}
    ${options.length ? options.map((option, index) => `<button class="upgrade" type="button" data-path="${option.id}" ${game.money < option.cost ? 'disabled' : ''}><span><b>${index + 1}. ${option.name}</b><small>${option.description}</small></span><span class="price">● ${option.cost}</span></button>`).join('') : '<p class="selected-meta">Fully upgraded. Nice work!</p>'}
    <button class="sell" type="button">SELL CANNON ↗</button>`;
}

function circle(x, y, radius, fill, stroke, lineWidth = 1) {
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}

function rounded(x, y, w, h, radius, fill) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill();
}

function drawGround() {
  ctx.fillStyle = '#b7d88e'; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = '#b0d287';
  for (let y = 0; y < HEIGHT; y += 48) for (let x = 0; x < WIDTH; x += 48) if ((x / 48 + y / 48) % 2 === 0) ctx.fillRect(x, y, 48, 48);
  ctx.lineWidth = 1;
  for (let i = 0; i < 80; i++) {
    const x = (i * 193 + 49) % WIDTH, y = (i * 107 + 31) % HEIGHT;
    ctx.strokeStyle = i % 3 ? '#a2c77a' : '#c8e3a8';
    ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x, y - 5); ctx.lineTo(x + 2, y); ctx.moveTo(x + 5, y + 1); ctx.lineTo(x + 7, y - 3); ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const x = (i * 241 + 33) % WIDTH, y = (i * 137 + 70) % HEIGHT;
    for (let p = 0; p < 5; p++) circle(x + Math.cos(p * Math.PI * 2 / 5) * 4, y + Math.sin(p * Math.PI * 2 / 5) * 4, 3, '#f8f6df');
    circle(x, y, 2.4, '#eab95d');
  }
}

function drawHill() {
  ctx.save(); ctx.translate(HILL.x, HILL.y);
  ctx.fillStyle = '#99bc71'; ctx.beginPath(); ctx.ellipse(0, 22, 72, 31, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b78359'; ctx.beginPath(); ctx.ellipse(0, 12, 57, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cc9a68'; ctx.beginPath(); ctx.ellipse(0, 4, 50, 29, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#674b39'; ctx.beginPath(); ctx.ellipse(0, 3, 26, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#806048'; ctx.beginPath(); ctx.ellipse(0, 6, 18, 7, 0, 0, Math.PI); ctx.fill();
  for (const [x, y] of [[-36, 11], [30, 15], [-20, 25], [19, -15]]) circle(x, y, 2.5, '#a47652');
  ctx.restore();
  label(HILL.x, 170, 'ANT HILL');
}

function label(x, y, text) {
  ctx.font = '800 10px sans-serif'; ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 20;
  rounded(x - w / 2, y - 13, w, 22, 11, '#ffffffb8');
  ctx.fillStyle = '#78936c'; ctx.fillText(text, x, y + 1);
}

function drawCake() {
  ctx.save(); ctx.translate(CAKE.x, CAKE.y);
  ctx.rotate(-0.06);
  rounded(-96, -84, 192, 162, 9, '#f8f2df');
  ctx.save(); ctx.beginPath(); ctx.roundRect(-96, -84, 192, 162, 9); ctx.clip();
  ctx.fillStyle = '#e99987'; ctx.globalAlpha = 0.42;
  for (let x = -96; x < 96; x += 48) ctx.fillRect(x, -84, 24, 162);
  for (let y = -84; y < 78; y += 48) ctx.fillRect(-96, y, 192, 24);
  ctx.globalAlpha = 1; ctx.restore();
  circle(0, 3, 65, '#fffdf1', '#e4dfce', 3);
  const count = game.slices.filter(slice => slice.state === 'cake').length;
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI / 4 - Math.PI / 2, b = a + Math.PI / 4 - 0.035;
    ctx.beginPath(); ctx.moveTo(0, 3); ctx.arc(0, 3, 47, a, b); ctx.closePath(); ctx.fillStyle = '#cf8264'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -3); ctx.arc(0, -3, 47, a, b); ctx.closePath(); ctx.fillStyle = '#f6c99b'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.arc(0, -7, 47, a, b); ctx.closePath(); ctx.fillStyle = '#fff2dc'; ctx.fill();
    circle(Math.cos((a + b) / 2) * 31, Math.sin((a + b) / 2) * 31 - 7, 4, '#e77c68');
  }
  ctx.restore();
  label(CAKE.x, CAKE.y + 110, 'THE CAKE');
}

function drawSlice(x, y, scale = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.beginPath(); ctx.moveTo(-9, 6); ctx.lineTo(9, 6); ctx.lineTo(3, -7); ctx.closePath(); ctx.fillStyle = '#cb8365'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(9, 2); ctx.lineTo(3, -10); ctx.closePath(); ctx.fillStyle = '#fff0d6'; ctx.fill();
  circle(2, -6, 2.5, '#e87c68'); ctx.restore();
}

function drawAnt(ant) {
  ctx.save(); ctx.translate(ant.x, ant.y); ctx.rotate(ant.heading);
  ctx.strokeStyle = '#563d35'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (const x of [-4, 2, 7]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 4, -9); ctx.moveTo(x, 0); ctx.lineTo(x - 4, 9); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(9, -3); ctx.lineTo(15, -9); ctx.moveTo(9, 3); ctx.lineTo(15, 9); ctx.stroke();
  ctx.fillStyle = '#5c4036'; ctx.beginPath(); ctx.ellipse(-8, 0, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
  circle(1, 0, 5, '#765145'); circle(8, 0, 5.5, '#604137');
  ctx.restore();
  if (ant.slice) drawSlice(ant.x, ant.y - 15, 0.8);
  if (ant.slow > 0) { ctx.strokeStyle = '#64c9eb'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ant.x, ant.y, 13, 0, Math.PI * 2); ctx.stroke(); }
  if (ant.poison > 0) { circle(ant.x + 12, ant.y - 10, 4, '#a35bb3', '#fff', 1); }
  rounded(ant.x - 12, ant.y - 22, 24, 3, 2, '#576e4b88');
  rounded(ant.x - 12, ant.y - 22, 24 * Math.max(0, ant.health / ant.maxHealth), 3, 2, ant.poison > 0 ? '#c979d7' : ant.slow > 0 ? '#8bdef5' : '#f5e29b');
  if (game.target === ant) { ctx.strokeStyle = '#e46e58'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ant.x, ant.y, 17, 0, Math.PI * 2); ctx.stroke(); }
}

function drawTower(tower, ghost = false, valid = true) {
  const palettes = {
    heavy: { base: '#b57855', rim: '#804e39', barrel: '#a86448', tip: '#704637' },
    quick: { base: '#d4a84e', rim: '#967437', barrel: '#b58a3d', tip: '#765d32' },
    double: { base: '#8a79a5', rim: '#625574', barrel: '#79648f', tip: '#534663' }
  };
  const palette = palettes[tower.path] || { base: '#8a9e77', rim: '#6f855e', barrel: '#667e5b', tip: '#465e43' };
  ctx.save(); ctx.translate(tower.x, tower.y); ctx.globalAlpha = ghost ? 0.65 : 1;
  circle(0, 3, 24, '#748f5d44');
  circle(0, 0, 21, ghost && !valid ? '#d98172' : '#d8ba85', '#997d5c', 3);
  circle(0, 0, 15, palette.base, palette.rim, 2);
  ctx.save(); ctx.rotate(tower.angle || 0);
  if (tower.path === 'heavy') {
    rounded(-2, -9, 30, 18, 5, palette.barrel);
    rounded(19, -10, 10, 20, 3, palette.tip);
  } else if (tower.path === 'quick') {
    rounded(-2, -5, 35, 10, 4, palette.barrel);
    rounded(25, -6, 8, 12, 3, palette.tip);
    for (const x of [9, 15, 21]) rounded(x, -3, 2, 6, 1, '#f4d98c');
  } else if (tower.path === 'double') {
    for (const barrel of doubleBarrels(tower)) {
      ctx.save(); ctx.rotate(barrel.angle - tower.angle);
      rounded(-2, -2.5, 30, 5, 2, palette.barrel);
      rounded(23, -3.5, 5, 7, 2, palette.tip);
      ctx.restore();
    }
  } else {
    rounded(-3, -7, 30, 14, 5, palette.barrel);
    rounded(18, -8, 9, 16, 3, palette.tip);
  }
  if (tower.tier >= 2) {
    rounded(11, -2, 4, 4, 1, '#fff0bd');
  }
  if (tower.specialization === 'splash') {
    circle(muzzleDistance(tower) - 7, 0, 7, '#ecae68', '#fff0bd', 2);
    circle(muzzleDistance(tower) - 7, 0, 3, palette.tip);
  } else if (tower.specialization === 'chill') {
    const center = muzzleDistance(tower) - 6;
    circle(center, 0, 6, '#93dceb', '#e3fbff', 2);
    ctx.strokeStyle = '#e3fbff'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3;
      ctx.beginPath(); ctx.moveTo(center - Math.cos(a) * 5, -Math.sin(a) * 5); ctx.lineTo(center + Math.cos(a) * 5, Math.sin(a) * 5); ctx.stroke();
    }
  } else if (tower.specialization === 'pierce') {
    const tip = muzzleDistance(tower);
    ctx.fillStyle = '#fff3a4'; ctx.beginPath(); ctx.moveTo(tip - 9, -7); ctx.lineTo(tip, 0); ctx.lineTo(tip - 9, 7); ctx.closePath(); ctx.fill();
  } else if (tower.specialization === 'burst') {
    ctx.fillStyle = '#fff0bd'; ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, r = i % 2 ? 3 : 7;
      const x = muzzleDistance(tower) - 7 + Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
  } else if (tower.specialization === 'poison') {
    circle(11, 0, 6, '#bb76c4', '#f4d2f3', 2);
    circle(12, -2, 1.5, '#fff');
  }
  circle(0, 0, 9, palette.base, palette.rim, 2);
  ctx.restore();
  if (tower.tier) {
    circle(0, 13, 7, '#fff1c8', palette.rim, 1.5);
    ctx.fillStyle = palette.rim; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tower.tier, 0, 13);
  }
  ctx.restore();
}

function drawShot(shot) {
  const length = Math.hypot(shot.x2 - shot.x1, shot.y2 - shot.y1);
  const angle = Math.atan2(shot.y2 - shot.y1, shot.x2 - shot.x1);
  ctx.save();
  ctx.globalAlpha = Math.min(1, shot.life / 0.1);
  ctx.translate(shot.x1, shot.y1);
  ctx.rotate(angle);
  ctx.lineCap = 'round';

  if (shot.kind === 'poison') {
    ctx.strokeStyle = '#ad71b588'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const x = length * (i + 1) / 6;
      circle(x, i % 2 ? 2 : -2, 2.5 + i % 2, '#c979d7', '#f7d8f6', 1);
    }
    if (shot.hit) {
      circle(length, 0, 5, '#a35bb3', '#f7d8f6', 1.5);
      circle(length - 4, -5, 2.5, '#c979d7');
      circle(length + 4, 4, 2, '#c979d7');
    }
  } else if (shot.kind === 'chill') {
    ctx.strokeStyle = '#9be5f1'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke();
    for (let i = 1; i <= 3; i++) {
      const x = length * i / 4;
      ctx.fillStyle = '#d6faff'; ctx.beginPath(); ctx.moveTo(x + 5, 0); ctx.lineTo(x, -4); ctx.lineTo(x - 5, 0); ctx.lineTo(x, 4); ctx.closePath(); ctx.fill();
    }
  } else if (shot.kind === 'splash') {
    ctx.strokeStyle = '#efb06b'; ctx.lineWidth = 3; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#f9d49a'; ctx.beginPath(); ctx.moveTo(length, 0); ctx.lineTo(Math.max(0, length - 12), -5); ctx.lineTo(Math.max(0, length - 12), 5); ctx.closePath(); ctx.fill();
  } else if (shot.kind === 'pierce') {
    ctx.strokeStyle = '#e6bb58'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke();
    ctx.strokeStyle = '#fffbd5'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke();
  } else if (shot.kind === 'burst') {
    ctx.strokeStyle = '#ffb578'; ctx.lineWidth = shot.empowered ? 3 : 2;
    for (const offset of shot.empowered ? [-5, 0, 5] : [0]) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(length / 2, offset, length, 0); ctx.stroke();
    }
    if (shot.empowered) {
      ctx.strokeStyle = '#fff0ac'; ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        ctx.beginPath(); ctx.moveTo(length + Math.cos(a) * 4, Math.sin(a) * 4); ctx.lineTo(length + Math.cos(a) * 10, Math.sin(a) * 10); ctx.stroke();
      }
    } else circle(length, 0, 3, '#ffe4a0');
  } else {
    ctx.strokeStyle = shot.kind === 'double' || shot.kind === 'spread' ? '#e5c7f1' : '#fff4bd';
    ctx.lineWidth = shot.kind === 'heavy' ? 4 : 2.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length, 0); ctx.stroke();
    if (shot.hit) circle(length, 0, shot.kind === 'heavy' ? 5 : 3, '#ffe699');
  }
  ctx.restore();

  if (shot.kind === 'splash') {
    ctx.save(); ctx.globalAlpha = Math.min(1, shot.life / 0.1);
    circle(shot.impactX, shot.impactY, 45, '#efad5533', '#f9d49a', 2);
    circle(shot.impactX, shot.impactY, 12, '#ffc978aa', '#fff0bd', 2);
    ctx.restore();
  } else if (shot.kind === 'chill') {
    ctx.save(); ctx.globalAlpha = Math.min(1, shot.life / 0.1);
    ctx.translate(shot.impactX, shot.impactY); ctx.strokeStyle = '#e3fbff'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI / 3;
      ctx.beginPath(); ctx.moveTo(-Math.cos(a) * 9, -Math.sin(a) * 9); ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.stroke();
    }
    ctx.restore();
  }
}

function draw() {
  drawGround(); drawHill(); drawCake();
  if (game.selected) {
    circle(game.selected.x, game.selected.y, towerRange(game.selected), '#fffdf51a', '#fffdf5bb', 2);
  }
  if (placing && pointer) {
    circle(pointer.x, pointer.y, 130, '#fffdf51a', '#fffdf599', 2);
    drawTower({ ...pointer, angle: -0.5 }, true, game.canPlace(pointer.x, pointer.y) && game.money >= game.price);
  }
  for (const tower of game.towers) drawTower(tower);
  for (const shot of game.shots) drawShot(shot);
  for (const ant of game.ants) drawAnt(ant);
}

function frame(time) {
  if (!lastTime) lastTime = time;
  const dt = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;
  if (!paused && !game.over) game.update(dt * speed);
  if (game.over && ui.overlay.hidden) {
    ui['overlay-text'].textContent = `The ants got the cake! You stopped ${game.kills} ants and reached ant level ${game.level}.`;
    ui.overlay.hidden = false;
    placing = false;
  }
  updateUI(); draw();
  requestAnimationFrame(frame);
}

function position(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * WIDTH / rect.width, y: (event.clientY - rect.top) * HEIGHT / rect.height };
}
canvas.addEventListener('pointermove', event => { pointer = position(event); });
canvas.addEventListener('pointerleave', () => { pointer = null; });
canvas.addEventListener('pointerdown', event => {
  if (game.over || paused) return;
  const point = position(event);
  if (placing) {
    if (game.build(point.x, point.y)) placing = false;
    else ui.hint.textContent = game.money < game.price ? 'Not enough coins yet. Stop ants to earn more!' : 'Find an open patch of grass away from the cake and ant hill.';
  } else {
    const ant = [...game.ants].reverse().find(item => Math.hypot(item.x - point.x, item.y - point.y) < 20);
    const tower = [...game.towers].reverse().find(item => Math.hypot(item.x - point.x, item.y - point.y) < 24);
    if (ant) { game.target = game.target === ant ? null : ant; game.selected = null; }
    else { game.selected = tower || null; }
  }
  updateUI();
});
ui.build.addEventListener('click', () => {
  if (game.over) return;
  placing = !placing; game.selected = null; updateUI();
});
ui.selection.addEventListener('click', event => {
  const path = event.target.closest('[data-path]')?.dataset.path;
  if (path) game.upgrade(path);
  if (event.target.closest('.sell')) game.sell();
  updateUI();
});
ui.pause.addEventListener('click', () => { if (!game.over) paused = !paused; updateUI(); });
ui.speed.addEventListener('click', () => { speed = speed === 1 ? 2 : 1; updateUI(); });
$('#restart').addEventListener('click', reset);
$('#help-button').addEventListener('click', event => {
  const help = $('#help');
  help.hidden = !help.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!help.hidden));
});
document.addEventListener('keydown', event => {
  if (event.target instanceof HTMLButtonElement && (event.key === ' ' || event.key === 'Enter')) return;
  if (event.key === ' ') { event.preventDefault(); ui.pause.click(); }
  if (event.key === '0') ui.build.click();
  if (event.key === 'Escape') { placing = false; game.selected = null; updateUI(); }
  if (['1', '2', '3'].includes(event.key)) {
    const option = upgradeOptions(game.selected)[Number(event.key) - 1];
    if (option && game.upgrade(option.id)) updateUI();
  }
});
updateUI();
requestAnimationFrame(frame);
