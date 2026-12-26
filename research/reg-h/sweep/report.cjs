const {catalog} = require('./catalog.cjs');
const {pool} = require('./play.cjs');
const {round,read,summary,csv,describe} = require('./stats.cjs');
const [dir,file] = process.argv.slice(2);
const all = [], top = [];
const boards = pool.opening.concat(pool.extra).map(b=>b.id);
let total=0, other=0;
const plans = process.env.EXTENDED==='1' ? require('./extensions.cjs').extensions() : catalog();
for (const plan of plans) {
  const d = read(dir,plan.id);
  if (d.boards.join()!==boards.join() || d.n !== (all.length ? all[0].n/boards.length : d.n)) throw Error('Mixed board sets or repetitions');
  const byMode = {};
  for (const mode of d.modes) {
    const s = summary(d,mode);
    total+=s.n;
    other+=s.other;
    if (mode === 'plain' && s.engaged) throw Error('Unplanned activation ' + plan.id);
    const row = {...describe(plan),...s};
    byMode[mode] = row;
    all.push(row);
  }
  const {core:c,once,song,full} = byMode;
  top.push({...describe(plan),points:c.points,n:c.n,plain:c.plain,core:c.win,liftPP:c.liftPP,
    winPct:c.rate,up:c.up,down:c.down,gain:c.gain,loss:c.loss,
    once:once?.win ?? '',repeatPP:once ? round(100*(c.win-once.win)/c.n) : '',
    song:song?.win ?? '',full:full?.win ?? '',link:c.link,winLink:c.winLink,
    multi:c.multi,twice:c.twice,winTwice:c.winTwice,boom:c.boom,double:c.double,perish:c.perish,convert:c.convert});
}
top.sort((a,b)=>b.points-a.points || b.liftPP-a.liftPP || a.id.localeCompare(b.id));
console.error(top.length,'plans',total,'battles',other,'unresolved');
csv(top,file && file+'.csv');
if (file) csv(all,file+'-modes.csv');
