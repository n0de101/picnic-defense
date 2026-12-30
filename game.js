import { Game, WIDTH, HEIGHT, LANTERN, PADS, FROGS, FLAMES, NIGHTS, MAX_LEVEL, upgradeCost, rangeOf } from './engine.js';

const $ = selector => document.querySelector(selector);
const canvas = $('#game');
const ctx = canvas.getContext('2d');
const COLORS = { peeper: '#8fd16a', bullfrog: '#4f9d78', toad: '#b59563' };

const theme = $('#theme');
theme.value = document.documentElement.dataset.theme || 'system';
theme.addEventListener('change', () => {
  if (theme.value === 'system') {
    delete document.documentElement.dataset.theme;
    localStorage.removeItem('lantern-grove-theme');
  } else {
    document.documentElement.dataset.theme = theme.value;
    localStorage.setItem('lantern-grove-theme', theme.value);
  }
});

let game, kind, selected, paused, speed, lastTime = 0, snapshot;

function reset() {
  game = new Game();
  kind = 'peeper';
  selected = null;
  paused = false;
  speed = 1;
  snapshot = '';
  $('#overlay').hidden = true;
}

function updateUI() {
  const next = JSON.stringify([game.dew, game.flames, game.night, game.shooed, game.active, kind, paused, speed, selected && [selected.pad, selected.level]]);
  if (next === snapshot) return;
  snapshot = next;
  $('#flames').innerHTML = `${game.flames} <small>/ ${FLAMES}</small>`;
  $('#dew').textContent = game.dew;
  $('#shooed').textContent = game.shooed;
  $('#night').textContent = `${game.night} / ${NIGHTS}`;
  $('#meter').innerHTML = Array.from({ length: FLAMES }, (_, i) => `<i class="${i >= game.flames ? 'lost' : ''}"></i>`).join('');
  for (const button of document.querySelectorAll('[data-kind]')) {
    button.classList.toggle('active', button.dataset.kind === kind);
    button.setAttribute('aria-pressed', String(button.dataset.kind === kind));
  }
  $('#start').disabled = game.active || game.night >= NIGHTS;
  $('#start').textContent = game.active ? 'Night in progress' : `Begin night ${game.night + 1}`;
  $('#pause').textContent = paused ? '▶  Resume' : 'Ⅱ  Pause';
  $('#speed').textContent = `▶▶  ${speed}× speed`;
  $('#hint').textContent = game.active ? 'Frogs chase thieves first. Returned sparks drift back to the lantern.' : 'Place frogs on lily pads, then begin the night.';

  if (!selected) {
    $('#selection').innerHTML = '<div class="empty-selection"><p><b>No frog selected</b><br>Choose a frog to level it up or let it go.</p></div>';
    return;
  }
  const cost = upgradeCost(selected);
  $('#selection').innerHTML = `<p class="selected-title">${FROGS[selected.kind].name} · level ${selected.level}</p>
    ${selected.level < MAX_LEVEL
      ? `<button class="upgrade" type="button" data-action="upgrade" ${game.dew < cost ? 'disabled' : ''}><span><b>Level up</b><small>Stronger, longer reach</small></span><span class="price">${cost} dew</span></button>`
      : '<p class="selected-meta">Fully grown.</p>'}
    <button class="sell" type="button" data-action="release">RELEASE FOR ${Math.floor(selected.invested * 3 / 5)} DEW</button>`;
}

function ellipse(x, y, rx, ry, fill, rotation = 0, start = 0, end = Math.PI * 2) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rotation, start, end); ctx.fillStyle = fill; ctx.fill();
}

function drawPond() {
  const water = ctx.createRadialGradient(LANTERN.x, LANTERN.y, 30, LANTERN.x, LANTERN.y, 560);
  water.addColorStop(0, '#31647a'); water.addColorStop(1, '#14233f');
  ctx.fillStyle = water; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.strokeStyle = '#9fd4e01c'; ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const x = (i * 211 + 57) % WIDTH, y = (i * 149 + 41) % HEIGHT;
    ctx.beginPath(); ctx.arc(x, y, 12 + i % 4 * 5, 0.3, 2.4); ctx.stroke();
  }
}

function drawPads() {
  PADS.forEach((pad, i) => {
    ctx.fillStyle = '#397a62';
    ctx.beginPath(); ctx.moveTo(pad.x, pad.y);
    ctx.arc(pad.x, pad.y, 31, i + 0.35, i + Math.PI * 2 - 0.2); ctx.fill();
  });
}

function drawLantern() {
  const { x, y } = LANTERN;
  const strength = game.inLantern / FLAMES;
  const glow = ctx.createRadialGradient(x, y, 5, x, y, 60 + strength * 80);
  glow.addColorStop(0, '#ffd47a99'); glow.addColorStop(1, '#ffd47a00');
  ctx.fillStyle = glow; ctx.fillRect(x - 150, y - 150, 300, 300);
  ellipse(x, y + 33, 34, 11, '#5d6f7a');
  ctx.fillStyle = '#c9584c'; ctx.beginPath(); ctx.roundRect(x - 25, y - 30, 50, 60, 18); ctx.fill();
  ctx.fillStyle = '#2b2f45'; ctx.fillRect(x - 17, y - 39, 34, 10); ctx.fillRect(x - 17, y + 27, 34, 8);
  for (let i = 0; i < game.inLantern; i++) ellipse(x - 12 + (i % 3) * 12, y - 17 + Math.floor(i / 3) * 12, 4, 5, '#ffe6a3');
}

function drawFrog(frog) {
  const { x, y } = frog;
  const color = COLORS[frog.kind];
  const size = frog.kind === 'bullfrog' ? 1.2 : frog.kind === 'peeper' ? 0.85 : 1;
  ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
  ellipse(-16, 10, 10, 6, color, -0.5); ellipse(16, 10, 10, 6, color, 0.5);
  ellipse(0, 3, 18, 15, color);
  ellipse(0, 9, 11, 7, '#e8e3b8');
  for (const side of [-1, 1]) { ellipse(side * 9, -10, 7, 7, color); ellipse(side * 9, -11, 4, 4, '#fff8d8'); ellipse(side * 9, -11, 2, 2, '#1d2433'); }
  ctx.restore();
  for (let i = 0; i < frog.level; i++) ellipse(x - (frog.level - 1) * 5 + i * 10, y + 24, 3, 3, '#ffe6a3');
}

function drawMoth(moth) {
  const flap = 0.65 + Math.abs(Math.sin(game.elapsed * 16 + moth.phase)) * 0.35;
  ctx.save(); ctx.translate(moth.x, moth.y); ctx.scale(moth.big ? 1.6 : 1, moth.big ? 1.6 : 1);
  const wing = moth.big ? '#c59ad6' : '#d9d3c4';
  for (const side of [-1, 1]) { ellipse(side * 8 * flap, -3, 9 * flap, 7, wing, side * -0.4); ellipse(side * 6 * flap, 6, 6 * flap, 5, wing, side * 0.5); }
  ellipse(0, 1, 3, 10, '#6c5a62');
  ctx.restore();
  if (moth.carrying) drawSpark(moth.x, moth.y + 15);
  ctx.fillStyle = '#0b132088'; ctx.fillRect(moth.x - 13, moth.y - 22, 26, 3);
  ctx.fillStyle = moth.slowed ? '#8fc9ff' : '#ffd47a'; ctx.fillRect(moth.x - 13, moth.y - 22, 26 * Math.max(0, moth.health / moth.maxHealth), 3);
}

function drawSpark(x, y) {
  ellipse(x, y, 10, 10, '#ffd47a44'); ellipse(x, y, 4, 5, '#ffe6a3');
}

function draw() {
  drawPond(); drawPads(); drawLantern();
  if (selected) ellipse(selected.x, selected.y, rangeOf(selected), rangeOf(selected), '#ffffff14');
  for (const frog of game.frogs) drawFrog(frog);
  for (const zap of game.zaps) {
    ctx.strokeStyle = zap.kind === 'peeper' ? '#f29aa8' : zap.kind === 'toad' ? '#b59563' : '#bfeee4';
    ctx.lineWidth = 3; ctx.beginPath();
    if (zap.kind === 'bullfrog') ctx.arc(zap.to.x, zap.to.y, FROGS.bullfrog.splash * (1 - zap.life / 0.3), 0, Math.PI * 2);
    else { ctx.moveTo(zap.from.x, zap.from.y); ctx.lineTo(zap.to.x, zap.to.y); }
    ctx.stroke();
  }
  for (const spark of game.sparks) drawSpark(spark.x, spark.y);
  for (const moth of game.moths) drawMoth(moth);
}

function frame(time) {
  const dt = Math.min((time - (lastTime || time)) / 1000, 0.05);
  lastTime = time;
  if (!paused) game.update(dt * speed);
  if (game.result && $('#overlay').hidden) {
    $('#overlay-title').textContent = game.result === 'won' ? 'Dawn at last!' : 'The grove went dark';
    $('#overlay-text').textContent = game.result === 'won'
      ? `You kept ${game.flames} flames alight through all ${NIGHTS} nights.`
      : `The last flame slipped away on night ${game.night}. You shooed ${game.shooed} moths.`;
    $('#overlay').hidden = false;
  }
  updateUI(); draw();
  requestAnimationFrame(frame);
}

function usePad(pad) {
  if (game.result || paused) return;
  const frog = game.frogAt(pad);
  if (frog) selected = frog;
  else if (game.place(pad, kind)) selected = game.frogAt(pad);
  else $('#hint').textContent = 'Not enough dew for that frog yet.';
}

PADS.forEach((pad, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pad';
  button.setAttribute('aria-label', `Lily pad ${i + 1}`);
  button.style.left = `${pad.x / WIDTH * 100}%`;
  button.style.top = `${pad.y / HEIGHT * 100}%`;
  button.addEventListener('click', () => { usePad(i); updateUI(); });
  canvas.parentElement.append(button);
});
canvas.addEventListener('pointerdown', () => { selected = null; updateUI(); });
for (const button of document.querySelectorAll('[data-kind]')) {
  button.addEventListener('click', () => { kind = button.dataset.kind; selected = null; updateUI(); });
}
$('#selection').addEventListener('click', event => {
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action === 'upgrade') game.upgrade(selected);
  if (action === 'release' && game.release(selected)) selected = null;
  updateUI();
});
$('#start').addEventListener('click', () => { game.startNight(); updateUI(); });
$('#pause').addEventListener('click', () => { paused = !paused; updateUI(); });
$('#speed').addEventListener('click', () => { speed = speed === 1 ? 2 : 1; updateUI(); });
$('#restart').addEventListener('click', () => { reset(); updateUI(); });
$('#help-button').addEventListener('click', event => {
  const help = $('#help');
  help.hidden = !help.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!help.hidden));
});
document.addEventListener('keydown', event => {
  if (event.target instanceof HTMLSelectElement) return;
  if (event.target instanceof HTMLButtonElement && (event.key === ' ' || event.key === 'Enter')) return;
  if (event.key === ' ') { event.preventDefault(); $('#pause').click(); }
  if (['1', '2', '3'].includes(event.key)) $(`[data-kind="${Object.keys(FROGS)[event.key - 1]}"]`).click();
  if (event.key.toLowerCase() === 'n') $('#start').click();
  if (event.key === 'Escape') { selected = null; updateUI(); }
});

reset();
updateUI();
requestAnimationFrame(frame);
