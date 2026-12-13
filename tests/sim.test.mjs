// Embermere headless tests. Run: node tests/sim.test.mjs
// They play whole simulated days through the same sim.js the browser uses,
// check the fight is fair, check the aim keys point where the screen says,
// and check the catch/day transitions fire from the action that ends them.

import { readFileSync } from 'node:fs';
import { SPECIES, SPOTS, BAITS, UPGRADES, WEATHERS, PHASES, QUEST_TYPES, COUNTS } from '../game/src/data.js';
import {
  makeRng, gearFromUpgrades, speciesPool, pickSpecies, rollWeight, catchValue,
  biteDelay, stepFight, newFight, simulateDay, aimStep, PROJECTION,
  legendaryConditionMet, rollQuest, questProgress, spotUnlocked,
} from '../game/src/sim.js';

let passed = 0;
let failed = 0;
function check(name, condition, detail = '') {
  if (condition) {
    passed++;
    console.log(`ok - ${name}${detail ? ` (${detail})` : ''}`);
  } else {
    failed++;
    console.log(`FAIL - ${name}${detail ? ` (${detail})` : ''}`);
  }
}

check('counts match the spec', COUNTS.species >= 20 && COUNTS.spots >= 3 && COUNTS.upgrades >= 8 && COUNTS.legendary >= 3,
  `${COUNTS.species} species, ${COUNTS.spots} spots, ${COUNTS.upgrades} upgrades, ${COUNTS.legendary} legendary`);
check('every species has a spot, a phase and a weight range',
  SPECIES.every((s) => s.spots.length > 0 && s.phases.length > 0 && s.kg[1] > s.kg[0]));
check('every spot has fish', SPOTS.every((spot) => SPECIES.some((s) => s.spots.includes(spot.id))));
check('baits, weathers, phases, quests are all present',
  BAITS.length === 5 && WEATHERS.length === 3 && PHASES.length === 4 && QUEST_TYPES.length === 6);
check('lantern falls stays locked without the skiff', !spotUnlocked('lantern', []) && spotUnlocked('lantern', ['lantern-skiff']));

const gear = gearFromUpgrades([]);
check('legendary conditions gate the pool',
  !legendaryConditionMet(SPECIES.find((s) => s.id === 'old-ember'), { spot: 'lantern', phase: 'day', bait: 'emberfly', weather: 'clear', depth: 2 })
  && legendaryConditionMet(SPECIES.find((s) => s.id === 'old-ember'), { spot: 'lantern', phase: 'dusk', bait: 'emberfly', weather: 'clear', depth: 2 })
  && legendaryConditionMet(SPECIES.find((s) => s.id === 'stormfather'), { spot: 'deepmere', phase: 'day', bait: 'crumb', weather: 'rain', depth: 2 })
  && legendaryConditionMet(SPECIES.find((s) => s.id === 'gilded-moonfish'), { spot: 'lilyglass', phase: 'night', bait: 'glow', weather: 'clear', depth: 0 }));

const poolCtx = { spot: 'lilyglass', phase: 'dusk', weather: 'clear', depth: 1, bait: 'worm', gear, nearShadow: null };
check('species pool is never empty at a real spot', speciesPool(poolCtx).length >= 4, `${speciesPool(poolCtx).length} species`);
const rngPick = makeRng(42);
const picks = new Set(Array.from({ length: 60 }, () => pickSpecies(poolCtx, rngPick).id));
check('picking reaches several species', picks.size >= 4, `${picks.size} distinct in 60 picks`);
check('bite delay stays playable', biteDelay(poolCtx, makeRng(7)) > 0.5 && biteDelay(poolCtx, makeRng(7)) < 14);
check('catch value grows with weight and gear',
  catchValue(SPECIES[3], 2.2, gear) > catchValue(SPECIES[3], 0.6, gear)
  && catchValue(SPECIES[3], 2.2, gearFromUpgrades(['golden-hook'])) > catchValue(SPECIES[3], 2.2, gear));

// Fight fairness: a fair player (reel in the safe zone, ease off on surges)
// lands most fish; a player who holds reel through everything snaps lines.
function fightOutcome(policy, seed, speciesId) {
  const rng = makeRng(seed);
  const species = SPECIES.find((s) => s.id === speciesId);
  const fight = newFight(species, 60, rng);
  let outcome = 'fighting';
  let guard = 0;
  while (outcome === 'fighting' || outcome.startsWith('surge')) {
    outcome = stepFight(fight, species, gear, policy(fight), 1 / 30, rng);
    if (++guard > 30 * 120) return 'stuck';
  }
  return outcome;
}
const fair = (f) => !f.surge && !f.warning && f.tension < 72;
const mash = () => true;
const idle = () => false;
let fairCaught = 0;
let mashSnapped = 0;
let idleEscaped = 0;
for (let seed = 1; seed <= 24; seed++) {
  if (fightOutcome(fair, seed, 'thistle-pike') === 'caught') fairCaught++;
  if (fightOutcome(mash, seed, 'obsidian-gar') === 'snapped') mashSnapped++;
  if (fightOutcome(idle, seed, 'pebble-perch') === 'escaped') idleEscaped++;
}
check('fair play lands most fights', fairCaught >= 18, `${fairCaught}/24 caught`);
check('mashing through surges snaps lines', mashSnapped >= 12, `${mashSnapped}/24 snapped`);
check('never reeling lets fish escape on slack', idleEscaped >= 18, `${idleEscaped}/24 escaped`);

// The catch transition: stepFight returning 'caught' is the action that ends
// the fight, and the accounting that follows it must pay out at once.
{
  const rng = makeRng(99);
  const species = SPECIES.find((s) => s.id === 'sapphire-koi');
  const fight = newFight(species, 40, rng);
  let outcome = 'fighting';
  while (outcome === 'fighting' || outcome.startsWith('surge')) {
    outcome = stepFight(fight, species, gear, fair(fight), 1 / 30, rng);
  }
  const kg = rollWeight(species, rng);
  const value = catchValue(species, kg, gear);
  check('a won fight pays weight and coins immediately', outcome === 'caught' && kg > 0 && value > 0,
    `${species.name} ${kg} kg = ${value} coins`);
}

// Whole days: catches are reachable, snaps happen but stay a minority, and
// no cast ever soft-locks.
for (const spot of ['reedshore', 'lilyglass', 'deepmere']) {
  const day = simulateDay(1234, { spot, bait: 'worm' });
  check(`simulated day at ${spot} lands fish`, day.caught >= 6, `${day.caught} caught, ${day.casts} casts`);
  check(`simulated day at ${spot} never soft-locks`, day.stuck === 0);
  check(`simulated day at ${spot} keeps losses fair`, day.snapped + day.escaped <= day.caught,
    `${day.snapped} snapped, ${day.escaped} escaped, ${day.caught} caught`);
}
const richDay = simulateDay(777, { spot: 'lantern', bait: 'emberfly', upgrades: UPGRADES.map((u) => u.id) });
check('a geared day at the falls earns real coins', richDay.coins >= 150, `${richDay.coins} coins, ${richDay.caught} fish`);

// Quests roll and complete through the same progress functions the HUD uses.
{
  const quest = rollQuest(makeRng(5));
  const stats = { dayCatches: 99, daySold: 9999, dayKg: 99, dayBestRarity: 4, daySpecies: {}, cleanStreak: 99 };
  for (const s of SPECIES) stats.daySpecies[s.id] = 1;
  check('a finished quest reads done', questProgress(quest, stats).done === true, quest.type);
}

// Aim keys are screen-relative, derived from the projection: A moves the
// aim left on screen, D right, W up (shallower), S down (deeper).
{
  const a = aimStep('a');
  const d = aimStep('d');
  const w = aimStep('w');
  const s = aimStep('s');
  check('A aims left-screen', a.dx === -PROJECTION.xRight && a.dx < 0);
  check('D aims right-screen', d.dx === PROJECTION.xRight && d.dx > 0);
  check('W aims up-screen to shallower water', w.dy === -PROJECTION.yDown && w.dDepth === -1);
  check('S aims down-screen to deeper water', s.dy === PROJECTION.yDown && s.dDepth === 1);
  check('arrow keys match WASD', aimStep('arrowleft').dx === a.dx && aimStep('arrowup').dDepth === w.dDepth);
}

// Source-level transition checks: the catch card and the day summary are
// shown by the handlers that end the catch and the day, not left to a
// later loop tick (the maze freeze this guards against).
{
  const game = readFileSync(new URL('../game/src/game.js', import.meta.url), 'utf8');
  check('fight outcome calls finishCatch directly', game.includes("if (outcome === 'caught') finishCatch();"));
  check('finishCatch shows the catch card itself', /function finishCatch\(\)[\s\S]*?showCatchCard\(\);/.test(game));
  check('finishCatch updates creel, log and quest in one handler',
    /function finishCatch\(\)[\s\S]*?state\.log\[species\.id\] = entry;[\s\S]*?state\.creel\.push[\s\S]*?checkQuest\(\);/.test(game));
  check('day end opens the summary itself', /function finishDay\(\)[\s\S]*?openOverlay\('summary'\);/.test(game));
  check('End Day button calls finishDay from input', game.includes("$('endday-btn').addEventListener('click', () => { closeOverlay(); finishDay(); });"));
  check('a missed bite returns to aim (no soft-lock)', /biteWindow <= 0\) \{[\s\S]*?resetCast\(\);/.test(game));
  check('progress saves to localStorage', game.includes('localStorage.setItem(SAVE_KEY'));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed === 0 ? 0 : 1;
