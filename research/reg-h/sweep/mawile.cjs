// A separate historical study. Mawile cannot enter Regulation H in Scarlet/Violet.
const {Teams,TeamValidator}=require('@pkmn/sim');
const {make,paste}=require('./catalog.cjs');
const {base,swap,reserve}=require('./policy.cjs');
const {hasMove:can,attack}=require('./attack.cjs');
const {projected}=require('./forecast.cjs');
const {play,seeds}=require('./play.cjs');
const {counter,active}=require('./counter.cjs');
const {witness}=require('./witness.cjs');
const {batch,run}=require('./validate.cjs');
const formatid='gen7vgc2018', Series=10;
const validator=TeamValidator.get(formatid);
function set(name,item,ability,profile,moves,ivs) {
  const p=make(name,item,ability,'Normal',profile,moves,ivs);
  delete p.teraType;
  return p;
}
function pack(team) {
  const copy=structuredClone(team);
  const errors=validator.validateTeam(copy);
  if (errors) throw Error(errors.join('\n'));
  return Teams.pack(copy);
}
const opponents={
  Incineroar:['Figy Berry','Intimidate','adamant','fakeout,flareblitz,knockoff,lowkick'],
  'Landorus-Therian':['Choice Scarf','Intimidate','offense','earthquake,rockslide,superpower,knockoff'],
  'Tapu Koko':['Life Orb','Electric Surge','fast','thunderbolt,dazzlinggleam,grassknot,protect'],
  'Tapu Fini':['Wiki Berry','Misty Surge','modest','muddywater,moonblast,icebeam,protect'],
  'Tapu Lele':['Choice Specs','Psychic Surge','fast','psychic,moonblast,thunderbolt,dazzlinggleam'],
  'Tapu Bulu':['Miracle Seed','Grassy Surge','adamant','woodhammer,hornleech,superpower,protect'],
  Kangaskhan:['Kangaskhanite','Scrappy','jolly','fakeout,doubleedge,lowkick,suckerpunch'],
  Metagross:['Metagrossite','Clear Body','jolly','ironhead,icepunch,stompingtantrum,protect'],
  Salamence:['Salamencite','Intimidate','fast','hypervoice,dracometeor,flamethrower,protect'],
  Charizard:['Charizardite Y','Blaze','fast','heatwave,overheat,solarbeam,protect'],
  Gardevoir:['Gardevoirite','Trace','special','hypervoice,psychic,shadowball,protect'],
  Cresselia:['Iapapa Berry','Levitate','bulky','trickroom,psychic,icebeam,helpinghand'],
  Amoonguss:['Black Sludge','Regenerator','bulky','spore,ragepowder,gigadrain,protect'],
  Porygon2:['Eviolite','Download','modest','trickroom,icebeam,thunderbolt,recover'],
  Heatran:['Shuca Berry','Flash Fire','special','heatwave,earthpower,flashcannon,protect'],
  Tyranitar:['Choice Band','Sand Stream','offense','rockslide,crunch,icepunch,lowkick'],
  Excadrill:['Focus Sash','Sand Rush','jolly','earthquake,rockslide,ironhead,protect'],
  Ludicolo:['Mystic Water','Swift Swim','special','fakeout,hydropump,gigadrain,icebeam'],
  Pelipper:['Focus Sash','Drizzle','fast','hurricane,scald,tailwind,wideguard'],
  Aegislash:['Leftovers','Stance Change','modest','shadowball,flashcannon,wideguard,kingsshield'],
  Snorlax:['Aguav Berry','Gluttony','adamant','doubleedge,highhorsepower,firepunch,protect'],
  Zapdos:['Sitrus Berry','Pressure','modest','thunderbolt,heatwave,tailwind,roost'],
  Milotic:['Adrenaline Orb','Competitive','modest','scald,icebeam,icywind,recover'],
  Kartana:['Assault Vest','Beast Boost','jolly','leafblade,smartstrike,sacredsword,knockoff'],
};
const rosters=[
  ['Incineroar','Tapu Fini','Metagross','Landorus-Therian'],
  ['Kangaskhan','Cresselia','Heatran','Landorus-Therian'],
  ['Salamence','Tapu Koko','Amoonguss','Aegislash'],
  ['Tapu Lele','Metagross','Zapdos','Incineroar'],
  ['Charizard','Landorus-Therian','Tapu Koko','Cresselia'],
  ['Tyranitar','Excadrill','Salamence','Tapu Bulu'],
  ['Pelipper','Ludicolo','Metagross','Tapu Koko'],
  ['Porygon2','Snorlax','Amoonguss','Gardevoir'],
  ['Incineroar','Gardevoir','Amoonguss','Tapu Bulu'],
  ['Zapdos','Kartana','Milotic','Kangaskhan'],
  ['Tapu Lele','Aegislash','Charizard','Porygon2'],
  ['Cresselia','Tyranitar','Heatran','Tapu Fini'],
];
function field() {
  const out=[];
  for (const team of rosters) for(const order of [[0,1,2,3],[2,0,3,1]]) {
    const group=order.map(i=>{
      const name=team[i];
      return set(name,...opponents[name]);
    });
    out.push({id:'G'+String(out.length+1).padStart(2,'0'),packed:pack(group),team:group});
  }
  return out;
}
const sources={
  Froslass:['Cursed Body','Wide Lens','chill','frostbreath,icywind,shadowball,icebeam'],
  Cryogonal:['Levitate','Wide Lens','chill','frostbreath,icywind,freezedry,icebeam'],
  Smeargle:['Own Tempo','Choice Scarf','chill','frostbreath,spore,followme,superfang'],
  Glalie:['Inner Focus','Choice Scarf','jolly','frostbreath,icefang,crunch,ironhead'],
};
const allies={
  Krookodile:['Yache Berry','jolly','powertrip,rockslide,earthquake,protect'],
  Primeape:['Sitrus Berry','jolly','closecombat,rockslide,earthquake,protect'],
  Tauros:['Sitrus Berry','offense','doubleedge,rockslide,earthquake,protect'],
  Crabominable:['Sitrus Berry','adamant','icehammer,closecombat,earthquake,protect'],
  Camerupt:['Sitrus Berry','adamant','ironhead,rockslide,earthquake,protect'],
};
function list() {
  const result=[];
  for(const right of Object.keys(allies)) for(const left of Object.keys(sources)) {
    for(const style of left==='Froslass'?['lens','button']:['base']) {
      result.push({id:'M'+String(result.length+1).padStart(3,'0'),left,right,style,third:'Mawile'});
    }
  }
  return result;
}
function team(r) {
  const [ability,item,nature,moves]=sources[r.left];
  const [held,profile,attacks]=allies[r.right];
  const team=[
    set(r.left,r.style==='button'?'Eject Button':item,ability,nature,moves,{spa:0}),
    set(r.right,held,'Anger Point',profile,attacks),
    set('Mawile','Mawilite','Intimidate','adamant','psychup,ironhead,playrough,suckerpunch'),
    set('Tapu Koko','Life Orb','Electric Surge','fast','thunderbolt,dazzlinggleam,grassknot,protect'),
  ];
  const modes=['plain','hit','switch','psych','wait','quake','quakePsych','quakeGuard','both'];
  return {...r,family:'anger',trigger:'frostbreath',team,packed:pack(team),modes};
}
function mega(s,a) {
  for (const [i,q] of s.active.entries()) if (active(q) && s.activeRequest.active[i]?.canMegaEvo && a[i].startsWith('move ')) {
    a[i]+=' mega';break;
  }
  return a;
}
function blue(b,p,m,leads) {
  const s=b.p1;
  const a=base(s);
  const [l,r]=leads;
  const lead=s.active[0],ready=r===s.active[1] && active(r);
  const together=ready && active(l) && l===lead;
  const boosted=ready && r.boosts.atk>=4;
  const quake=m.startsWith('quake')||m==='both';
  if(m!=='plain' && b.turn===1 && together && can(s,0,'frostbreath')) {
    a[0]='move frostbreath -2';
    a[1]=quake?'move earthquake':attack(s,1,new Set(['earthquake']),false,projected(s,a,null));
  } else if(boosted) {
    const recipient=reserve(s).find(q=>q.species.id==='mawile');
    if(b.turn===2 && together && !l.trapped && ['switch','psych'].includes(m) && recipient) a[0]=swap(recipient);
    if(active(lead) && lead.species.baseSpecies==='Mawile' && b.turn<=4 && lead.boosts.atk<4) {
      if(['psych','wait','quakePsych','both'].includes(m) && can(s,0,'psychup')) a[0]='move psychup -2';
      if((m==='both'||m==='quakeGuard') && !lead.activeMoveActions && can(s,1,'protect')) a[1]='move protect';
    }
  }
  return mega(s,a);
}
function red(b,opp) {return mega(b.p2,counter(b,opp));}
function simulate(p,opponent,mode,seed,trace=false) {
  const game=play(p,opponent,mode,seed,{formatid,blue,red,trace});
  return witness(game,p);
}
function scenarios() {
  return field().map((board,i)=>({board,sample:seeds(Series,i,4).map((seed,j)=>({seed,opponent:{...board,aware:!!(j%2)}}))}));
}
module.exports={list,team,simulate,field,scenarios,Series};
if(require.main===module) {
  const [dir,shard,shards,ids,board,mode,rep]=process.argv.slice(2);
  const cases=list();
  if(dir==='check') {
    const errors=new Set();
    for(const r of cases) try{team(r);}catch(e){errors.add(e.message);}
    for(const group of rosters) try{pack(group.map(q=>set(q,...opponents[q])));}catch(e){errors.add(e.message);}
    if(errors.size)throw Error([...errors].join('\n'));
    console.log(cases.length,'leads',field().length,'opposing selections');
  } else if(dir==='paste') console.log(paste(team(cases.find(r=>r.id===shard)).team));
  else {
    const fixtures=scenarios();
    if(board) {
      const p=team(cases.find(r=>r.id===ids));
      const {seed,opponent}=fixtures.find(f=>f.board.id===board).sample[rep-1];
      console.log(simulate(p,opponent,mode,seed,true));
    } else batch({dir,shard,shards,ids,cases},r=>{
      const p=team(r);
      return run({dir,id:p.id,series:Series,fixtures,modes:p.modes,resume:process.env.RESUME==='1',
        simulate:(...args)=>simulate(p,...args)});
    });
  }
}
