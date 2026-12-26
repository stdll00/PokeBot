// node sweep/screen.cjs DIRECTORY [repetitions] [0-based shard] [shard count] [plan IDs]
const fs = require('node:fs');
const path = require('node:path');
const {catalog,prepare} = require('./catalog.cjs');
const {boards,seeds,pool,play} = require('./play.cjs');
const {measure} = require('./events.cjs');
const extra = process.env.EXTENDED === '1';
const {extensions,extend} = require('./extensions.cjs');
const {anticipate} = require('./forecast.cjs');
const options = extra ? {blue:anticipate} : {};
const [dir,n='4',shard='0',count='1',ids] = process.argv.slice(2);
if (!dir || ![+n,+shard,+count].every(Number.isInteger) || +n<1 || +shard<0 || +count<=+shard) throw Error('Check directory, n and shard');
const scenarios = boards(pool.opening.concat(pool.extra));
const sample = scenarios.map((b,i)=>seeds(1,i,+n));
const rows = (extra ? extensions() : catalog()).filter((row,i)=>i%+count===+shard && (!ids || ids.split(',').includes(row.id)));
if (!rows.length) throw Error('No plans');
fs.mkdirSync(dir,{recursive:true});
let done=0, battles=0;
const start=Date.now();
for (const row of rows) {
  const file = path.join(dir,row.id + '.json');
  const p = prepare(row,extra ? extend : undefined);
  const modes = p.trigger === 'perishsong' || ['salac','boom-last'].includes(p.family) ? ['plain','core'] :
    p.family === 'boom-ghost' ? ['plain','core','full','song'] : ['plain','core','once'];
  const games = scenarios.map((board,i)=>sample[i].map(seed=>modes.map(mode=>
    measure(play(p,board,mode,seed,options),p))));
  fs.writeFileSync(file,JSON.stringify({id:row.id,n:+n,modes,boards:scenarios.map(b=>b.id),games}));
  battles += scenarios.length * +n * modes.length;
  if (++done % 10 === 0 || done === rows.length) {
    console.log(shard,done + '/' + rows.length,battles,'battles',Math.round((Date.now()-start)/1000) + 's');
  }
}
