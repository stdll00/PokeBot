const {Dex} = require('@pkmn/sim');
// Per-battle bit masks keep the paired comparisons and the event audit small.
const flags = ['win','other','boom','double','revive','song','perish','hit','multi','twice',
  'ability','policy','link','engaged','convert','friendlyKO','repeatBoost','crit','boostAttack',
  'button','tag','gift','super','triggerKO','enemy','copy','instruct','chain','last','pass','resist'];
const flag = Object.fromEntries(flags.map((k,i)=>[k,2**i]));
const activated = new Set(['Stamina','Water Compaction','Wind Rider','Well-Baked Body','Steam Engine',
  'Weak Armor','Rattled','Justified','Sap Sipper','Storm Drain','Motor Drive','Berserk','Anger Shell',
  'Lightning Rod','Flash Fire','Electromorphosis','Thermal Exchange','Speed Boost','Defiant','Competitive']);
const key = name=>Dex.species.get(name).baseSpecies;
function measure({log,winner},plan) {
  const name = Dex.moves.get(plan.trigger).name;
  const a = 'p1a: ' + key(plan.team[0].species), b = 'p1b: ' + key(plan.team[1].species);
  let bits = winner === 'Blue' ? flag.win : winner === 'Red' ? 0 : flag.other;
  let turn = 0, user, move, side, trigger, attacking, linked = false, explosion = false;
  let hits = 0, booms = 0;
  const interactions = new Set(), procs = new Set();
  for (const line of log) {
    const [,event,who='',what='',arg=''] = line.split('|');
    if (event === 'turn') turn = Number(who);
    if (event === 'switch' && who.startsWith('p1b')) linked = false;
    if (turn===1 && event==='switch' && who.startsWith('p1') && what.startsWith('Gothitelle,')) bits |= flag.tag;
    if (event==='-activate' && what==='ability: Symbiosis' && who===a && line.includes('[of] '+b)) bits |= flag.gift;
    if (event==='-copyboost' && who.startsWith('p1') && line.includes('Costar') && linked) bits |= flag.copy;
    if (event==='-singleturn' && what==='move: Instruct' && who===b && line.includes('[of] '+a)) bits |= flag.instruct;
    if (['turn','switch','upkeep','cant','drag'].includes(event)) trigger = attacking = explosion = false;
    if (event === 'move') {
      user = who;
      move = what;
      side = user.slice(0,2);
      trigger = (user === a || (plan.team[0].ability === 'Illusion' && user.startsWith('p1a: '))) && move === name;
      attacking = user === b && linked;
      explosion = side === 'p1' && move === 'Explosion';
      if (attacking && Dex.moves.get(move).category !== 'Status') bits |= flag.boostAttack;
    }
    if (event === '-heal' && who.startsWith('p1') && line.includes('Revival Blessing')) bits |= flag.revive | flag.link;
    if (event === '-start' && who.startsWith('p2')) {
      if (what === 'perish3' && move === 'Perish Song' && side === 'p1') bits |= flag.song;
      if (what === 'perish0' && bits & flag.song) bits |= flag.perish;
    }
    if (event === '-damage' && !arg && who.startsWith('p2')) {
      if (explosion) { booms++; explosion = false; }
      if (booms && side==='p1' && move==='Last Respects') bits |= flag.last;
      if (trigger) bits |= flag.enemy;
      if (what === '0 fnt' && attacking) bits |= flag.convert;
      if (what === '0 fnt' && trigger) bits |= flag.triggerKO;
    }
    if (!trigger || who !== b) continue;
    if (event === '-supereffective') bits |= flag.super;
    if (event === '-crit') bits |= flag.crit;
    if (event === '-damage' && !arg) {
      hits++;
      interactions.add(turn);
      if (what === '0 fnt') bits |= flag.friendlyKO;
    }
    if (event==='-enditem' && what==='Eject Button' && !arg) bits |= flag.button | flag.link;
    const ability = (event === '-ability' && activated.has(what)) ||
      (event === '-start' && what === 'Charge' && line.includes('[from] ability:')) ||
      (event === '-setboost' && line.includes('ability: Anger Point'));
    const policy = event === '-enditem' && what === 'Weakness Policy' && !arg;
    if (ability || policy) {
      procs.add(turn);
      interactions.add(turn);
      bits |= flag.link | (ability ? flag.ability : flag.policy);
      linked = true;
    }
  }
  if (plan.family==='eject' && (bits & flag.tag) && (bits & flag.song) && (bits & flag.button)) bits |= flag.chain;
  if (plan.family==='gift' && (bits & flag.gift) && (bits & flag.policy)) bits |= flag.chain;
  if (plan.family==='costar' && (bits & flag.copy)) bits |= flag.chain;
  if (plan.family==='last' && (bits & flag.last)) bits |= flag.chain;
  if (hits) bits |= flag.hit;
  if (hits >= 2) bits |= flag.multi;
  if (interactions.size >= 2) bits |= flag.twice;
  if (procs.size >= 2) bits |= flag.repeatBoost;
  if (booms) bits |= flag.boom;
  if (booms >= 2) bits |= flag.double;
  if (bits & (flag.boom | flag.link | flag.hit | flag.song)) bits |= flag.engaged;
  return bits;
}
module.exports = {flags,flag,measure};
