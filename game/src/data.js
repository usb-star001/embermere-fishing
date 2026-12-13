// Embermere data tables: every fish, spot, bait, upgrade, weather and quest the game
// uses. One game loop reads these tables; no fish has its own hand-written function.
// Counts: 24 species, 4 spots, 5 baits, 10 upgrades, 3 weathers, 4 day phases,
// 6 quest types. The README and the in-game help state the same numbers.

export const RARITIES = [
  { id: 'common', label: 'Common', color: '#9FB8C4', weight: 46 },
  { id: 'uncommon', label: 'Uncommon', color: '#22C55E', weight: 27 },
  { id: 'rare', label: 'Rare', color: '#38BDF8', weight: 15 },
  { id: 'epic', label: 'Epic', color: '#A78BFA', weight: 7 },
  { id: 'legendary', label: 'Legendary', color: '#F59E0B', weight: 5 },
];

export const rarityById = (id) => RARITIES.find((r) => r.id === id);

// shape: silhouette family drawn under water (round, long, flat, eel, grand).
// depth: 0 shallow, 1 mid, 2 deep. spots: where it swims. phases: when it bites
// best. strength: how hard it fights, 1 gentle to 10 brutal. kg: weight range.
// coins: base value per kilogram before size and gear bonuses.
export const SPECIES = [
  { id: 'pebble-perch', name: 'Pebble Perch', rarity: 'common', shape: 'round', depth: 0, spots: ['reedshore', 'lilyglass'], phases: ['dawn', 'day', 'dusk', 'night'], strength: 1, kg: [0.1, 0.6], coins: 6, note: 'Bold little perch that nips at anything near the reeds.' },
  { id: 'reed-darter', name: 'Reed Darter', rarity: 'common', shape: 'long', depth: 0, spots: ['reedshore'], phases: ['dawn', 'day'], strength: 1, kg: [0.05, 0.3], coins: 5, note: 'Quick as a thrown needle between the reed stems.' },
  { id: 'silt-loach', name: 'Silt Loach', rarity: 'common', shape: 'eel', depth: 2, spots: ['reedshore', 'deepmere'], phases: ['day', 'dusk'], strength: 2, kg: [0.1, 0.5], coins: 7, note: 'Sleeps in the silt and wakes for worms.' },
  { id: 'bramble-carp', name: 'Bramble Carp', rarity: 'common', shape: 'round', depth: 1, spots: ['reedshore', 'lilyglass', 'deepmere'], phases: ['dawn', 'day', 'dusk', 'night'], strength: 3, kg: [0.5, 2.4], coins: 8, note: 'The lake workhorse. Heavy, honest, everywhere.' },
  { id: 'sunspot-bleak', name: 'Sunspot Bleak', rarity: 'common', shape: 'long', depth: 0, spots: ['lilyglass', 'reedshore'], phases: ['day'], strength: 1, kg: [0.05, 0.25], coins: 5, note: 'Flashes silver when the sun is high.' },
  { id: 'dockside-roach', name: 'Dockside Roach', rarity: 'common', shape: 'round', depth: 1, spots: ['reedshore', 'deepmere'], phases: ['dawn', 'dusk'], strength: 2, kg: [0.2, 0.9], coins: 7, note: 'Lives under the dock and judges your cast.' },
  { id: 'fern-fry', name: 'Fern Fry', rarity: 'common', shape: 'flat', depth: 0, spots: ['lilyglass', 'lantern'], phases: ['dawn', 'day'], strength: 1, kg: [0.05, 0.2], coins: 6, note: 'No bigger than a thumb, green as new leaves.' },
  { id: 'copper-bream', name: 'Copper Bream', rarity: 'uncommon', shape: 'flat', depth: 1, spots: ['lilyglass', 'deepmere'], phases: ['dawn', 'dusk'], strength: 3, kg: [0.6, 2.8], coins: 12, note: 'Copper flanks that glow at first and last light.' },
  { id: 'glass-eel', name: 'Glass Eel', rarity: 'uncommon', shape: 'eel', depth: 2, spots: ['deepmere', 'lantern'], phases: ['dusk', 'night'], strength: 4, kg: [0.3, 1.4], coins: 14, note: 'Nearly clear. You see the shadow before the fish.' },
  { id: 'thistle-pike', name: 'Thistle Pike', rarity: 'uncommon', shape: 'long', depth: 1, spots: ['reedshore', 'lilyglass'], phases: ['day', 'dusk'], strength: 5, kg: [0.8, 3.6], coins: 13, note: 'Ambush hunter with a temper. Watch the surges.' },
  { id: 'amber-trout', name: 'Amber Trout', rarity: 'uncommon', shape: 'long', depth: 1, spots: ['lantern', 'lilyglass'], phases: ['dawn', 'day'], strength: 4, kg: [0.4, 1.8], coins: 15, note: 'Runs the cold water below the falls.' },
  { id: 'velvet-catfish', name: 'Velvet Catfish', rarity: 'uncommon', shape: 'grand', depth: 2, spots: ['deepmere', 'reedshore'], phases: ['night', 'dusk'], strength: 5, kg: [1.2, 5.5], coins: 12, note: 'Slow, strong, and fond of the dark hours.' },
  { id: 'moonlit-chub', name: 'Moonlit Chub', rarity: 'uncommon', shape: 'round', depth: 0, spots: ['lilyglass', 'lantern'], phases: ['night'], strength: 2, kg: [0.3, 1.1], coins: 13, note: 'Feeds only after the moon clears the trees.' },
  { id: 'sapphire-koi', name: 'Sapphire Koi', rarity: 'rare', shape: 'round', depth: 1, spots: ['lilyglass'], phases: ['dawn', 'day', 'dusk'], strength: 4, kg: [0.8, 3.2], coins: 30, note: 'Deep blue scales. Lilyglass Bay keeps them like jewels.' },
  { id: 'storm-barbel', name: 'Storm Barbel', rarity: 'rare', shape: 'grand', depth: 2, spots: ['deepmere'], phases: ['day', 'dusk'], strength: 6, kg: [1.5, 6.0], coins: 28, note: 'Stirs when the wind roughens the channel.' },
  { id: 'ember-salmon', name: 'Ember Salmon', rarity: 'rare', shape: 'long', depth: 1, spots: ['lantern'], phases: ['dawn', 'dusk'], strength: 6, kg: [1.0, 4.2], coins: 32, note: 'Leaps the falls at golden hour, orange as a coal.' },
  { id: 'ghost-sturgeon', name: 'Ghost Sturgeon', rarity: 'rare', shape: 'grand', depth: 2, spots: ['deepmere', 'lantern'], phases: ['night'], strength: 7, kg: [3.0, 11.0], coins: 30, note: 'Pale giant of the deep channel. Patience, then strength.' },
  { id: 'prism-perch', name: 'Prism Perch', rarity: 'rare', shape: 'flat', depth: 0, spots: ['lilyglass', 'reedshore'], phases: ['day'], strength: 3, kg: [0.4, 1.6], coins: 34, note: 'Scales split noon light into small rainbows.' },
  { id: 'aurora-arowana', name: 'Aurora Arowana', rarity: 'epic', shape: 'long', depth: 0, spots: ['lantern', 'lilyglass'], phases: ['dusk', 'night'], strength: 6, kg: [1.2, 4.8], coins: 70, note: 'Ribbons of green fire along its back at dusk.' },
  { id: 'obsidian-gar', name: 'Obsidian Gar', rarity: 'epic', shape: 'long', depth: 1, spots: ['deepmere'], phases: ['dusk', 'night'], strength: 8, kg: [2.0, 8.0], coins: 65, note: 'Black glass with teeth. The fight is the prize.' },
  { id: 'celestial-carp', name: 'Celestial Carp', rarity: 'epic', shape: 'grand', depth: 2, spots: ['lilyglass', 'deepmere'], phases: ['night'], strength: 7, kg: [2.5, 9.5], coins: 75, note: 'Star-flecked and old. It rises on still nights.' },
  { id: 'gilded-moonfish', name: 'Gilded Moonfish', rarity: 'legendary', shape: 'flat', depth: 0, spots: ['lilyglass', 'lantern'], phases: ['night'], strength: 6, kg: [0.9, 3.4], coins: 160, note: 'Solid gold under a full dark sky. Glow Grubs call it up.', condition: 'Night, with Glow Grubs on the hook.' },
  { id: 'stormfather', name: 'Stormfather Sturgeon', rarity: 'legendary', shape: 'grand', depth: 2, spots: ['deepmere'], phases: ['day', 'dusk'], strength: 10, kg: [8.0, 22.0], coins: 150, note: 'The channel shakes when he turns. Rain wakes him.', condition: 'Deepmere Channel in the rain, deep water.' },
  { id: 'old-ember', name: 'Old Ember, the Leviathan', rarity: 'legendary', shape: 'grand', depth: 2, spots: ['lantern'], phases: ['dusk'], strength: 10, kg: [10.0, 28.0], coins: 200, note: 'One shadow under the falls is older than the lake name.', condition: 'Lantern Falls at dusk, with an Ember Fly.' },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);

export const SPOTS = [
  { id: 'reedshore', name: 'Reedshore Dock', tagline: 'Shallow reeds, forgiving fish. Learn the cast here.', depthBias: 0, rareBonus: 0, lockedBy: null },
  { id: 'lilyglass', name: 'Lilyglass Bay', tagline: 'Still water, bright fish. Koi and perch country.', depthBias: 0, rareBonus: 0.04, lockedBy: null },
  { id: 'deepmere', name: 'Deepmere Channel', tagline: 'Cold deep water. Heavy fish, hard fights.', depthBias: 1, rareBonus: 0.07, lockedBy: null },
  { id: 'lantern', name: 'Lantern Falls', tagline: 'Falls, mist and lantern light. The old fish live here.', depthBias: 1, rareBonus: 0.1, lockedBy: 'lantern-skiff' },
];

export const spotById = (id) => SPOTS.find((s) => s.id === id);

// bite: multiplier on bite speed. rare: added chance weight for rare-or-better.
// price: coins for a pack of 5. Crumb Bait never runs out.
export const BAITS = [
  { id: 'crumb', name: 'Crumb Bait', bite: 1.0, rare: 0, price: 0, pack: 0, note: 'Free forever. Honest crumbs, honest fish.' },
  { id: 'worm', name: 'Worm Tin', bite: 1.35, rare: 0.01, price: 12, pack: 5, note: 'Bites come faster. Bottom fish approve.' },
  { id: 'glow', name: 'Glow Grubs', bite: 1.15, rare: 0.05, price: 30, pack: 5, note: 'They shine at night. Rare fish notice.' },
  { id: 'lure', name: 'Silver Lure', bite: 1.1, rare: 0.08, price: 45, pack: 5, note: 'Flash and wobble for hunters and the proud.' },
  { id: 'emberfly', name: 'Ember Fly', bite: 1.05, rare: 0.12, price: 70, pack: 5, note: 'Tied to glow like a coal. Old Ember knows it.' },
];

export const baitById = (id) => BAITS.find((b) => b.id === id);

export const UPGRADES = [
  { id: 'carbon-rod', name: 'Carbon Rod', price: 60, effect: 'Cast 25% farther. Reach the far shadows.', apply: { castRange: 1.25 } },
  { id: 'braided-line', name: 'Braided Line', price: 80, effect: 'Tension limit +20. Big fish snap you less.', apply: { tensionLimit: 20 } },
  { id: 'wide-spool', name: 'Wide Spool Reel', price: 70, effect: 'Reel 20% faster in the safe zone.', apply: { reelSpeed: 1.2 } },
  { id: 'lantern-skiff', name: 'Lantern Skiff', price: 150, effect: 'Unlocks Lantern Falls and its old fish.', apply: { unlockSpot: 'lantern' } },
  { id: 'lucky-charm', name: 'Lucky Charm', price: 90, effect: 'Rare-or-better fish bite 6% more often.', apply: { rareBonus: 0.06 } },
  { id: 'tackle-box', name: 'Tackle Box', price: 50, effect: 'Bait packs cost 25% less, forever.', apply: { baitDiscount: 0.25 } },
  { id: 'rain-coat', name: 'Rain Coat', price: 40, effect: 'Rain no longer slows your bites.', apply: { rainProof: true } },
  { id: 'sonar-charm', name: 'Sonar Charm', price: 110, effect: 'Shadows wear a ring in their rarity color.', apply: { sonar: true } },
  { id: 'big-net', name: 'Big Net', price: 65, effect: 'Slack fish escape half as fast.', apply: { slackGrace: 2 } },
  { id: 'golden-hook', name: 'Golden Hook', price: 120, effect: 'Every catch is worth 15% more.', apply: { valueBonus: 1.15 } },
];

export const upgradeById = (id) => UPGRADES.find((u) => u.id === id);

export const PHASES = [
  { id: 'dawn', label: 'Dawn', skyTop: '#2A4A73', skyGlow: '#F2A65A', water: '#14506B', bite: 1.15 },
  { id: 'day', label: 'Day', skyTop: '#3E7CB1', skyGlow: '#BFE3F2', water: '#177E9E', bite: 1.0 },
  { id: 'dusk', label: 'Dusk', skyTop: '#1B3A5C', skyGlow: '#F59E0B', water: '#0E4D64', bite: 1.2 },
  { id: 'night', label: 'Night', skyTop: '#0B1E33', skyGlow: '#7FD1E8', water: '#0A3A4D', bite: 0.9 },
];

export const WEATHERS = [
  { id: 'clear', label: 'Clear', bite: 1.0, drift: 0, note: 'Calm water. Casts land where you aim.' },
  { id: 'rain', label: 'Rain', bite: 1.25, drift: 0.2, note: 'Rain wakes the fish. Bites come faster.' },
  { id: 'wind', label: 'Wind', bite: 0.95, drift: 1, note: 'Wind pushes your bobber. Aim upwind.' },
];

export const QUEST_TYPES = [
  { id: 'earn', make: (rng) => ({ target: 120 + Math.floor(rng() * 5) * 40, reward: 40 }), text: (q) => `Sell ${q.target} coins of fish today`, progress: (q, s) => s.daySold },
  { id: 'catches', make: (rng) => ({ target: 6 + Math.floor(rng() * 5), reward: 35 }), text: (q) => `Catch ${q.target} fish today`, progress: (q, s) => s.dayCatches },
  { id: 'rare', make: () => ({ target: 1, reward: 60 }), text: () => 'Catch a Rare-or-better fish', progress: (q, s) => s.dayBestRarity >= 2 ? 1 : 0 },
  { id: 'weight', make: (rng) => ({ target: 8 + Math.floor(rng() * 4) * 3, reward: 45 }), text: (q) => `Land ${q.target} kg of fish in total`, progress: (q, s) => Math.floor(s.dayKg) },
  { id: 'species', make: (rng) => ({ species: SPECIES[6 + Math.floor(rng() * 8)].id, target: 1, reward: 55 }), text: (q) => `Catch a ${speciesById(q.species).name}`, progress: (q, s) => s.daySpecies[q.species] ? 1 : 0 },
  { id: 'clean', make: () => ({ target: 4, reward: 50 }), text: () => 'Land 4 fish in a row with no snap or escape', progress: (q, s) => s.cleanStreak },
];

export const COUNTS = {
  species: SPECIES.length,
  spots: SPOTS.length,
  baits: BAITS.length,
  upgrades: UPGRADES.length,
  weathers: WEATHERS.length,
  phases: PHASES.length,
  questTypes: QUEST_TYPES.length,
  legendary: SPECIES.filter((s) => s.rarity === 'legendary').length,
};
