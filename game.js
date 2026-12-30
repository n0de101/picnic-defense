import { Game, WIDTH, HEIGHT, HILL, CAKE, CANNON_COST, PATHS } from './engine.js';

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
  const snapshot = JSON.stringify([game.money, game.kills, game.level, game.remaining, placing, paused, speed, tower && [tower.x, tower.y, tower.path, tower.tier, tower.invested]]);
  if (snapshot === uiSnapshot) return;
  uiSnapshot = snapshot;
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
  const options = Object.entries(PATHS).filter(([path]) => !tower.path || tower.path === path);
  ui.selection.innerHTML = `<p class="selected-title">${tower.path ? PATHS[tower.path].name : 'Garden'} cannon ${tower.tier ? `· ${tower.tier}` : ''}</p>
    <p class="selected-meta">Range ${130 + tower.tier * 8} · Sell value ${Math.floor(tower.invested * 7 / 10)} coins</p>
    ${options.map(([path, data]) => {
      const cost = data.costs[tower.tier];
      return tower.tier >= 3 ? '<p class="selected-meta">Fully upgraded. Nice work!</p>' : `<button class="upgrade" type="button" data-path="${path}" ${game.money < cost ? 'disabled' : ''}><span><b>${data.name} ${tower.tier + 1}</b><small>${data.description}</small></span><span class="price">● ${cost}</span></button>`;
    }).join('')}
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
  rounded(ant.x - 12, ant.y - 22, 24, 3, 2, '#576e4b88');
  rounded(ant.x - 12, ant.y - 22, 24 * Math.max(0, ant.health / ant.maxHealth), 3, 2, '#f5e29b');
  if (game.target === ant) { ctx.strokeStyle = '#e46e58'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ant.x, ant.y, 17, 0, Math.PI * 2); ctx.stroke(); }
}

function drawTower(tower, ghost = false, valid = true) {
  ctx.save(); ctx.translate(tower.x, tower.y); ctx.globalAlpha = ghost ? 0.65 : 1;
  circle(0, 3, 24, '#748f5d44');
  circle(0, 0, 21, ghost && !valid ? '#d98172' : '#d8ba85', '#997d5c', 3);
  circle(0, 0, 15, '#8a9e77', '#6f855e', 2);
  ctx.rotate(tower.angle || 0);
  rounded(-3, -7, 30, 14, 5, '#667e5b');
  rounded(18, -8, 9, 16, 3, '#465e43');
  circle(0, 0, 10, '#7f9770', '#5e7557', 2);
  if (tower.tier) { ctx.fillStyle = '#f3d587'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(tower.tier, 0, 4); }
  ctx.restore();
}

function draw() {
  drawGround(); drawHill(); drawCake();
  for (const slice of game.slices) if (slice.state === 'dropped') drawSlice(slice.x, slice.y);
  if (game.selected) {
    circle(game.selected.x, game.selected.y, 130 + game.selected.tier * 8, '#fffdf51a', '#fffdf5bb', 2);
  }
  if (placing && pointer) {
    circle(pointer.x, pointer.y, 130, '#fffdf51a', '#fffdf599', 2);
    drawTower({ ...pointer, angle: -0.5 }, true, game.canPlace(pointer.x, pointer.y) && game.money >= CANNON_COST);
  }
  for (const tower of game.towers) drawTower(tower);
  for (const shot of game.shots) {
    ctx.strokeStyle = '#fff4bd'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(shot.x1, shot.y1); ctx.lineTo(shot.x2, shot.y2); ctx.stroke();
    circle(shot.x2, shot.y2, 4, '#ffe699');
  }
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
    else ui.hint.textContent = game.money < CANNON_COST ? 'Not enough coins yet. Stop ants to earn more!' : 'Find an open patch of grass away from the cake and ant hill.';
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
    const path = Object.keys(PATHS)[Number(event.key) - 1];
    if (game.upgrade(path)) updateUI();
  }
});
updateUI();
requestAnimationFrame(frame);
