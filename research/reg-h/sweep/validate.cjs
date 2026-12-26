// Play unchanged leads against new rosters under two degrees of counterplay.
const path=require('node:path');
const fs=require('node:fs');
const {catalog,prepare}=require('./catalog.cjs');
const {extensions,extend}=require('./extensions.cjs');
const {field}=require('./field.cjs');
const {play,seeds}=require('./play.cjs');
const {anticipate}=require('./forecast.cjs');
const {counter}=require('./counter.cjs');
const {measure}=require('./events.cjs');
const {read}=require('./stats.cjs');
const rows=()=>catalog().concat(extensions());
const makePlan=r=>prepare(r,r.id.startsWith('E') ? extend : undefined);
function modesFor(p) {
  if (p.family==='boom-ghost') return ['plain','core','full','song'];
  if (['salac','boom-last','soundproof-song'].includes(p.family)) return ['plain','core'];
  return ['plain','core','once'];
}
function scenarios(phase,n,series) {
  return field(phase).map((board,i)=>({
    board,sample:seeds(series,i,n).map((seed,k)=>{
      const aware=phase==='hard'||k%2===1;
      return {seed,opponent:{...board,aware,escape:aware?3:2}};
    }),
  }));
}
function match(plan,opponent,mode,seed,trace=false) {
  const game=play(plan,opponent,mode,seed,{blue:anticipate,red:counter,trace});
  return measure(game,plan);
}
function run({dir,id,fixtures,modes,series,simulate,resume}) {
  const n=fixtures[0].sample.length;
  const boards=fixtures.map(f=>f.board.id);
  const file=path.join(dir,id+'.json');
  if (resume && fs.existsSync(file)) {
    const d=read(dir,id);
    if (d.boards.join()!==boards.join() || d.modes.join()!==modes.join() || d.series!==series || d.n!==n) {
      throw Error('Incompatible previous result '+file);
    }
    return 0;
  }
  // Persist complete opponent blocks, keeping partial work outside the set
  // consumed by reports. An interrupted run can restart at the next block.
  const cache=path.join(dir,'.progress');
  const checkpoint=path.join(cache,id+'.json');
  const games=[];
  if (resume && fs.existsSync(checkpoint)) {
    const d=read(cache,id);
    if (d.series!==series || d.n!==n || d.modes.join()!==modes.join() ||
        d.boards.join()!==boards.slice(0,d.boards.length).join()) {
      throw Error('Incompatible checkpoint '+checkpoint);
    }
    games.push(...d.games);
  }
  for(const {sample} of fixtures.slice(games.length)) {
    games.push(sample.map(({seed,opponent})=>modes.map(mode=>simulate(opponent,mode,seed))));
    if (games.length===boards.length || resume && games.length%16===0) {
      fs.mkdirSync(cache,{recursive:true});
      fs.writeFileSync(checkpoint+'.part',JSON.stringify({id,series,n,modes,boards:boards.slice(0,games.length),games}));
      fs.renameSync(checkpoint+'.part',checkpoint);
    }
  }
  fs.renameSync(checkpoint,file);
  return fixtures.length*n*modes.length;
}
function batch(options,work) {
  const {dir,shard=0,shards=1,ids}=options;
  if (!dir || !Number.isInteger(+shard) || !Number.isInteger(+shards) || +shard<0 || +shard>=+shards) {
    throw Error('Specify an output directory and valid shard');
  }
  const cases=options.cases.filter((r,i)=>i%+shards===+shard && (!ids || ids==='all' || ids.split(',').includes(r.id)));
  if (!cases.length) throw Error('Empty selection');
  fs.mkdirSync(dir,{recursive:true});
  let count=0;
  const start=Date.now();
  for (const [i,row] of cases.entries()) {
    count+=work(row);
    if ((i+1)%25===0 || i+1===cases.length) console.log(shard,i+1+'/'+cases.length,count,Math.round((Date.now()-start)/1000)+'s');
  }
}
module.exports={rows,makePlan,modesFor,scenarios,match,run,batch};
if (require.main===module) {
  const [dir,shard,shards,ids,board,mode,rep]=process.argv.slice(2);
  const series=2;
  const fixtures=scenarios('check',2,series);
  if (board) {
    const plan=makePlan(rows().find(r=>r.id===ids));
    if (!modesFor(plan).includes(mode) || !['1','2'].includes(rep)) throw Error('Invalid mode or repetition');
    const {seed,opponent}=fixtures.find(f=>f.board.id===board).sample[rep-1];
    console.log(match(plan,opponent,mode,seed,true));
  } else {
    batch({dir,shard,shards,ids,cases:rows()},row=>{
      const plan=makePlan(row);
      return run({dir,id:plan.id,series,fixtures,modes:modesFor(plan),resume:process.env.RESUME==='1',
        simulate:(opponent,mode,seed)=>match(plan,opponent,mode,seed)});
    });
  }
}
