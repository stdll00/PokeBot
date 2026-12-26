const {act} = require('../finish.cjs');

const exclude = new Set(['explosion', 'surf', 'lavaplume', 'bulletseed']);
const can = (s,i,id) => s.activeRequest.active[i]?.moves.some(m=>m.id === id && !m.disabled);
const timer = p => p?.volatiles.perishsong?.duration;
const legalReserve = s => s.pokemon.filter(p=>!p.isActive && p.hp > 0);
const swap = p => 'switch ' + (p.position + 1);
const move = (m,tera=false) => 'move ' + m + (tera ? ' terastallize' : '');

// "default" fills the entire doubles side. Select a legal action for just this slot
// when Cursed Body disables its last attack.
function attack(s,i,skip) {
  const action = act(s,i,skip);
  if (action !== 'default') return action;
  if (can(s,i,'protect')) return move('protect');
  const options = s.activeRequest.active[i].moves.filter(m=>!m.disabled);
  const m = options.find(x=>!skip?.has(x.id)) || options[0];
  const foe = s.foe.active.findIndex(p=>p?.hp) + 1;
  const target = m.target === 'adjacentAlly' ? i-2 : foe;
  return move(m.id + (s.battle.actions.targetTypeChoices(m.target || 'normal') ? ' ' + target : ''));
}

// Both sides can escape Perish Song. Switch at 2 by default, at 3 in the stress case.
// The simultaneous commands use the board before either side submits its choices.
function flee(s, actions, threshold) {
  const bench = legalReserve(s).filter(p=>!actions.includes(swap(p)));
  for (const [i,p] of s.active.entries()) {
    if (p?.hp && timer(p) <= threshold && !p.trapped && !actions[i].startsWith('switch') && bench.length) {
      actions[i] = swap(bench.shift());
    }
  }
}

function red(b,board,early) {
  if (b.turn === 1 && board.moves) return board.moves.map(m=>move(m));
  const s = b.p2;
  const a = [attack(s,0),attack(s,1)];
  flee(s,a,early ? 3 : 2);
  return a;
}

function trap(b,a) {
  const s = b.p1;
  if (b.turn === 1) return [move('electroweb'),move('perishsong')];
  const foe = b.p2.active.find(p=>p?.hp && timer(p));
  if (!foe) return a;
  const goth = legalReserve(s).find(p=>p.species.id === 'gothitelle');
  for (const [i,p] of s.active.entries()) {
    if (!p?.hp) continue;
    if (p.species.id === 'gengar' && goth && !p.trapped) a[i] = swap(goth);
    else if (p.species.id === 'gothitelle' && !p.activeMoveActions && timer(foe) > 1) {
      const target = b.p2.active.find(t=>t?.hp && !t.hasType('Ghost'));
      if (target) a[i] = move('fakeout ' + (target.position + 1));
    } else if (timer(foe) % 2 && can(s,i,'protect')) a[i] = move('protect');
  }
  return a;
}

// Volt Switch brings Shadow Tag in before the song. Switch the singer first
// and keep the trapper until both opponents have locked in their final turn.
function pivotTrap(b,a,sing) {
  const s = b.p1;
  if (b.turn === 1) {
    const target = b.p2.active.find(p=>!p.hasType('Ground') && !p.hasType('Ghost')) ||
      b.p2.active.find(p=>!p.hasType('Ground')) || b.p2.active[0];
    a[0] = move('voltswitch ' + (target.position + 1));
    if (sing) a[1] = move('perishsong');
    return a;
  }
  if (!sing) return a;
  const bench = legalReserve(s);
  const goth = bench.find(p=>p.species.id === 'gothitelle');
  for (const [i,p] of s.active.entries()) {
    if (!p?.hp) continue;
    if (timer(p) === 3 && p.species.id === 'gengar' && goth && !p.trapped) {
      a[i] = swap(goth);
    } else if (timer(p) === 2 && p.species.id === 'gengar' && bench.length && !p.trapped) {
      a[i] = swap(bench[0]);
    } else if ((timer(p) === 3 || b.p2.active.some(t=>timer(t) === 1)) && can(s,i,'protect')) {
      a[i] = move('protect');
    }
  }
  flee(s,a,1);
  return a;
}

function blue(b,plan,mode,leads) {
  const s = b.p1;
  const a = [attack(s,0,exclude),attack(s,1,exclude)];
  const first = b.turn === 1;
  const together = leads.every((p,i)=>p.hp && p === s.active[i]);
  const song = ['full','early','song'].includes(mode);
  const useCore = mode !== 'plain' && mode !== 'song';
  const once = mode === 'once';
  if (mode.startsWith('pivot')) return pivotTrap(b,a,mode !== 'pivotPlain');
  if (plan.kind === 'trap' && song) return trap(b,a);
  if (first && plan.kind === 'trap') a[0] = move('electroweb');

  if (useCore && first && ['blast','relay','revive'].includes(plan.kind)) {
    a[0] = move('explosion',plan.kind !== 'relay');
    if (plan.kind === 'relay') {
      // The faster Golem faints before the receiver uses its Normal move.
      const target = b.p2.active.find(p=>!p.hasType('Ground'));
      a[1] = move('doubleedge ' + ((target?.position ?? 0) + 1),true);
    } else if (plan.kind === 'revive' && !once) a[1] = move('revivalblessing');
  }
  if (plan.kind === 'revive' && useCore && !once && b.turn === 2 && together &&
      can(s,0,'explosion') && b.log.some(l=>l.startsWith('|-heal|p1') && l.includes('Revival Blessing'))) {
    a[0] = move('explosion');
  }
  if (useCore && plan.kind === 'repeat' && together && (first || (!once && b.turn === 2))) {
    if (can(s,0,plan.trigger.split(' ')[0])) a[0] = move(plan.trigger);
  }
  // Hold the recipient's action and tera fixed in the no-trigger and single-trigger arms.
  if (plan.id === 'tide' && together && b.turn <= 2 && can(s,1,'paraboliccharge')) {
    a[1] = move('paraboliccharge',first);
  }
  if (plan.id === 'oven' && together && b.turn <= 2 && can(s,1,'bodypress')) {
    const target = b.p2.active.find(p=>p?.hp && !p.hasType('Ghost'));
    if (target) a[1] = move('bodypress ' + (target.position+1),first);
  }

  if (song && b.p2.pokemonLeft <= 2) {
    const counting = b.p2.active.some(p=>p?.hp && timer(p));
    const safe = (s.pokemonLeft > 2 || s.pokemon.some(p=>p.hp && p.hasAbility('soundproof'))) &&
      !b.p2.active.some(p=>p?.hp && p.hasAbility(['soundproof','goodasgold']));
    const singer = s.active.findIndex((p,i)=>p?.hp && can(s,i,'perishsong'));
    if (!counting && safe && singer >= 0) a[singer] = move('perishsong');
    if (counting) {
      for (const [i,p] of s.active.entries()) {
        if (p?.hp && can(s,i,'protect') && p.lastMove?.id !== 'protect') a[i] = move('protect');
      }
    }
  }
  flee(s,a,1);
  return a;
}
module.exports = {red,blue};
