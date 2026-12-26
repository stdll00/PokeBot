// Usage: node explore.cjs [repetitions] [plan IDs] [board IDs] [modes]
const {Battle, PRNG} = require('@pkmn/sim');
const {formatid, plans, pack, pivot} = require('./teams.cjs');
const extra = process.env.EXTRA === '1';
const boards = extra ? require('./extra.cjs') : require('../opponents.cjs');
const {blue,red} = require('./policy.cjs');
const {events,measure} = require('./events.cjs');
const defiant = structuredClone(plans.find(p=>p.id==='relay').team);
defiant[1].ability = 'Defiant';
const noReceiver = pack(defiant);

function choose(b,side,action) {
  if (!b.choose(side.id,action)) throw Error('Turn ' + b.turn + ' ' + side.id + ' ' + action + ': ' + side.choice.error);
}
function play(plan,board,mode,seed,trace) {
  const b = new Battle({formatid,seed:[...seed]});
  const team = mode.startsWith('pivot') ? pivot.packed : mode === 'defiant' ? noReceiver : plan.packed;
  b.setPlayer('p1',{name:'Blue',team});
  b.setPlayer('p2',{name:'Red',team:board.packed});
  choose(b,b.p1,'team 1234');
  choose(b,b.p2,'team 1234');
  const leads = [...b.p1.active];
  while (!b.ended && b.turn <= 24) {
    if (b.requestState === 'switch') {
      b.makeChoices();
      continue;
    }
    const left = blue(b,plan,mode,leads);
    const right = red(b,board,mode === 'early' || mode === 'pivotEarly');
    choose(b,b.p1,left.join(', '));
    choose(b,b.p2,right.join(', '));
  }
  const log = events(b.log);
  if (trace) console.error(log.join('\n'));
  const stats = measure(log,b.winner);
  b.destroy();
  return stats;
}
const n = Number(process.argv[2] || 16);
if (!Number.isInteger(n) || n < 1) throw Error('Use a positive integer for repetitions');
const rng = new PRNG([25,12,17,3]);
const seeds = Array.from({length:n},()=>Array.from({length:4},()=>rng.next(65536)));
const selected = (idx,id) => !process.argv[idx] || process.argv[idx] === 'all' || process.argv[idx].split(',').includes(id);
const trace = n === 1 && !!process.argv[5];
let header = false;
for (const board of boards) {
  if (!selected(4,board.id)) continue;
  board.packed = pack(board.team);
  for (const plan of plans) {
    if (!selected(3,plan.id)) continue;
    const modes = ['plain','full'];
    if (plan.kind !== 'trap') modes.push('core','song');
    if (['revive','repeat'].includes(plan.kind)) modes.push('once');
    if (plan.kind === 'trap') modes.push('early','pivot','pivotEarly','pivotPlain');
    if (plan.kind === 'relay') modes.push('defiant');
    for (const mode of modes) {
      if (extra && ['song','defiant'].includes(mode)) continue;
      if (!selected(5,mode)) continue;
      let totals = {};
      for (const seed of seeds) {
        try {
          const stats = play(plan,board,mode,seed,trace);
          for (const [k,v] of Object.entries(stats)) totals[k] = (totals[k] || 0) + Number(v);
        } catch (error) {
          console.error(plan.id,board.id,mode,seed);
          throw error;
        }
      }
      if (!header) {
        console.log(['board','plan','mode','n',...Object.keys(totals)].join(','));
        header = true;
      }
      console.log([board.id,plan.id,mode,n,...Object.values(totals)].join(','));
    }
  }
}
if (!header) throw Error('No matching plan, board or mode');
