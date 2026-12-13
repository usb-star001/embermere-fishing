// Embermere game flow: state, input, the day loop, panels and saving.
// Rules live in sim.js, tables in data.js, pixels in render.js, sound in
// audio.js. This file wires them into a playable day of fishing.

import { SPECIES, SPOTS, BAITS, UPGRADES, PHASES, WEATHERS, COUNTS, speciesById, spotById, baitById, upgradeById, rarityById } from './data.js';
import { makeRng, gearFromUpgrades, spotUnlocked, pickSpecies, rollWeight, catchValue, biteDelay, stepFight, newFight, makeShadows, stepShadows, shadowNear, rollQuest, questProgress, phaseAt, rollWeather, aimStep, DAY_SECONDS, RARITY_RANK, DEPTHS } from './sim.js';
import { drawScene, aimToX, depthY, VIEW_W, VIEW_H, WATER_Y, CAST_MIN_X, CAST_MAX_X } from './render.js';
import * as sfx from './audio.js';

const SAVE_KEY = 'embermere-save-v1';
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const rng = makeRng(Number(params.get('seed') || (Date.now() % 100000)));

const state = {
  screen: 'title',
  mode: 'aim',
  overlay: null,
  day: 1,
  clock: 40,
  weather: 'clear',
  spot: 'reedshore',
  bait: 'crumb',
  aimX: 0.45,
  aimDepth: 1,
  power: 0,
  powerDir: 1,
  bobber: null,
  castAnim: null,
  biteTimer: 0,
  biteWindow: 0,
  nibbles: [],
  nibbleFlash: 0,
  fight: null,
  hookedSpecies: null,
  hookedSize: 1,
  hookedShadow: null,
  shadows: [],
  particles: [],
  coins: 30,
  creel: [],
  owned: [],
  baitStock: { worm: 5, glow: 0, lure: 0, emberfly: 0 },
  log: {},
  totals: { catches: 0, coinsEarned: 0, bestKg: 0, bestSpecies: null },
  dayStats: null,
  quest: null,
  lastCatch: null,
  message: '',
  messageTimer: 0,
  time: 0,
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  shotFreeze: Boolean(SHOT),
  reeling: false,
  keys: new Set(),
  paused: false,
};

function gear() {
  return gearFromUpgrades(state.owned);
}

function freshDayStats() {
  return { dayCatches: 0, daySold: 0, dayKg: 0, dayBestRarity: -1, daySpecies: {}, cleanStreak: 0, bestCatch: null };
}

function creelValue() {
  return state.creel.reduce((sum, c) => sum + c.value, 0);
}

function ctxNow(nearShadow = null) {
  return {
    spot: state.spot,
    phase: phaseAt(state.clock),
    weather: state.weather,
    depth: state.aimDepth,
    bait: state.bait,
    gear: gear(),
    nearShadow,
    depthMatch: Boolean(nearShadow),
  };
}

function save() {
  if (SHOT) return;
  const data = {
    day: state.day, coins: state.coins, owned: state.owned, baitStock: state.baitStock,
    bait: state.bait, spot: state.spot, log: state.log, totals: state.totals, creel: state.creel,
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* private mode */ }
}

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    state.day = data.day || 1;
    state.coins = data.coins ?? 30;
    state.owned = data.owned || [];
    state.baitStock = { worm: 5, glow: 0, lure: 0, emberfly: 0, ...(data.baitStock || {}) };
    state.bait = data.bait || 'crumb';
    state.spot = data.spot || 'reedshore';
    state.log = data.log || {};
    state.totals = data.totals || state.totals;
    state.creel = data.creel || [];
    return true;
  } catch {
    return false;
  }
}

function toast(text, seconds = 3.2) {
  state.message = text;
  state.messageTimer = seconds;
  $('toast').textContent = text;
  $('toast').classList.add('show');
}

function burst(x, y, color, count = 16, speed = 130) {
  if (state.reducedMotion) count = Math.min(5, count);
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const v = (0.3 + rng() * 0.7) * speed;
    state.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60,
      r: 2 + rng() * 3.5, life: 0.7 + rng() * 0.5, color,
    });
  }
}

function spawnShadows() {
  state.shadows = makeShadows(ctxNow(), rng, 5);
}

function startDay() {
  state.clock = 0;
  state.weather = rollWeather(rng);
  state.dayStats = freshDayStats();
  state.quest = rollQuest(rng);
  state.mode = 'aim';
  state.bobber = null;
  state.fight = null;
  state.hookedSpecies = null;
  state.overlay = null;
  state.paused = false;
  spawnShadows();
  const w = WEATHERS.find((x) => x.id === state.weather);
  toast(`Day ${state.day}. ${w.label} skies over Embermere. ${w.note}`, 4.5);
  refreshPanels();
  save();
}

function startGame() {
  sfx.ensureAudio();
  state.screen = 'play';
  $('title-screen').classList.add('hidden');
  $('game-shell').classList.remove('hidden');
  startDay();
}

function setMode(mode) {
  state.mode = mode;
  updatePrompt();
}

function updatePrompt() {
  const el = $('prompt');
  const texts = {
    aim: 'Move to aim. Hold to charge your cast.',
    charging: 'Release to cast!',
    casting: '',
    waiting: 'Wait for the bite... watch the bobber.',
    bite: 'HOOK! Click or press Space!',
    fight: state.fight?.surge ? 'It surges — ease off the reel!' : state.fight?.warning ? 'It tenses... get ready to ease off!' : 'Hold to reel. Keep tension in the green.',
    caught: '',
    landed: '',
  };
  el.textContent = texts[state.mode] || '';
  el.classList.toggle('urgent', state.mode === 'bite');
}

function beginCharge() {
  if (state.mode !== 'aim' || state.overlay || state.paused) return;
  sfx.ensureAudio();
  state.power = 0;
  state.powerDir = 1;
  setMode('charging');
}

function releaseCast() {
  if (state.mode !== 'charging') return;
  const g = gear();
  const maxLand = Math.min(1, 0.78 * g.castRange);
  const landFrac = Math.min(maxLand, state.aimX * (0.45 + 0.55 * (state.power / 100)) + 0.08);
  const landX = aimToX(landFrac);
  state.castAnim = { t: 0, fromX: 334, fromY: WATER_Y - 120, toX: landX, frac: landFrac };
  state.bobber = { x: 334, y: WATER_Y - 120, depth: state.aimDepth, landed: false, frac: landFrac };
  setMode('casting');
  sfx.playCast();
}

function landBobber() {
  const b = state.bobber;
  b.landed = true;
  b.y = depthY(b.depth);
  if (state.bait !== 'crumb') {
    if ((state.baitStock[state.bait] || 0) > 0) state.baitStock[state.bait]--;
    else {
      state.bait = 'crumb';
      toast('Out of that bait. Crumb Bait it is.');
    }
  }
  const near = shadowNear(state.shadows, b.frac, b.depth);
  const ctx = ctxNow(near);
  state.biteTimer = biteDelay(ctx, rng);
  state.nibbles = [state.biteTimer * 0.45, state.biteTimer * 0.75];
  state.pendingShadow = near;
  burst(b.x, WATER_Y + 4, '#7FD1E8', 12, 90);
  sfx.playSplash(false);
  setMode('waiting');
  refreshBaitBar();
  save();
}

function hookAttempt() {
  if (state.mode === 'waiting') {
    toast('Too soon — you scared it off. Cast again.');
    sfx.playEscape();
    resetCast();
    return;
  }
  if (state.mode !== 'bite') return;
  const ctx = ctxNow(state.pendingShadow || null);
  const species = pickSpecies(ctx, rng);
  state.hookedSpecies = species;
  state.hookedShadow = state.pendingShadow || null;
  state.hookedSize = 0.75 + Math.min(1.1, species.kg[1] / 14);
  state.fight = newFight(species, state.bobber.frac * 100, rng);
  setMode('fight');
  sfx.playHook();
  $('fight-panel').classList.remove('hidden');
  $('fight-name').textContent = `${species.name} — ${rarityById(species.rarity).label}`;
}

function resetCast() {
  state.bobber = null;
  state.fight = null;
  state.hookedSpecies = null;
  state.hookedShadow = null;
  state.pendingShadow = null;
  state.reeling = false;
  $('fight-panel').classList.add('hidden');
  spawnShadows();
  setMode('aim');
}

// The catch lands here, on the action that ends the fight. The result card,
// the log, the creel and the quest all update in this one handler, so the
// screen can never wait on a later loop tick to notice the catch.
function finishCatch() {
  const species = state.hookedSpecies;
  const kg = rollWeight(species, rng);
  const value = catchValue(species, kg, gear());
  const entry = state.log[species.id] || { count: 0, bestKg: 0 };
  const isNewBest = kg > entry.bestKg;
  const isNewSpecies = entry.count === 0;
  entry.count++;
  entry.bestKg = Math.max(entry.bestKg, kg);
  state.log[species.id] = entry;
  state.creel.push({ species: species.id, kg, value });
  state.lastCatch = { species, kg, value, isNewBest, isNewSpecies };
  const ds = state.dayStats;
  ds.dayCatches++;
  ds.dayKg += kg;
  ds.daySpecies[species.id] = (ds.daySpecies[species.id] || 0) + 1;
  ds.dayBestRarity = Math.max(ds.dayBestRarity, RARITY_RANK[species.rarity]);
  ds.cleanStreak++;
  if (!ds.bestCatch || value > ds.bestCatch.value) ds.bestCatch = { species: species.id, kg, value };
  state.totals.catches++;
  if (kg > state.totals.bestKg) { state.totals.bestKg = kg; state.totals.bestSpecies = species.id; }
  checkQuest();
  burst(state.bobber.x, WATER_Y + 6, rarityById(species.rarity).color, 26, 170);
  sfx.playCatch(RARITY_RANK[species.rarity]);
  state.fight = null;
  $('fight-panel').classList.add('hidden');
  showCatchCard();
  setMode('caught');
  save();
}

function finishLoss(kind) {
  state.dayStats.cleanStreak = 0;
  if (kind === 'snapped') {
    toast('The line snapped! Ease off when the tension runs red.');
    sfx.playSnap();
  } else {
    toast('It slipped the hook on slack line. Keep gentle tension on.');
    sfx.playEscape();
  }
  burst(state.bobber.x, WATER_Y + 4, '#9FB8C4', 10, 80);
  resetCast();
}

function checkQuest() {
  if (!state.quest || state.quest.paid) return;
  const progress = questProgress(state.quest, state.dayStats);
  if (progress.done) {
    state.quest.paid = true;
    state.coins += state.quest.reward;
    state.totals.coinsEarned += state.quest.reward;
    toast(`Quest complete: ${progress.text}. +${state.quest.reward} coins.`, 4.5);
    sfx.playQuestDone();
  }
}

// The day ends here, whether the clock ran out or the player pressed End
// Day. The summary shows what the day was worth, then the next day starts.
function finishDay() {
  const ds = state.dayStats;
  const quest = questProgress(state.quest, ds);
  const best = ds.bestCatch ? speciesById(ds.bestCatch.species) : null;
  $('summary-body').innerHTML = `
    <div class="stat-grid">
      <div><span>${ds.dayCatches}</span><label>fish caught</label></div>
      <div><span>${ds.daySold}</span><label>coins from sales</label></div>
      <div><span>${creelValue()}</span><label>coins still in creel</label></div>
      <div><span>${ds.dayKg.toFixed(1)} kg</span><label>total weight</label></div>
    </div>
    <p class="summary-line">Best catch: ${best ? `${best.name}, ${ds.bestCatch.kg.toFixed(2)} kg, worth ${ds.bestCatch.value} coins` : 'none today'}.</p>
    <p class="summary-line">Quest: ${quest.text} — ${state.quest.paid ? `done, +${state.quest.reward} coins` : `not finished (${quest.value}/${quest.target})`}.</p>
    <p class="summary-line">Species in your journal: ${Object.keys(state.log).length} of ${COUNTS.species}.</p>`;
  $('summary-title').textContent = `Day ${state.day} is worth ${ds.daySold + (state.quest.paid ? state.quest.reward : 0)} coins`;
  openOverlay('summary');
  state.mode = 'landed';
  save();
}

function nextDay() {
  state.day++;
  closeOverlay();
  startDay();
}

function sellCreel() {
  if (state.creel.length === 0) {
    toast('Your creel is empty. Catch something first.');
    sfx.playDenied();
    return;
  }
  const value = creelValue();
  state.coins += value;
  state.dayStats.daySold += value;
  state.totals.coinsEarned += value;
  state.creel = [];
  sfx.playCoin();
  toast(`Sold the creel for ${value} coins.`);
  checkQuest();
  refreshPanels();
  save();
}

function buyUpgrade(id) {
  const up = upgradeById(id);
  if (state.owned.includes(id)) return;
  if (state.coins < up.price) {
    toast(`You need ${up.price} coins for the ${up.name}.`);
    sfx.playDenied();
    return;
  }
  state.coins -= up.price;
  state.owned.push(id);
  sfx.playBuy();
  toast(`${up.name} bought. ${up.effect}`, 4);
  refreshPanels();
  save();
}

function buyBait(id) {
  const bait = baitById(id);
  const price = Math.round(bait.price * (1 - gear().baitDiscount));
  if (state.coins < price) {
    toast(`You need ${price} coins for ${bait.name}.`);
    sfx.playDenied();
    return;
  }
  state.coins -= price;
  state.baitStock[id] = (state.baitStock[id] || 0) + bait.pack;
  sfx.playBuy();
  toast(`+${bait.pack} ${bait.name}.`);
  refreshPanels();
  save();
}

function selectSpot(id) {
  if (state.mode === 'fight' || state.mode === 'waiting' || state.mode === 'bite') {
    toast('Finish this cast before moving spots.');
    return;
  }
  if (!spotUnlocked(id, state.owned)) {
    toast('Lantern Falls needs the Lantern Skiff from the shop.');
    sfx.playDenied();
    return;
  }
  state.spot = id;
  resetCast();
  toast(`${spotById(id).name}. ${spotById(id).tagline}`, 3.6);
  refreshPanels();
  save();
}

function selectBait(id) {
  if (id !== 'crumb' && (state.baitStock[id] || 0) <= 0) {
    toast(`No ${baitById(id).name} left. The shop sells packs of 5.`);
    sfx.playDenied();
    return;
  }
  state.bait = id;
  refreshBaitBar();
  save();
}

function openOverlay(name) {
  state.overlay = name;
  for (const id of ['help-panel', 'log-panel', 'shop-panel', 'pause-panel', 'summary-panel']) {
    $(id).classList.toggle('hidden', id !== `${name}-panel`);
  }
  if (name) refreshPanels();
}

function closeOverlay() {
  state.overlay = null;
  for (const id of ['help-panel', 'log-panel', 'shop-panel', 'pause-panel', 'summary-panel']) $(id).classList.add('hidden');
  if (state.mode === 'landed') setMode('aim');
}

function showCatchCard() {
  const c = state.lastCatch;
  const sp = c.species;
  const rarity = rarityById(sp.rarity);
  $('catch-card').innerHTML = `
    <div class="catch-head" style="--rarity:${rarity.color}">
      <span class="catch-rarity">${rarity.label}${c.isNewSpecies ? ' · New species' : ''}</span>
      <h3>${sp.name}</h3>
    </div>
    <div class="catch-numbers">
      <div><span>${c.kg.toFixed(2)} kg</span><label>weight${c.isNewBest ? ' · new best' : ''}</label></div>
      <div><span>${c.value}</span><label>coins</label></div>
      <div><span>${state.dayStats.dayCatches}</span><label>caught today</label></div>
    </div>
    <p class="catch-note">${sp.note}</p>
    <p class="catch-creel">Creel holds ${state.creel.length} fish worth ${creelValue()} coins. Day earnings so far: ${state.dayStats.daySold} coins sold.</p>
    <div class="row-buttons">
      <button id="catch-keep" class="btn primary">Keep fishing</button>
      <button id="catch-log" class="btn">Catch log</button>
      <button id="catch-shop" class="btn">Shop</button>
    </div>`;
  $('catch-card').classList.remove('hidden');
  $('catch-keep').addEventListener('click', () => {
    $('catch-card').classList.add('hidden');
    resetCast();
  });
  $('catch-log').addEventListener('click', () => openOverlay('log'));
  $('catch-shop').addEventListener('click', () => openOverlay('shop'));
}

function refreshBaitBar() {
  $('bait-bar').innerHTML = BAITS.map((b) => {
    const stock = b.id === 'crumb' ? '∞' : (state.baitStock[b.id] || 0);
    const active = state.bait === b.id ? ' active' : '';
    return `<button class="chip${active}" data-bait="${b.id}" title="${b.note}">${b.name} · ${stock}</button>`;
  }).join('');
  for (const btn of $('bait-bar').querySelectorAll('[data-bait]')) {
    btn.addEventListener('click', () => selectBait(btn.dataset.bait));
  }
}

function refreshPanels() {
  $('spot-bar').innerHTML = SPOTS.map((s) => {
    const locked = !spotUnlocked(s.id, state.owned);
    const active = state.spot === s.id ? ' active' : '';
    return `<button class="chip${active}${locked ? ' locked' : ''}" data-spot="${s.id}" title="${s.tagline}">${s.name}${locked ? ' (locked)' : ''}</button>`;
  }).join('');
  for (const btn of $('spot-bar').querySelectorAll('[data-spot]')) {
    btn.addEventListener('click', () => selectSpot(btn.dataset.spot));
  }
  refreshBaitBar();
  const rows = SPECIES.map((sp) => {
    const entry = state.log[sp.id];
    const rarity = rarityById(sp.rarity);
    return `<tr class="${entry ? '' : 'unseen'}">
      <td><span class="dot" style="background:${rarity.color}"></span>${entry ? sp.name : '???'}</td>
      <td>${rarity.label}</td>
      <td>${entry ? entry.count : 0}</td>
      <td>${entry ? entry.bestKg.toFixed(2) + ' kg' : '—'}</td>
      <td>${entry ? sp.note : (sp.condition || sp.note)}</td>
    </tr>`;
  }).join('');
  $('log-body').innerHTML = `
    <p class="panel-lead">Today: ${state.dayStats ? state.dayStats.dayCatches : 0} caught, ${state.dayStats ? state.dayStats.daySold : 0} coins sold, creel worth ${creelValue()} coins. Journal: ${Object.keys(state.log).length} of ${COUNTS.species} species.</p>
    <table class="log-table"><thead><tr><th>Species</th><th>Rarity</th><th>Caught</th><th>Best</th><th>Notes</th></tr></thead><tbody>${rows}</tbody></table>`;
  const baitPrice = (b) => Math.round(b.price * (1 - gear().baitDiscount));
  $('shop-body').innerHTML = `
    <div class="shop-sell">
      <div><strong>Creel:</strong> ${state.creel.length} fish worth <strong>${creelValue()} coins</strong>. You hold <strong>${state.coins} coins</strong>.</div>
      <button id="sell-btn" class="btn primary">Sell all fish</button>
    </div>
    <h4>Upgrades (${state.owned.length} of ${COUNTS.upgrades} owned)</h4>
    <div class="shop-grid">${UPGRADES.map((u) => {
      const owned = state.owned.includes(u.id);
      return `<div class="shop-item${owned ? ' owned' : ''}">
        <div class="shop-name">${u.name}</div>
        <p>${u.effect}</p>
        ${owned ? '<span class="owned-tag">Owned</span>' : `<button class="btn" data-buy="${u.id}" ${state.coins < u.price ? 'disabled' : ''}>Buy · ${u.price} coins</button>`}
      </div>`;
    }).join('')}</div>
    <h4>Bait (packs of 5)</h4>
    <div class="shop-grid">${BAITS.filter((b) => b.id !== 'crumb').map((b) => `
      <div class="shop-item">
        <div class="shop-name">${b.name} · stock ${state.baitStock[b.id] || 0}</div>
        <p>${b.note}</p>
        <button class="btn" data-bait-buy="${b.id}" ${state.coins < baitPrice(b) ? 'disabled' : ''}>Buy 5 · ${baitPrice(b)} coins</button>
      </div>`).join('')}</div>`;
  $('sell-btn').addEventListener('click', sellCreel);
  for (const btn of $('shop-body').querySelectorAll('[data-buy]')) btn.addEventListener('click', () => buyUpgrade(btn.dataset.buy));
  for (const btn of $('shop-body').querySelectorAll('[data-bait-buy]')) btn.addEventListener('click', () => buyBait(btn.dataset.baitBuy));
}

function updateHud() {
  const phase = PHASES.find((p) => p.id === phaseAt(state.clock));
  const weather = WEATHERS.find((w) => w.id === state.weather);
  $('hud-day').textContent = `Day ${state.day}`;
  $('hud-phase').textContent = phase.label;
  $('hud-weather').textContent = weather.label;
  $('hud-coins').textContent = state.coins;
  $('hud-creel').textContent = `${state.creel.length} fish · ${creelValue()} coins`;
  $('hud-caught').textContent = state.dayStats ? state.dayStats.dayCatches : 0;
  $('hud-sold').textContent = state.dayStats ? state.dayStats.daySold : 0;
  $('clock-fill').style.width = `${(state.clock / DAY_SECONDS) * 100}%`;
  if (state.quest && state.dayStats) {
    const q = questProgress(state.quest, state.dayStats);
    $('hud-quest').textContent = state.quest.paid ? `Quest done: ${q.text}` : `Quest: ${q.text} (${q.value}/${q.target}) · +${state.quest.reward}`;
  }
  $('hud-spot').textContent = spotById(state.spot).name;
  $('hud-depth').textContent = DEPTHS[state.aimDepth];
  if (state.fight) {
    const t = state.fight.tension;
    const limit = gear().tensionLimit;
    const fill = $('tension-fill');
    fill.style.width = `${Math.min(100, (t / limit) * 100)}%`;
    fill.style.background = t > 78 ? '#DC2626' : t >= 22 ? '#22C55E' : '#7FD1E8';
    const safeStart = (22 / limit) * 100;
    const safeEnd = (78 / limit) * 100;
    document.querySelector('.tension-track').style.background =
      `linear-gradient(90deg, #2A6E8F 0%, #2A6E8F ${safeStart}%, #14532D ${safeStart}%, #14532D ${safeEnd}%, #5F1717 ${safeEnd}%, #5F1717 100%)`;
    document.querySelector('.tension-label.mid').style.left = `${(safeStart + safeEnd) / 2}%`;
    $('fight-distance').textContent = `${Math.max(0, Math.ceil(state.fight.distance))} m to the dock`;
    $('slack-warning').classList.toggle('hidden', state.fight.slack < 0.7);
    if (state.fight.surge) updatePrompt();
  }
}

function update(dt) {
  state.time += dt;
  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0) $('toast').classList.remove('show');
  }
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt * 0.9;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.screen !== 'play' || state.shotFreeze) return;
  stepShadows(state.shadows, dt);
  if (state.overlay || state.paused) return;
  state.clock += dt;
  if (state.clock >= DAY_SECONDS) {
    finishDay();
    return;
  }
  const step = 0.55 * dt;
  for (const key of state.keys) {
    const s = aimStep(key);
    state.aimX = Math.max(0.02, Math.min(1, state.aimX + s.dx * step));
  }
  if (state.mode === 'charging') {
    state.power += state.powerDir * dt * 85;
    if (state.power >= 100) { state.power = 100; state.powerDir = -1; }
    if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
  }
  if (state.mode === 'casting' && state.castAnim) {
    state.castAnim.t += dt * 1.9;
    const t = Math.min(1, state.castAnim.t);
    const a = state.castAnim;
    state.bobber.x = a.fromX + (a.toX - a.fromX) * t;
    state.bobber.y = a.fromY + (WATER_Y - a.fromY) * t - Math.sin(t * Math.PI) * 90;
    if (t >= 1) {
      state.castAnim = null;
      landBobber();
    }
  }
  if (state.mode === 'waiting') {
    const drift = WEATHERS.find((w) => w.id === state.weather).drift;
    state.bobber.frac = Math.min(1, state.bobber.frac + drift * dt * 0.008);
    state.bobber.x = aimToX(state.bobber.frac);
    state.biteTimer -= dt;
    if (state.nibbles.length && state.biteTimer <= state.nibbles[0]) {
      state.nibbles.shift();
      state.nibbleFlash = 0.35;
      sfx.playNibble();
    }
    if (state.nibbleFlash > 0) state.nibbleFlash -= dt;
    if (state.biteTimer <= 0) {
      state.biteWindow = 0.95;
      setMode('bite');
      sfx.playBite();
      burst(state.bobber.x, WATER_Y + 4, '#F2F8FB', 8, 70);
    }
  }
  if (state.mode === 'bite') {
    state.biteWindow -= dt;
    if (state.biteWindow <= 0) {
      toast('It spat the hook. Watch for the dip, then strike.');
      sfx.playEscape();
      resetCast();
    }
  }
  if (state.mode === 'fight' && state.fight) {
    const outcome = stepFight(state.fight, state.hookedSpecies, gear(), state.reeling, dt, rng);
    if (state.reeling) sfx.playReelClick(state.fight.tension);
    if (outcome === 'surge-warn') {
      sfx.playNibble();
      updatePrompt();
    }
    if (outcome === 'surge-start') {
      sfx.playSurge();
      updatePrompt();
    }
    if (outcome === 'surge-end') updatePrompt();
    if (outcome === 'caught') finishCatch();
    else if (outcome === 'snapped' || outcome === 'escaped') finishLoss(outcome);
  }
}

function view() {
  return {
    phase: phaseAt(state.clock),
    weather: state.weather,
    spot: state.spot,
    shadows: state.shadows,
    hookedShadow: state.hookedShadow,
    mode: state.mode,
    aimX: state.aimX,
    aimDepth: state.aimDepth,
    power: state.power,
    bobber: state.bobber,
    fight: state.fight,
    hookedSpecies: state.hookedSpecies,
    hookedSize: state.hookedSize,
    nibble: state.nibbleFlash > 0 || state.mode === 'bite',
    particles: state.particles,
    time: state.time,
    gear: gear(),
    reducedMotion: state.reducedMotion,
  };
}

let lastFrame = performance.now();
let shotFrames = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  update(dt);
  const canvas = $('lake');
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, VIEW_W, VIEW_H);
  drawScene(c, view());
  if (state.screen === 'play') updateHud();
  if (SHOT && ++shotFrames === 12) window.__shotReady = true;
  requestAnimationFrame(frame);
}

function canvasPos(event) {
  const rect = $('lake').getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

function pressStart(event) {
  if (state.screen !== 'play' || state.overlay || state.paused || state.shotFreeze) return;
  sfx.ensureAudio();
  if (state.mode === 'aim') beginCharge();
  else if (state.mode === 'waiting' || state.mode === 'bite') hookAttempt();
  else if (state.mode === 'fight') state.reeling = true;
  if (event) event.preventDefault();
}

function pressEnd() {
  if (state.mode === 'charging') releaseCast();
  state.reeling = false;
}

function bindInput() {
  const canvas = $('lake');
  canvas.addEventListener('pointermove', (event) => {
    if (state.mode !== 'aim' && state.mode !== 'charging') return;
    const pos = canvasPos(event);
    state.aimX = Math.max(0.02, Math.min(1, (pos.x - CAST_MIN_X) / (CAST_MAX_X - CAST_MIN_X)));
  });
  canvas.addEventListener('pointerdown', pressStart);
  window.addEventListener('pointerup', pressEnd);
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    if (key === 'escape' || key === 'p') {
      if (state.overlay) closeOverlay();
      else if (state.screen === 'play') openOverlay('pause');
      return;
    }
    if (state.screen !== 'play' || state.shotFreeze) return;
    if (key === 'm') { sfx.setMuted(!sfx.isMuted()); toast(sfx.isMuted() ? 'Sound off.' : 'Sound on.'); return; }
    if (state.overlay) return;
    if (key === 'l') { openOverlay('log'); return; }
    if (key === 'b') { openOverlay('shop'); return; }
    if (key === 'h') { openOverlay('help'); return; }
    if (['1', '2', '3', '4'].includes(key)) { selectSpot(SPOTS[Number(key) - 1].id); return; }
    const s = aimStep(key);
    if (s.dDepth !== 0) state.aimDepth = Math.max(0, Math.min(2, state.aimDepth + s.dDepth));
    if (s.dx !== 0) state.keys.add(key);
    if (key === ' ') pressStart(null);
    if (key === 'enter' && state.mode === 'caught') {
      $('catch-card').classList.add('hidden');
      resetCast();
    }
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    state.keys.delete(key);
    if (key === ' ') pressEnd();
  });
  $('play-btn').addEventListener('click', startGame);
  $('help-btn').addEventListener('click', () => { state.screen === 'play' ? openOverlay('help') : ($('title-screen').classList.add('hidden'), $('game-shell').classList.remove('hidden'), state.screen = 'play', startDay(), openOverlay('help')); });
  $('new-btn').addEventListener('click', () => {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    state.day = 1; state.coins = 30; state.owned = []; state.log = {}; state.creel = [];
    state.baitStock = { worm: 5, glow: 0, lure: 0, emberfly: 0 };
    state.totals = { catches: 0, coinsEarned: 0, bestKg: 0, bestSpecies: null };
    startGame();
  });
  $('log-btn').addEventListener('click', () => openOverlay('log'));
  $('shop-btn').addEventListener('click', () => openOverlay('shop'));
  $('pause-btn').addEventListener('click', () => openOverlay('pause'));
  $('mute-btn').addEventListener('click', () => { sfx.setMuted(!sfx.isMuted()); $('mute-btn').textContent = sfx.isMuted() ? 'Sound: off' : 'Sound: on'; });
  $('resume-btn').addEventListener('click', closeOverlay);
  $('endday-btn').addEventListener('click', () => { closeOverlay(); finishDay(); });
  $('nextday-btn').addEventListener('click', nextDay);
  $('summary-shop-btn').addEventListener('click', () => openOverlay('shop'));
  for (const btn of document.querySelectorAll('[data-close]')) btn.addEventListener('click', closeOverlay);
  for (const btn of document.querySelectorAll('[data-depth]')) {
    btn.addEventListener('click', () => { state.aimDepth = Number(btn.dataset.depth); refreshDepthButtons(); });
  }
}

function refreshDepthButtons() {
  for (const btn of document.querySelectorAll('[data-depth]')) {
    btn.classList.toggle('active', Number(btn.dataset.depth) === state.aimDepth);
  }
}

// Deterministic scenes for the entry screenshots. Each one stages real game
// state and lets the normal renderer draw it: a fight, a catch with the log,
// the shop, and a dusk legendary at the falls.
function stageShot() {
  state.screen = 'play';
  $('title-screen').classList.add('hidden');
  $('game-shell').classList.remove('hidden');
  state.day = 1;
  state.dayStats = freshDayStats();
  state.quest = { type: 'earn', target: 200, reward: 40, done: false, paid: false };
  state.dayStats.dayCatches = 7;
  state.dayStats.daySold = 146;
  state.dayStats.dayKg = 11.8;
  state.coins = 214;
  state.owned = ['carbon-rod', 'braided-line', 'lantern-skiff', 'sonar-charm'];
  state.baitStock = { worm: 8, glow: 5, lure: 3, emberfly: 2 };
  state.log = {
    'pebble-perch': { count: 9, bestKg: 0.58 },
    'bramble-carp': { count: 6, bestKg: 2.31 },
    'copper-bream': { count: 4, bestKg: 2.74 },
    'sapphire-koi': { count: 2, bestKg: 2.9 },
    'ember-salmon': { count: 1, bestKg: 3.42 },
    'thistle-pike': { count: 3, bestKg: 3.1 },
  };
  state.creel = [
    { species: 'copper-bream', kg: 1.9, value: 38 },
    { species: 'bramble-carp', kg: 2.1, value: 26 },
    { species: 'sapphire-koi', kg: 2.4, value: 96 },
  ];
  state.dayStats.bestCatch = { species: 'sapphire-koi', kg: 2.4, value: 96 };
  spawnShadows();
  if (SHOT === 'fight') {
    state.clock = 205;
    state.spot = 'lilyglass';
    state.weather = 'clear';
    state.hookedSpecies = speciesById('sapphire-koi');
    state.hookedSize = 1.15;
    state.fight = { distance: 26, tension: 63, slack: 0, surge: false, surgeTimer: 2, surgeLeft: 0, stamina: 0.6 };
    state.bobber = { x: aimToX(0.62), y: depthY(1), depth: 1, landed: true, frac: 0.62 };
    state.mode = 'fight';
    $('fight-panel').classList.remove('hidden');
    $('fight-name').textContent = 'Sapphire Koi — Rare';
    burst(state.bobber.x, WATER_Y + 6, '#F2F8FB', 10, 80);
  } else if (SHOT === 'catchlog') {
    state.clock = 150;
    state.spot = 'lilyglass';
    state.lastCatch = { species: speciesById('ember-salmon'), kg: 3.42, value: 128, isNewBest: true, isNewSpecies: false };
    state.dayStats.dayCatches = 8;
    state.bobber = { x: aimToX(0.55), y: depthY(1), depth: 1, landed: true, frac: 0.55 };
    state.mode = 'caught';
    showCatchCard();
    openOverlay('log');
  } else if (SHOT === 'shop') {
    state.clock = 120;
    state.spot = 'reedshore';
    state.mode = 'aim';
    openOverlay('shop');
  } else if (SHOT === 'dusk') {
    state.clock = 262;
    state.spot = 'lantern';
    state.weather = 'rain';
    state.lastCatch = { species: speciesById('old-ember'), kg: 19.6, value: 640, isNewBest: true, isNewSpecies: true };
    state.dayStats.dayCatches = 9;
    state.dayStats.daySold = 320;
    state.quest.paid = true;
    state.bobber = { x: aimToX(0.7), y: depthY(2), depth: 2, landed: true, frac: 0.7 };
    state.mode = 'caught';
    showCatchCard();
    burst(state.bobber.x, WATER_Y + 6, '#F59E0B', 22, 150);
  }
  refreshPanels();
  refreshDepthButtons();
  updatePrompt();
  updateHud();
}

function boot() {
  const hadSave = load();
  state.dayStats = freshDayStats();
  state.quest = rollQuest(rng);
  $('counts-line').textContent = `${COUNTS.species} species · ${COUNTS.spots} spots · ${COUNTS.upgrades} upgrades · ${COUNTS.baits} baits · ${COUNTS.weathers} weathers · ${COUNTS.phases} times of day`;
  $('play-btn').textContent = hadSave ? `Continue Day ${state.day}` : 'Start fishing';
  bindInput();
  refreshPanels();
  refreshDepthButtons();
  spawnShadows();
  window.__embermere = state;
  if (SHOT) stageShot();
  requestAnimationFrame(frame);
}

boot();
