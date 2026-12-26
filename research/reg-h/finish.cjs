// A symmetric, greedy bot to estimate how the scripted openings play out.
// These estimates only rank attacks. The simulator resolves every action and roll.
const {Dex} = require('@pkmn/sim');

function rank(actor, foe, move, spread) {
  const field = actor.battle.field;
  const rain = field.isWeather('raindance');
  const sun = field.isWeather('sunnyday');
  const psy = field.isTerrain('psychicterrain');
  let {type, basePower: power, priority} = move;
  switch (move.id) {
    case 'weatherball':
      if (rain || sun) { type = rain ? 'Water' : 'Fire'; power = 100; }
      break;
    case 'expandingforce': if (psy) power *= 1.5; break;
    case 'electroshot': power *= rain ? 1.5 : 0.6; break;
    case 'beatup': power = 13 * actor.side.pokemonLeft; break;
    case 'ragefist': power = Math.min(350, 50 * (1 + actor.timesAttacked)); break;
    case 'lastrespects': power = 50 * (1 + 4 - actor.side.pokemonLeft); break;
    case 'scaleshot': power *= 4.5; break;
    case 'facade': if (actor.status) power *= 2; break;
    case 'eruption': power *= actor.hp / actor.maxhp; break;
    case 'fakeout': if (actor.activeMoveActions) return 0; break;
    case 'grassyglide': if (field.isTerrain('grassyterrain')) priority++; break;
    case 'bloodmoon': if (actor.lastMove?.id === move.id) return 0; break;
  }
  if (psy && priority > 0 && foe.isGrounded()) return 0;
  if (!Dex.getImmunity(type, foe) && !(type === 'Normal' && actor.hasAbility('mindseye'))) return 0;
  const physical = move.category === 'Physical';
  // Flash Fire requires a move context, which getStat() does not supply.
  const flashFire = !!actor.volatiles.flashfire;
  const atk = actor.getStat(move.overrideOffensiveStat || (physical ? 'atk' : 'spa'), false, flashFire);
  const def = foe.getStat(physical ? 'def' : 'spd');
  const stab = actor.species.types.includes(type) ? (actor.terastallized === type ? 2 : 1.5) : 1;
  let d = (0.44 * power * atk / def + 2) * stab * 0.925 * 2 ** Dex.getEffectiveness(type, foe);
  if (flashFire && type === 'Fire') d *= 1.5;
  if (spread) d *= 0.75;
  if (rain || sun) {
    if (type === 'Water') d *= rain ? 1.5 : 0.5;
    if (type === 'Fire') d *= sun ? 1.5 : 0.5;
  }
  if (type === 'Psychic' && psy) d *= 1.3;
  if (type === 'Grass' && field.isTerrain('grassyterrain')) d *= 1.3;
  if (foe.hp === foe.maxhp && foe.hasAbility('multiscale')) d *= 0.5;
  if (foe.allies().some(x => x.hasAbility('friendguard'))) d *= 0.75;
  if (actor.hasItem('lifeorb')) d *= 1.3;
  const hit = move.accuracy === true || (rain && move.id === 'hurricane') ? 1 : move.accuracy / 100;
  return hit * (Math.min(d, foe.hp) / foe.maxhp + (d >= foe.hp ? (priority > 0 ? 1.2 : 0.8) : 0));
}

function act(side, i, exclude) {
  const user = side.active[i];
  if (!user?.hp) return 'pass';
  const usable = side.activeRequest.active[i].moves.filter(m => !m.disabled);
  const mate = side.active[1-i];
  const foes = side.foe.active.filter(p => p?.hp);
  if (mate?.hp && user.species.id === 'maushold' && mate.species.id !== 'indeedeef' && usable.some(m=>m.id === 'followme')) {
    return 'move followme';
  }
  if (mate?.hp && user.species.id === 'indeedeef' && usable.some(m=>m.id === 'helpinghand') &&
      (mate.species.id === 'armarouge' || foes.every(p => p.hasType('Dark')))) {
    return 'move helpinghand -' + (2-i);
  }
  let best = -1, choice;
  for (const option of usable) {
    const move = Dex.moves.get(option.id);
    if (move.category === 'Status' || exclude?.has(move.id)) continue;
    const both = ['allAdjacentFoes','allAdjacent'].includes(option.target) ||
      (move.id === 'expandingforce' && user.battle.field.isTerrain('psychicterrain'));
    // On a forced second turn (Electro Shot), Showdown defaults missing target to normal.
    const targeted = user.battle.actions.targetTypeChoices(option.target || 'normal');
    for (const foe of foes) {
      const targets = both ? foes : [foe];
      let score = targets.reduce((s,p)=>s + rank(user,p,move,both && foes.length > 1),0);
      if (option.target === 'allAdjacent' && mate?.hp) score -= rank(user,mate,move,true);
      if (score > best) {
        best = score;
        choice = 'move ' + move.id + (targeted ? ' ' + (foe.position + 1) : '');
      }
    }
  }
  return choice || 'default';
}

module.exports = function finish(b, choose, coverSecondTurn) {
  while (!b.ended && b.turn <= 24) {
    if (b.requestState === 'switch') {
      b.makeChoices();
    } else {
      const commands = b.sides.map(s => [act(s,0),act(s,1)].join(', '));
      if (coverSecondTurn && b.turn === 2 && b.p1.active[0]?.species.id === 'indeedeef' &&
          b.p1.active[1]?.species.id === 'armarouge') {
        commands[0] = 'move followme, ' + act(b.p1,1);
      }
      b.sides.forEach((s,i) => choose(b, s, commands[i]));
    }
  }
  return b.winner || 'other';
};
module.exports.act = act;
