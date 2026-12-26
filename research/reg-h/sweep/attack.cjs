// A stateless ranker for both sides. All damage, speed, targeting and random rolls
// are resolved by Showdown. Scoring a move must never call a random damage roll.
const {Dex} = require('@pkmn/sim');
const hasMove = (s,i,id) => !!s.activeRequest.active[i]?.moves.some(m=>m.id === id && !m.disabled);
const protectedFromPriority = p => p.alliesAndSelf().some(q=>q.hasAbility(['armortail','dazzling','queenlymajesty']));
function stat(p,k,ignore) {
  const stage = ignore ? 0 : p.boosts[k];
  let n = p.storedStats[k] * (stage >= 0 ? 1 + stage/2 : 2/(2-stage));
  if (k === 'def' || k === 'spd') {
    if (p.hasItem('eviolite') && p.species.nfe) n *= 1.5;
    if (k === 'spd' && (p.hasItem('assaultvest') || (p.hasType('Rock') && p.battle.field.isWeather('sandstorm')))) n *= 1.5;
    if (k === 'def' && p.hasType('Ice') && p.battle.field.isWeather('snow')) n *= 1.5;
  } else if (k === 'atk') {
    if (p.hasAbility(['hugepower','purepower'])) n *= 2;
    if (p.status && p.hasAbility('guts')) n *= 1.5;
    if (p.hasItem('choiceband')) n *= 1.5;
  } else if (k === 'spa' && p.hasItem('choicespecs')) n *= 1.5;
  return n;
}
const absorb = {Fire:['flashfire','wellbakedbody'], Water:['dryskin','waterabsorb','stormdrain'],
  Electric:['voltabsorb','lightningrod','motordrive'], Grass:['sapsipper'], Ground:['eartheater']};
function rank(p,t,m,spread,tera) {
  const field = p.battle.field;
  const rain = field.isWeather('raindance'), sun = field.isWeather('sunnyday');
  const psy = field.isTerrain('psychicterrain'), grass = field.isTerrain('grassyterrain');
  const physical = m.category === 'Physical';
  const hit = m.accuracy === true || (rain && ['hurricane','thunder'].includes(m.id)) ||
    (field.isWeather('snow') && m.id === 'blizzard') ? 1 : Math.min(1,m.accuracy * (p.hasItem('widelens') ? .011 : .01));
  let {basePower:bp, priority, type} = m;
  switch (m.id) {
    case 'weatherball':
      if (rain || sun) { type = rain ? 'Water' : 'Fire'; bp = 100; }
      break;
    case 'expandingforce': if (psy) bp *= 1.5; break;
    case 'electroshot': bp *= rain ? 1.5 : .65; break;
    case 'dragondarts': if (!spread) bp *= 2; break;
    case 'doubleshock': if (!p.hasType('Electric')) return 0; break;
    case 'finalgambit': if (!t.hasType('Ghost')) return Math.min(p.hp,t.hp)/t.maxhp + (p.hp>=t.hp ? .25 : 0); break;
    case 'beatup': bp = 13 * p.side.pokemonLeft; break;
    case 'storedpower': case 'powertrip': bp = 20*(1+Object.values(p.boosts).reduce((s,v)=>s+Math.max(0,v),0)); break;
    case 'fling': if (!p.item) return 0; bp = 10; break;
    case 'nightshade': if (!t.hasType('Normal')) return Math.min(50,t.hp)/t.maxhp; break;
    case 'ruination': return hit * .5 * t.hp/t.maxhp;
    case 'ragefist': bp = Math.min(350,50 * (p.timesAttacked+1)); break;
    case 'lastrespects': bp = 50 * (p.side.totalFainted + 1 + (p.anticipatedFaints || 0)); break;
    case 'facade': if (p.status) bp *= 2; break;
    case 'waterspout': case 'eruption': bp *= p.hp / p.maxhp; break;
    case 'fakeout': if (p.activeMoveActions) return 0; break;
    case 'grassyglide': if (grass) priority++; break;
    case 'bloodmoon': if (p.lastMove?.id === m.id) return 0; break;
    case 'knockoff': if (t.item) bp *= 1.5; break;
    case 'poltergeist': if (!t.item) return 0; break;
    case 'aurawheel': if (p.species.id === 'morpekohangry') type = 'Dark'; break;
    case 'acrobatics': if (!p.item) bp *= 2; break;
    case 'heatcrash': case 'heavyslam': bp = Math.min(120,Math.max(40,20*(Math.floor(p.species.weightkg/t.species.weightkg) + 1))); break;
    case 'populationbomb': bp *= p.hasItem('widelens') ? 9.5 : 6.5; break;
    case 'tripleaxel': bp = 105; break;
    case 'freezedry': if (t.hasType('Water')) bp *= 4; break;
    case 'terablast': if (tera) type = tera; break;
    default:
      if (m.multihit) bp *= Array.isArray(m.multihit) ? p.hasAbility('skilllink') ? 5 : p.hasItem('loadeddice') ? 4.5 : 3 : m.multihit;
  }
  if (m.flags.sound && p.hasAbility('liquidvoice')) type = 'Water';
  if (type === 'Normal' && p.hasAbility('pixilate')) {type='Fairy';bp*=1.2;}
  if (type === 'Normal' && p.hasAbility('galvanize')) { type = 'Electric'; bp *= 1.2; }
  if (priority > 0 && p.side !== t.side && ((psy && t.isGrounded()) || protectedFromPriority(t))) return 0;
  const bypassGhost = ['Normal','Fighting'].includes(type) && p.hasAbility(['mindseye','scrappy']);
  if (!Dex.getImmunity(type,t) && !bypassGhost) return 0;
  if (!p.hasAbility('moldbreaker')) {
    if ((absorb[type] && t.hasAbility(absorb[type])) || (m.flags.wind && t.hasAbility('windrider')) ||
        (m.flags.sound && t.hasAbility('soundproof')) || (type === 'Ground' && t.hasAbility('levitate')) ||
        (m.flags.bullet && t.hasAbility('bulletproof')) || (t.side === p.side && t.hasAbility('telepathy'))) return 0;
  }
  if (m.id === 'superfang') return hit * t.hp / (2 * t.maxhp);
  const crit = m.willCrit && !t.hasAbility(['battlearmor','shellarmor']);
  const atkKey = m.overrideOffensiveStat || (physical ? 'atk' : 'spa');
  const defKey = m.overrideDefensiveStat || (physical ? 'def' : 'spd');
  const atk = stat(m.id === 'foulplay' ? t : p,atkKey,(crit && p.boosts[atkKey] < 0) || t.hasAbility('unaware'));
  const def = stat(t,defKey,(crit && t.boosts[defKey] > 0) || p.hasAbility('unaware'));
  const stab = (p.species.types.includes(type) || tera === type) ?
    (tera === type && p.species.types.includes(type) ? 2 : p.hasAbility('adaptability') ? 2 : 1.5) : 1;
  let d = (0.44 * bp * atk / def + 2) * stab * .925 * 2**Dex.getEffectiveness(type,t);
  if (crit) d *= 1.5;
  if (spread) d *= .75;
  if (type === 'Fire' && p.volatiles.flashfire) d *= 1.5;
  if (type === 'Water' && (rain || sun)) d *= rain ? 1.5 : .5;
  if (type === 'Fire' && (rain || sun)) d *= sun ? 1.5 : .5;
  if (type === 'Psychic' && psy && p.isGrounded()) d *= 1.3;
  if (type === 'Grass' && grass && p.isGrounded()) d *= 1.3;
  if (grass && m.id === 'earthquake') d *= .5;
  if (p.hasItem('lifeorb')) d *= 1.3;
  if (p.hasAbility('sharpness') && m.flags.slicing) d *= 1.5;
  if (p.hasAbility('megalauncher') && m.flags.pulse) d *= 1.5;
  if (physical && p.status === 'brn' && !p.hasAbility('guts') && m.id !== 'facade') d *= .5;
  if (t.hp === t.maxhp && t.hasAbility('multiscale')) d *= .5;
  if (t.allies().some(a=>a.hasAbility('friendguard'))) d *= .75;
  const ko = d >= t.hp && !(t.hp === t.maxhp && !m.multihit && (t.hasAbility('sturdy') || t.hasItem('focussash')));
  return hit * (Math.min(d,t.hp)/t.maxhp + (ko ? priority > 0 ? 1.2 : .8 : 0));
}

function attack(s,i,skip,tera=false,forecast) {
  const p = forecast || s.active[i];
  if (!p?.hp || p.volatiles.commanding) return 'pass';
  const mate = s.active[1-i];
  const foes = s.foe.active.filter(t=>t?.hp && !t.volatiles.commanding);
  const options = s.activeRequest.active[i].moves.filter(x=>!x.disabled);
  let best = -Infinity, choice;
  for (const option of options) {
    const m = Dex.moves.get(option.id);
    if (m.category === 'Status' || skip?.has(option.id)) continue;
    const all = option.target === 'allAdjacent';
    const spread = all || option.target === 'allAdjacentFoes' ||
      (m.id === 'expandingforce' && s.battle.field.isTerrain('psychicterrain') && p.isGrounded());
    const targeted = s.battle.actions.targetTypeChoices(option.target || 'normal');
    const type = tera ? p.teraType : p.terastallized;
    for (const t of foes) {
      const mass = spread && (foes.length > 1 || (all && !!mate?.hp));
      let score = (spread ? foes : [t]).reduce((v,q)=>v+rank(p,q,m,mass,type),0);
      if (all && mate?.hp) score -= rank(p,mate,m,true,type);
      if (score > best) {
        best = score;
        choice = 'move ' + m.id + (targeted ? ' ' + (t.position + 1) : '');
      }
      if (spread) break;
    }
  }
  if (choice) return choice;
  if (hasMove(s,i,'protect')) return 'move protect';
  if (options.length === 0) return 'move 1';
  const m = options.find(o=>!skip?.has(o.id)) || options[0];
  const target = m.target === 'adjacentAlly' ? i-2 : foes[0].position+1;
  return 'move ' + m.id + (s.battle.actions.targetTypeChoices(m.target || 'normal') ? ' ' + target : '');
}
module.exports = {rank,attack,hasMove};
