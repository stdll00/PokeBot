// Estimate the effect of the selected ally action for the receiving attack.
// The copy is used only to rank its options, never written into the battle.
const {Dex} = require('@pkmn/sim');
const {attack} = require('./attack.cjs');
const {blue} = require('./policy.cjs');
function projected(s,a,tera) {
  const [l,r]=s.active;
  if (!l?.hp || !r?.hp) return;
  const m=Dex.moves.get(a[0].split(' ')[1]);
  if (m.priority<=0 && l.speed<=r.speed) return;
  const p=Object.create(r);
  p.boosts={...r.boosts};
  const add=(k,n)=>p.boosts[k]=Math.max(-6,Math.min(6,p.boosts[k]+n));
  if (m.id==='explosion') {p.anticipatedFaints=1; return p;}
  const hits=m.id==='beatup'?s.pokemonLeft:m.multihit?4:1;
  p.timesAttacked+=hits;
  const type=tera||p.terastallized;
  if (p.hasItem('weaknesspolicy') && Dex.getEffectiveness(m.type,type?[type]:r)>0) {
    add('atk',2); add('spa',2);
  }
  if (m.id==='fling') add(l.hasItem('petayaberry')?'spa':'spe',1);
  if (p.hasAbility('weakarmor') && m.category==='Physical') {add('spe',hits*2); add('def',-hits);}
  if (p.hasAbility('rattled')) add('spe',hits);
  if (p.hasAbility('stamina')) add('def',hits);
  if (p.hasAbility('justified')) add('atk',hits);
  if (p.hasAbility('angershell')) add('atk',1);
  if (p.hasAbility('angerpoint') && m.willCrit) add('atk',12);
  if (p.hasAbility(['sapsipper','windrider','thermalexchange'])) add('atk',1);
  if (p.hasAbility(['stormdrain','lightningrod'])) add('spa',1);
  if (p.hasAbility(['wellbakedbody','watercompaction'])) add('def',2);
  return p;
}
function anticipate(b,plan,mode,leads) {
  const a=blue(b,plan,mode,leads);
  if (plan.family==='boom-pawmot' && a[1]==='move revivalblessing terastallize') return a;
  if (!leads.every((p,i)=>p.hp && p===b.p1.active[i]) || !a[1].startsWith('move ') ||
      /move (revivalblessing|protect|perishsong)/.test(a[1])) return a;
  const tera=a[1].includes('terastallize');
  const triggered=a[0].split(' ')[1]===plan.trigger &&
    (a[0].includes(' -2') || Dex.moves.get(plan.trigger).target==='allAdjacent');
  const forecast=triggered ? projected(b.p1,a,tera ? leads[1].teraType : null) : null;
  a[1]=attack(b.p1,1,null,tera,forecast)+(tera?' terastallize':'');
  return a;
}
module.exports={anticipate,projected};
