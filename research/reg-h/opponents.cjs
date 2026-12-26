// Selected fours and scripted first-turn commands. Targets 1/2 refer to the opposing slots.
const sets = {
  cat: 'Incineroar|Safety Goggles|Intimidate|Adamant|252 252 0 0 4 0|Fake Out,Knock Off,Flare Blitz,Parting Shot',
  coin: 'Gholdengo|Metal Coat|Good as Gold|Modest|4 0 0 252 0 252|Make It Rain,Shadow Ball,Protect,Nasty Plot',
  kite: 'Dragonite|Loaded Dice|Multiscale|Adamant|4 252 0 0 0 252|Scale Shot,Haze,Extreme Speed,Protect',
  drum: 'Rillaboom|Assault Vest|Grassy Surge|Adamant|252 76 4 0 124 52|Fake Out,Wood Hammer,Grassy Glide,High Horsepower',
  king: 'Kingambit|Black Glasses|Defiant|Adamant|252 252 0 0 4 0|Kowtow Cleave,Sucker Punch,Iron Head,Protect',
  mushroom: 'Amoonguss|Sitrus Berry|Regenerator|Bold|244 0 156 0 108 0|Rage Powder,Spore,Pollen Puff,Protect',
  moon: 'Ursaluna-Bloodmoon|Life Orb|Mind\'s Eye|Modest|4 0 0 252 0 252|Hyper Voice,Earth Power,Blood Moon,Protect',
  maid: 'Indeedee-F|Psychic Seed|Psychic Surge|Relaxed|252 0 252 0 4 0|Follow Me,Trick Room,Helping Hand,Psychic',
  hat: 'Hatterene|Life Orb|Magic Bounce|Quiet|252 0 0 252 4 0|Trick Room,Expanding Force,Dazzling Gleam,Protect',
  sun: 'Torkoal|Charcoal|Drought|Quiet|252 0 0 252 4 0|Eruption,Weather Ball,Earth Power,Protect',
  bear: 'Ursaluna|Flame Orb|Guts|Brave|252 252 0 0 4 0|Headlong Rush,Facade,Earthquake,Protect',
  rain: 'Pelipper|Focus Sash|Drizzle|Timid|4 0 0 252 0 252|Tailwind,Wide Guard,Hurricane,Weather Ball',
  bridge: 'Archaludon|Assault Vest|Stamina|Modest|252 0 4 252 0 0|Electro Shot,Body Press,Flash Cannon,Draco Meteor',
  fish: 'Basculegion|Choice Band|Swift Swim|Adamant|0 252 4 0 0 252|Wave Crash,Last Respects,Aqua Jet,Flip Turn',
  hawk: 'Talonflame|Covert Cloak|Gale Wings|Jolly|4 252 0 0 0 252|Tailwind,Will-O-Wisp,Brave Bird,Flare Blitz',
  shark: 'Garchomp|Life Orb|Rough Skin|Jolly|4 252 0 0 0 252|Earthquake,Stomping Tantrum,Dragon Claw,Protect',
  claw: 'Sneasler|Grassy Seed|Unburden|Jolly|4 252 0 0 0 252|Close Combat,Dire Claw,Throat Chop,Protect',
};

function opponent(key) {
  const [species, item, ability, nature, stats, moves] = sets[key].split('|');
  const evs = Object.fromEntries(['hp','atk','def','spa','spd','spe'].map((k,i) => [k, +stats.split(' ')[i]]));
  const ivs = {hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31};
  if (['Relaxed','Quiet','Brave'].includes(nature)) ivs.spe = 0;
  if (['Modest','Quiet','Bold','Timid','Relaxed'].includes(nature)) ivs.atk = 0;
  return {species, name: species, level: 50, item, ability, nature, evs, ivs, moves: moves.split(',')};
}

// Last three columns specify Annihilape, Archaludon, and the rain variant's target.
const boards = [
  ['attack', 'shark coin cat drum', 'stompingtantrum 2, makeitrain', 'ragefist 2', 'bodypress 1', 2],
  ['protect', 'shark coin cat drum', 'stompingtantrum 2, protect', 'ragefist 2', 'bodypress 1', 2],
  ['voice', 'moon coin cat kite', 'hypervoice, makeitrain', 'ragefist 2', 'bodypress 1', 1],
  ['fake1', 'cat coin drum kite', 'fakeout 1, makeitrain', 'ragefist 2', 'bodypress 1', 1],
  ['fake2', 'cat coin drum kite', 'fakeout 2, makeitrain', 'ragefist 2', 'bodypress 1', 1],
  ['dark', 'drum king claw kite', 'fakeout 1, kowtowcleave 2', 'drainpunch 2', 'bodypress 2', 2],
  ['powder', 'mushroom moon cat coin', 'ragepowder, hypervoice', 'drainpunch 2', 'bodypress 2', 2],
  ['redirect', 'maid hat sun bear', 'followme, trickroom', 'ragefist 2', 'flashcannon 2', 2],
  ['rain', 'rain bridge fish cat', 'tailwind, electroshot 2', 'ragefist 2', 'bodypress 2', 1],
  ['guard', 'rain bridge fish cat', 'wideguard, electroshot 2', 'ragefist 2', 'bodypress 2', 1],
  ['wind', 'hawk shark coin king', 'tailwind, earthquake', 'ragefist 2', 'bodypress 2', 1],
  ['rush', 'drum claw king kite', 'woodhammer 2, closecombat 1', 'ragefist 2', 'bodypress 1', 2],
  ['haze', 'kite coin cat drum', 'haze, makeitrain', 'ragefist 2', 'bodypress 1', 1],
];
const scenarios = boards.map(([id, names, actions, ape, bridge, zap]) => ({
  id, team: names.split(' ').map(opponent), moves: actions.split(', '), ape, bridge, zap,
}));
// Stress cases are paired with existing boards and kept out of the primary mean.
for (const [base, slot, teraType] of [['fake1',0,'Ghost'], ['voice',0,'Ghost'],
                                      ['rain',1,'Ghost'], ['attack',0,'Steel']]) {
  const variant = structuredClone(scenarios.find(s => s.id === base));
  variant.id = base + '-' + teraType.toLowerCase();
  variant.team[slot].teraType = teraType;
  variant.moves[slot] += ' terastallize';
  scenarios.push(variant);
}
module.exports = scenarios;
