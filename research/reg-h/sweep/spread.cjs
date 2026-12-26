// A faster Symbiosis donor sets off Weakness Policy and passes a Choice Scarf.
// Use a fourth, independent arm with a conventional offensive item on the recipient.
const {make,pack,paste}=require('./catalog.cjs');
const {csv,loadCSV}=require('./stats.cjs');
const {snapshots,snapshot,history}=require('./history.cjs');
const {lineup}=require('./loadouts.cjs');
const {give}=require('./chains.cjs');
const {play}=require('./play.cjs');
const {counter}=require('./counter.cjs');
const {measure}=require('./events.cjs');
const {scenarios,run,batch}=require('./validate.cjs');
// species | ability | attacking moves | standard item | standard tera
const recipients=[
 ['Primarina','Liquid Voice','hypervoice,moonblast,icebeam,psychic','Throat Spray','Water'],
 ['Sylveon','Pixilate','hypervoice,shadowball,psyshock,quickattack','Throat Spray','Fairy'],
 ['Gardevoir','Synchronize','dazzlinggleam,moonblast,psychic,shadowball','Choice Scarf','Fairy'],
 ['Chandelure','Flash Fire','heatwave,shadowball,energyball,overheat','Choice Scarf','Fire'],
 ['Glaceon','Snow Cloak','blizzard,freezedry,icebeam,shadowball','Choice Specs','Ice'],
 ['Kommo-o','Soundproof','clangingscales,aurasphere,flamethrower,flashcannon','Throat Spray','Dragon'],
 ['Typhlosion-Hisui','Blaze','eruption,heatwave,shadowball,overheat','Choice Scarf','Fire'],
 ['Porygon-Z','Adaptability','triattack,icebeam,shadowball,thunderbolt','Choice Scarf','Normal'],
 ['Lapras','Water Absorb','muddywater,freezedry,icebeam,thunderbolt','Assault Vest','Water'],
 ['Kingdra','Sniper','muddywater,hydropump,dracometeor,icebeam','Life Orb','Water'],
 ['Politoed','Drizzle','muddywater,weatherball,icebeam,earthpower','Choice Scarf','Water'],
 ['Abomasnow','Snow Warning','blizzard,earthpower,energyball,icebeam','Choice Scarf','Ice'],
 ['Toxtricity','Punk Rock','overdrive,sludgebomb,hypervoice,thunderbolt','Choice Scarf','Electric'],
 ['Pyroar','Unnerve','hypervoice,heatwave,overheat,darkpulse','Choice Specs','Fire'],
 ['Gholdengo','Good as Gold','makeitrain,shadowball,dazzlinggleam,thunderbolt','Choice Scarf','Steel'],
 ['Salamence','Intimidate','heatwave,dracometeor,airslash,hydropump','Choice Specs','Dragon'],
 ['Glimmora','Toxic Debris','dazzlinggleam,sludgebomb,powergem,earthpower','Life Orb','Grass'],
 ['Dudunsparce','Rattled','storedpower,hypervoice,earthpower,flamethrower','Throat Spray','Normal'],
 ['Arboliva','Seed Sower','hypervoice,dazzlinggleam,earthpower,energyball','Throat Spray','Normal'],
 ['Empoleon','Competitive','icywind,flashcannon,icebeam,hydropump','Life Orb','Water'],
 ['Charizard','Blaze','heatwave,airslash,dragonpulse,overheat','Life Orb','Fire'],
 ['Blastoise','Torrent','waterspout,muddywater,icebeam,aurasphere','Choice Scarf','Water'],
 ['Espeon','Magic Bounce','dazzlinggleam,psychic,shadowball,grassknot','Choice Specs','Psychic'],
 ['Gengar','Cursed Body','shadowball,sludgebomb,dazzlinggleam,icywind','Focus Sash','Ghost'],
 ['Wigglytuff','Competitive','dazzlinggleam,hypervoice,flamethrower,icebeam','Throat Spray','Fairy'],
 ['Slowbro','Oblivious','muddywater,psychic,icebeam,flamethrower','Life Orb','Water'],
 ['Clawitzer','Mega Launcher','muddywater,waterpulse,aurasphere,darkpulse','Choice Scarf','Water'],
 ['Golduck','Cloud Nine','muddywater,hydropump,icebeam,psychic','Choice Scarf','Water'],
 ['Klawf','Anger Shell','rockslide,highhorsepower,knockoff,stompingtantrum','Choice Scarf','Rock'],
];
const pool=new Map(recipients.map(([n,...d])=>[n,d]));
function catalog(dir) {
  const months=snapshots.map(([m])=>[m,snapshot(dir,m)]);
  const out=[];
  for (const left of ['Florges','Oranguru']) for (const [right] of recipients) {
    const {band,peak,directions,both}=history(left,right,months);
    if (band==='familiar') continue;
    for(const bench of ['armor','grass']) {
      const id='D'+String(out.length+1).padStart(3,'0');
      out.push({id,left,right,bench,band,peak,directions,both});
    }
  }
  return out;
}
function list(){return loadCSV(__dirname+'/spread.csv');}
function team(r) {
  const [ability,moves,item,type]=pool.get(r.right);
  const ape=r.left==='Oranguru';
  const physical=r.right==='Klawf';
  const hard=physical&&ape;
  const trigger=ape?'earthquake':'petalblizzard';
  const a=make(r.left,'Choice Scarf','Symbiosis',ape?'Ground':'Fairy',hard?'jolly':'fast',
    trigger+(ape?',psychic,shadowball,instruct':',moonblast,dazzlinggleam,pollenpuff'));
  const tera=hard?0:1;
  // A natural Ground weakness lets us retain the recipient's typing for some attackers.
  const electric=['Toxtricity','Porygon-Z'];
  const targetType=ape?(electric.includes(r.right)?'Electric':type==='Fire'?'Fire':'Steel'):'Water';
  const b=make(r.right,'Weakness Policy',ability,targetType,physical?'jolly':'fast',moves);
  const team=[a,b,...lineup(r.bench)];
  const control=structuredClone(team);
  control[0].ability=ape?'Telepathy':'Flower Veil';
  const standard=structuredClone(team);
  standard[0].item='Covert Cloak';
  standard[1].item=item==='Assault Vest' && r.bench==='grass'?'Life Orb':item;
  standard[1].teraType=type;
  if (r.right==='Dudunsparce') standard[1].moves[0]='Ice Beam';
  const modes=['plain','core','noGift','standard'];
  if (ape) modes.push('once');
  return {...r,family:'gift',trigger,team,tera,modes,packed:pack(structuredClone(team)),
    control:pack(control),alt:pack(structuredClone(standard)),standard};
}
function simulate(p,board,mode,seed,trace=false) {
  const plan=mode==='standard'?{...p,packed:p.alt,team:p.standard,tera:1}:mode==='noGift'?{...p,packed:p.control}:p;
  const game=play(plan,board,mode==='standard'?'plain':mode,seed,{blue:give,red:counter,trace});
  return measure(game,plan);
}
const sets=()=>list().flatMap(r=>{const p=team(r);return p.team.concat(p.standard);});
module.exports={catalog,list,team,simulate,sets};
if(require.main===module) {
  const [dir,shard,shards,ids,board,mode,rep]=process.argv.slice(2);
  if (dir==='catalog') {
    const input=catalog(shard),problems=new Set();
    for (const row of input) try {team(row);} catch(e){problems.add(e.message);}
    if (problems.size) throw Error([...problems].join('\n'));
    csv(input);
  } else if (dir==='paste') console.log(paste(team(list().find(r=>r.id===shard)).team));
  else {
    const series=8, fixtures=scenarios('tune',2,series);
    if (board) {
      const p=team(list().find(r=>r.id===ids));
      const {opponent,seed}=fixtures.find(f=>f.board.id===board).sample[rep-1];
      if (!p.modes.includes(mode)) throw Error(mode);
      console.log(simulate(p,opponent,mode,seed,true));
    } else batch({dir,shard,shards,ids,cases:list()},row=>{
      const p=team(row);
      return run({dir,id:p.id,fixtures,modes:p.modes,series,resume:process.env.RESUME==='1',
        simulate:(opp,m,seed)=>simulate(p,opp,m,seed)});
    });
  }
}
