// Embermere simulation: pure fishing logic with no DOM and no canvas, so the
// browser game and the Node tests run the exact same rules. The browser owns
// pixels and keys; this file owns what the fish do.

import { SPECIES, SPOTS, BAITS, UPGRADES, PHASES, WEATHERS, QUEST_TYPES, RARITIES, speciesById, spotById, baitById } from './data.js';

export const DAY_SECONDS = 360;
export const PHASE_SECONDS = DAY_SECONDS / PHASES.length;
export const DEPTHS = ['Shallow', 'Mid', 'Deep'];
export const RARITY_RANK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function rng() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function gearFromUpgrades(owned) {
  const gear = {
    castRange: 1, tensionLimit: 100, reelSpeed: 1, rareBonus: 0,
    baitDiscount: 0, rainProof: false, sonar: false, slackGrace: 1, valueBonus: 1,
  };
  for (const id of owned) {
    const up = UPGRADES.find((u) => u.id === id);
    if (!up) continue;
    const a = up.apply;
    if (a.castRange) gear.castRange *= a.castRange;
    if (a.tensionLimit) gear.tensionLimit += a.tensionLimit;
    if (a.reelSpeed) gear.reelSpeed *= a.reelSpeed;
    if (a.rareBonus) gear.rareBonus += a.rareBonus;
    if (a.baitDiscount) gear.baitDiscount += a.baitDiscount;
    if (a.rainProof) gear.rainProof = true;
    if (a.sonar) gear.sonar = true;
    if (a.slackGrace) gear.slackGrace *= a.slackGrace;
    if (a.valueBonus) gear.valueBonus *= a.valueBonus;
  }
  return gear;
}

export function spotUnlocked(spotId, owned) {
  const spot = spotById(spotId);
  return !spot.lockedBy || owned.includes(spot.lockedBy);
}

export function legendaryConditionMet(species, ctx) {
  if (species.id === 'gilded-moonfish') return ctx.phase === 'night' && ctx.bait === 'glow';
  if (species.id === 'stormfather') return ctx.spot === 'deepmere' && ctx.weather === 'rain' && ctx.depth === 2;
  if (species.id === 'old-ember') return ctx.spot === 'lantern' && ctx.phase === 'dusk' && ctx.bait === 'emberfly';
  return true;
}

// The pool of species that can bite in this context, each with its weight.
// ctx: { spot, phase, weather, depth, bait, gear, nearShadow }
export function speciesPool(ctx) {
  const spot = spotById(ctx.spot);
  const pool = [];
  for (const sp of SPECIES) {
    if (!sp.spots.includes(ctx.spot)) continue;
    const depthGap = Math.abs(sp.depth - ctx.depth);
    if (depthGap > 1) continue;
    if (sp.rarity === 'legendary' && !legendaryConditionMet(sp, ctx)) continue;
    let w = RARITIES.find((r) => r.id === sp.rarity).weight;
    w *= depthGap === 0 ? 1.6 : 0.55;
    w *= sp.phases.includes(ctx.phase) ? 1.5 : 0.35;
    if (sp.rarity !== 'common') {
      const rareLift = 1 + spot.rareBonus * 6 + ctx.gear.rareBonus * 6 + (baitById(ctx.bait)?.rare || 0) * 6;
      w *= rareLift;
    }
    if (ctx.nearShadow && ctx.nearShadow.species === sp.id) w *= 7;
    pool.push({ species: sp, weight: w });
  }
  return pool;
}

export function pickSpecies(ctx, rng) {
  const pool = speciesPool(ctx);
  const total = pool.reduce((sum, p) => sum + p.weight, 0);
  let roll = rng() * total;
  for (const p of pool) {
    roll -= p.weight;
    if (roll <= 0) return p.species;
  }
  return pool[pool.length - 1].species;
}

export function rollWeight(species, rng) {
  const [lo, hi] = species.kg;
  const t = Math.pow(rng(), 1.4);
  return Math.round((lo + (hi - lo) * t) * 100) / 100;
}

export function catchValue(species, kg, gear) {
  const sizeBonus = 1 + Math.min(1.2, kg / species.kg[1]);
  return Math.max(1, Math.round(kg * species.coins * sizeBonus * gear.valueBonus));
}

// Seconds until the real bite, after any nibble telegraphs. Reading shadows
// and fishing the right depth and hour all shorten the wait.
export function biteDelay(ctx, rng) {
  const phase = PHASES.find((p) => p.id === ctx.phase);
  const weather = WEATHERS.find((w) => w.id === ctx.weather);
  const bait = baitById(ctx.bait);
  let speed = phase.bite * bait.bite;
  speed *= ctx.weather === 'rain' && ctx.gear.rainProof ? 1.25 : weather.bite;
  if (ctx.nearShadow) speed *= 1.9;
  if (ctx.depthMatch) speed *= 1.25;
  const base = 3.2 + rng() * 5.5;
  return Math.max(0.9, base / speed);
}

// One fight tick. fight: { distance, tension, slack, surge, warning,
// surgeTimer, stamina }. input: { reeling } — true while the player holds
// reel. Returns an event: 'fighting' | 'caught' | 'snapped' | 'escaped' |
// 'surge-warn' | 'surge-start' | 'surge-end'. Every surge is telegraphed
// 0.45 s ahead ('surge-warn', the fish tenses and shakes) so landing a fish
// is about reading the fight, not mashing through it.
export function stepFight(fight, species, gear, reeling, dt, rng) {
  const strength = species.strength;
  fight.surgeTimer -= dt;
  let event = 'fighting';
  if (!fight.surge && !fight.warning && fight.surgeTimer <= 0) {
    fight.warning = true;
    fight.warnLeft = 0.45;
    event = 'surge-warn';
  } else if (fight.warning) {
    fight.warnLeft -= dt;
    if (fight.warnLeft <= 0) {
      fight.warning = false;
      fight.surge = true;
      fight.surgeLeft = 0.9 + rng() * 0.9;
      event = 'surge-start';
    }
  } else if (fight.surge) {
    fight.surgeLeft -= dt;
    if (fight.surgeLeft <= 0) {
      fight.surge = false;
      fight.surgeTimer = Math.max(1.1, 3.4 - strength * 0.22) * (0.7 + rng() * 0.7);
      event = 'surge-end';
    }
  }
  const pull = 6 + strength * 2.1 + (fight.surge ? 26 + strength * 2.4 : 0) + (fight.warning ? 5 : 0);
  if (reeling) {
    fight.tension += (pull + 14) * dt;
    const inSafe = fight.tension >= 22 && fight.tension <= 78;
    const gain = (inSafe ? 9.5 : 4.2) * gear.reelSpeed * (fight.surge ? 0.35 : 1);
    fight.distance -= gain * dt;
    fight.stamina -= dt * (0.05 + strength * 0.004);
  } else {
    fight.tension -= (30 + strength * 1.2) * dt;
    fight.distance += (fight.surge ? 3.2 : 1.1) * dt;
    fight.stamina = Math.min(1, fight.stamina + dt * 0.02);
  }
  fight.tension = Math.max(0, fight.tension);
  if (fight.tension < 9) fight.slack += dt / gear.slackGrace;
  else fight.slack = Math.max(0, fight.slack - dt * 2);
  if (fight.tension >= gear.tensionLimit) return 'snapped';
  if (fight.slack >= 2.6) return 'escaped';
  if (fight.distance <= 0) return 'caught';
  fight.distance = Math.min(100, fight.distance);
  return event;
}

export function newFight(species, castDistance, rng) {
  return {
    distance: Math.min(96, 34 + castDistance * 0.55),
    tension: 18,
    slack: 0,
    surge: false,
    warning: false,
    warnLeft: 0,
    surgeTimer: 1.6 + rng() * 1.6,
    surgeLeft: 0,
    stamina: 1,
  };
}

// Fish shadows the player can read before casting. Each shadow is a real
// species swimming at a depth; landing near one makes that species likely.
export function makeShadows(ctx, rng, count = 5) {
  const shadows = [];
  for (let i = 0; i < count; i++) {
    const depth = Math.floor(rng() * 3);
    const sp = pickSpecies({ ...ctx, depth, nearShadow: null }, rng);
    shadows.push({
      species: sp.id,
      depth,
      x: 0.3 + rng() * 0.62,
      dir: rng() < 0.5 ? -1 : 1,
      speed: 0.012 + rng() * 0.02,
      wobble: rng() * Math.PI * 2,
      size: 0.6 + (sp.kg[1] / 28) * 1.1 + rng() * 0.25,
    });
  }
  return shadows;
}

export function stepShadows(shadows, dt) {
  for (const s of shadows) {
    s.x += s.dir * s.speed * dt;
    s.wobble += dt * 2.2;
    if (s.x < 0.24) { s.x = 0.24; s.dir = 1; }
    if (s.x > 0.97) { s.x = 0.97; s.dir = -1; }
  }
}

export function shadowNear(shadows, x, depth) {
  let best = null;
  let bestDist = 0.09;
  for (const s of shadows) {
    if (s.depth !== depth) continue;
    const d = Math.abs(s.x - x);
    if (d < bestDist) { bestDist = d; best = s; }
  }
  return best;
}

export function rollQuest(rng) {
  const type = QUEST_TYPES[Math.floor(rng() * QUEST_TYPES.length)];
  const made = type.make(rng);
  return { type: type.id, ...made, done: false, paid: false };
}

export function questProgress(quest, dayStats) {
  const type = QUEST_TYPES.find((q) => q.id === quest.type);
  const value = type.progress(quest, dayStats);
  return { value, target: quest.target, done: value >= quest.target, text: type.text(quest) };
}

export function phaseAt(daySeconds) {
  const idx = Math.min(PHASES.length - 1, Math.floor(daySeconds / PHASE_SECONDS));
  return PHASES[idx].id;
}

export function rollWeather(rng) {
  const roll = rng();
  if (roll < 0.55) return 'clear';
  if (roll < 0.8) return 'rain';
  return 'wind';
}

// Screen-relative aim mapping. The canvas projection is plain screen space:
// x grows right, y grows down, and depth bands stack downward on screen.
// aimStep derives each key's screen direction from that projection, so W is
// up-screen and A is left-screen at every moment. The Node tests assert it.
export const PROJECTION = { xRight: 1, yDown: 1 };
export function aimStep(key) {
  const k = key.toLowerCase();
  if (k === 'a' || k === 'arrowleft') return { dx: -PROJECTION.xRight, dy: 0, dDepth: 0 };
  if (k === 'd' || k === 'arrowright') return { dx: PROJECTION.xRight, dy: 0, dDepth: 0 };
  if (k === 'w' || k === 'arrowup') return { dx: 0, dy: -PROJECTION.yDown, dDepth: -1 };
  if (k === 's' || k === 'arrowdown') return { dx: 0, dy: PROJECTION.yDown, dDepth: 1 };
  return { dx: 0, dy: 0, dDepth: 0 };
}

// A scripted full-day simulation with a fair player policy: aim at the
// nearest shadow, hook inside the window, reel in the safe zone and ease
// off during surges. Tests use it to prove catches are reachable, snaps
// happen but stay fair, and no phase soft-locks.
export function simulateDay(seed, opts = {}) {
  const rng = makeRng(seed);
  const gear = gearFromUpgrades(opts.upgrades || []);
  const result = { casts: 0, bites: 0, caught: 0, snapped: 0, escaped: 0, missed: 0, coins: 0, kg: 0, speciesSeen: new Set(), stuck: 0 };
  const spot = opts.spot || 'lilyglass';
  const bait = opts.bait || 'worm';
  let clock = 0;
  while (clock < DAY_SECONDS) {
    const phase = phaseAt(clock);
    const weather = opts.weather || 'clear';
    const shadows = makeShadows({ spot, phase, weather, bait, gear }, rng, 5);
    const target = shadows[Math.floor(rng() * shadows.length)];
    const ctx = { spot, phase, weather, depth: target.depth, bait, gear, nearShadow: target, depthMatch: true };
    clock += biteDelay(ctx, rng);
    result.casts++;
    if (rng() < 0.08) { result.missed++; clock += 1.5; continue; }
    result.bites++;
    const species = pickSpecies(ctx, rng);
    const fight = newFight(species, 60, rng);
    let outcome = 'fighting';
    let guard = 0;
    while (outcome === 'fighting' || outcome.startsWith('surge')) {
      const reeling = !fight.surge && !fight.warning && fight.tension < 72;
      outcome = stepFight(fight, species, gear, reeling, 1 / 30, rng);
      clock += 1 / 30;
      if (++guard > 30 * 90) { result.stuck++; break; }
    }
    if (outcome === 'caught') {
      const kg = rollWeight(species, rng);
      result.caught++;
      result.kg += kg;
      result.coins += catchValue(species, kg, gear);
      result.speciesSeen.add(species.id);
    } else if (outcome === 'snapped') result.snapped++;
    else if (outcome === 'escaped') result.escaped++;
    clock += 2;
  }
  result.speciesSeen = [...result.speciesSeen];
  return result;
}

export { SPECIES, SPOTS, BAITS, speciesById };
