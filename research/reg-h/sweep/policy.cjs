const {Dex} = require('@pkmn/sim');
const {attack,hasMove:can} = require('./attack.cjs');
const timer = p => p?.volatiles.perishsong?.duration;
const reserve = s => s.pokemon.filter(p=>!p.isActive && p.hp);
const swap = p => 'switch ' + (p.position + 1);
const wait = (s,i) => can(s,i,'protect') && s.active[i].lastMove?.id !== 'protect';
const noSpread = new Set(['explosion','lavaplume','petalblizzard','surf','discharge','earthquake','bulldoze','brutalswing']);
const sheltered = p => p.hasAbility(['soundproof','goodasgold']);
function flee(s,a,threshold) {
  const bench = reserve(s).filter(p=>!a.includes(swap(p)));
  for (const [i,p] of s.active.entries()) {
    if (p?.hp && timer(p) <= threshold && !p.trapped && !a[i].startsWith('switch') && bench.length) {
      a[i] = swap(bench.shift());
    }
  }
}
function red(b,board) {
  if (b.turn === 1 && board.moves) return board.moves.map(m=>'move ' + m);
  const s = b.p2;
  const a = [attack(s,0),attack(s,1)];
  flee(s,a,board.escape || 2);
  return a;
}
function trap(s,a) {
  const foe = s.foe.active.find(p=>p?.hp && timer(p));
  if (s.battle.turn === 1) { a[1] = 'move perishsong'; return; }
  if (!foe) return;
  const goth = reserve(s).find(p=>p.species.id === 'gothitelle');
  for (const [i,p] of s.active.entries()) {
    if (!p?.hp) continue;
    if (goth && timer(p) && !p.trapped) a[i] = swap(goth);
    else if (p.species.id === 'gothitelle' && !p.activeMoveActions && timer(foe) > 1 && can(s,i,'fakeout')) {
      const t = s.foe.active.find(q=>q?.hp && !q.hasType('Ghost'));
      if (t) a[i] = 'move fakeout ' + (t.position + 1);
    } else if (timer(foe) % 2 && wait(s,i)) a[i] = 'move protect';
  }
}
function endgame(s,a) {
  if (s.foe.pokemonLeft > 2) return;
  const counting = s.foe.active.some(p=>p?.hp && timer(p));
  const safe = (s.pokemonLeft > 2 || s.pokemon.some(p=>p.hp && sheltered(p))) &&
    !s.foe.active.some(p=>p?.hp && sheltered(p));
  const index = s.active.findIndex((p,i)=>p?.hp && can(s,i,'perishsong'));
  if (!counting && safe && index >= 0) a[index] = 'move perishsong';
  if (counting) {
    for (const [i,p] of s.active.entries()) {
      if (p?.hp && wait(s,i)) a[i] = 'move protect';
    }
  }
}
function base(s,tera=-1,skip=noSpread) {
  return [0,1].map(i=>attack(s,i,skip,tera === i));
}
function blue(b,plan,mode,leads) {
  const s = b.p1;
  const first = b.turn === 1;
  const tera = first && mode !== 'noTera' ? plan.tera : -1;
  const a = base(s,tera);
  const core = !['plain','song','noTera'].includes(mode);
  const single = mode === 'once';
  const together = leads.every((p,i)=>p.hp && p === s.active[i]);
  const {trigger} = plan;
  if (trigger === 'perishsong') {
    if (core) trap(s,a);
  } else if (core && together && (first || (b.turn === 2 && !single)) && can(s,0,trigger)) {
    if (trigger === 'explosion') {
      const revive = ['boom-revive','boom-pawmot'].includes(plan.family) && !single;
      if (first || (revive && b.log.some(l=>l.startsWith('|-heal|p1') && l.includes('Revival Blessing')))) {
        a[0] = 'move explosion';
        if (revive && first) a[1] = 'move revivalblessing';
      }
    } else if (first || trigger !== 'frostbreath' || leads[1].boosts.atk < 6) {
      const spread = Dex.moves.get(trigger).target === 'allAdjacent';
      if (trigger !== 'fling' || leads[0].item) a[0] = 'move ' + trigger + (spread ? '' : ' -2');
    }
  }
  if (['full','song'].includes(mode) && trigger !== 'perishsong') endgame(s,a);
  flee(s,a,1);
  if (tera >= 0 && a[tera].startsWith('move ')) a[tera] += ' terastallize';
  return a;
}
module.exports = {timer,reserve,swap,wait,noSpread,flee,red,base,trap,endgame,blue};
