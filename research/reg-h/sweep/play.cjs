const {Battle,PRNG,Dex} = require('@pkmn/sim');
const {pack, formatid} = require('./catalog.cjs');
const {events} = require('../oddities/events.cjs');
const {red,blue} = require('./policy.cjs');
const old = require('../opponents.cjs');
const pool = {
  opening: old.filter(b=>!b.id.includes('-')),
  extra: require('../oddities/extra.cjs'),
  tera: old.filter(b=>b.id.includes('-')),
};
function fixed(team) {
  for (const p of team) {
    const d = Dex.species.get(p.species);
    p.gender ||= d.gender || (d.genderRatio.M ? 'M' : 'F');
    p.teraType ||= d.types[0];
  }
  return team;
}
function boards(input) {
  return input.map(board=>({...board,packed:pack(fixed(structuredClone(board.team)))}));
}
function seeds(series,index,n) {
  const rng = new PRNG([9137,28,series,index]);
  return Array.from({length:n},()=>Array.from({length:4},()=>rng.next(65536)));
}
function choose(b,s,command) {
  if (!b.choose(s.id,command)) throw Error([b.turn,s.id,command,s.choice.error].join(' '));
}
function play(plan,board,mode,seed,options={}) {
  const b = new Battle({formatid:options.formatid || formatid,seed:[...seed]});
  try {
    b.setPlayer('p1',{name:'Blue',team:plan.packed});
    b.setPlayer('p2',{name:'Red',team:board.packed});
    choose(b,b.p1,'team ' + (plan.order || '1234'));
    choose(b,b.p2,'team ' + (board.order || '1234'));
    const leads = [...b.p1.active];
    while (!b.ended && b.turn <= 24) {
      if (b.requestState === 'switch') {
        if (options.switches) options.switches(b);
        else b.makeChoices();
        continue;
      }
      const a = (options.blue || blue)(b,plan,mode,leads);
      const c = (options.red || red)(b,board);
      if(options.chosen) options.chosen(b,a,c);
      choose(b,b.p1,a.join(', '));
      choose(b,b.p2,c.join(', '));
    }
    const log = events(b.log);
    if (options.trace) console.error(log.join('\n'));
    return {log,winner:b.winner,turns:b.turn};
  } catch (e) {
    console.error(plan.id,board.id,mode,seed,b.log.slice(-18));
    throw e;
  } finally { b.destroy(); }
}
module.exports = {pool,boards,seeds,fixed,play};
if (require.main === module) {
  const {catalog,prepare} = require('./catalog.cjs');
  const [id,boardID,mode='core',rep='1'] = process.argv.slice(2);
  const input = pool.opening.concat(pool.extra);
  const index = input.findIndex(x=>x.id === boardID);
  if (index < 0 || !Number.isInteger(+rep) || +rep <= 0) throw Error('Use plan, board, mode, repetition (1-based)');
  const ext = id.startsWith('E');
  const {extensions,extend} = require('./extensions.cjs');
  const p = prepare((ext?extensions():catalog()).find(r=>r.id === id),ext?extend:undefined);
  const pilot = ext ? require('./forecast.cjs').anticipate : blue;
  play(p,boards([input[index]])[0],mode,seeds(1,index,+rep).at(-1),{trace:true,blue:pilot});
}
