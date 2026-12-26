'use strict';
const {make,validate,paste}=require('./rules.cjs');
const templates={
  audino:['Audino','Audinite','Regenerator','Modest:14/0/0/32/0/20','simplebeam,drainingkiss,dazzlinggleam,helpinghand'],
  dozo:['Dondozo','Leftovers','Unaware','strong','curse,liquidation,orderup,earthquake'],
  fish:['Tatsugiri','Toxic Orb','Commander','Naive:2/0/0/32/0/32','endure,muddywater,dragonpulse,helpinghand'],
  bird:['Flamigo','White Herb','Costar','jolly','closecombat,bravebird,wideguard,throatchop'],
  flower:['Floette-Eternal','Choice Specs','Symbiosis','Naive:0/0/2/32/0/32','petalblizzard,moonblast,dazzlinggleam,lightofruin'],
  frog:['Greninja','Weakness Policy','Battle Bond','Modest:22/0/0/32/0/12','surf,darkpulse,icebeam,watershuriken'],
  tiger:['Incineroar','Sitrus Berry','Intimidate','strong','fakeout,flareblitz,darkestlariat,partingshot'],
  snow:['Froslass','Wide Lens','Cursed Body','Jolly:32/2/0/0/0/32','frostbreath,poltergeist,iceshard,psychup'],
  crab:['Crabominable','Sitrus Berry','Anger Point','strong','drainpunch,rockslide,machpunch,protect'],
  camel:['Camerupt','Sitrus Berry','Anger Point','strong','flareblitz,rockslide,highhorsepower,protect'],
  teeth:['Mawile','Mawilite','Intimidate','strong','psychup,ironhead,playrough,suckerpunch'],
  octopus:['Grapploct','Sitrus Berry','Limber','strong','octolock,drainpunch,suckerpunch,protect'],
  snake:['Serperior','Leftovers','Contrary','fast','leafstorm,dragonpulse,gigadrain,protect'],
  shadow:['Gengar','Gengarite','Cursed Body','fast','shadowball,sludgebomb,perishsong,protect'],
  illusion:['Zoroark-Hisui','Focus Sash','Illusion','fast','shadowball,hypervoice,flamethrower,focusblast'],
  ice:['Glalie','Glalitite','Inner Focus','jolly','explosion,bodyslam,iceshard,crunch'],
  healer:['Pawmot','Focus Sash','Volt Absorb','strong','revivalblessing,closecombat,doubleshock,protect'],
  ghost:['Basculegion','Life Orb','Adaptability','jolly','lastrespects,wavecrash,aquajet,crunch'],
  maid:['Indeedee-F','Psychic Seed','Psychic Surge','wall','followme,psychic,helpinghand,dazzlinggleam'],
  magician:['Gengar','Focus Sash','Cursed Body','fast','skillswap,shadowball,sludgebomb,protect'],
  lamp:['Chandelure','Air Balloon','Flash Fire','bulky','memento,heatwave,shadowball,energyball'],
  armor:['Golisopod','Golisopite','Emergency Exit','strong','ironhead,leechlife,suckerpunch,bulkup'],
  coach:['Pawmot','Sitrus Berry','Iron Fist','jolly','coaching,closecombat,doubleshock,icepunch'],
  cotton:['Whimsicott','Focus Sash','Prankster','fast','beatup,moonblast,tailwind,protect'],
  black:['Absol','Absolite Z','Justified','jolly','nightslash,brutalswing,rockslide,closecombat'],
  drum:['Rillaboom','Miracle Seed','Grassy Surge','strong','brutalswing,fakeout,grassyglide,woodhammer'],
  volcano:['Camerupt','Charcoal','Solid Rock','bulky','eruption,heatwave,earthpower,flashcannon'],
};
const set=key=>make(...templates[key]);
const common=['plain','standard'];
const plans=[
  ['V001','sushi','audino dozo fish bird','direct,join,simple,boost,prepare,stack,scrappy,noPoison','stack'],
  ['V002','bond','flower frog bird tiger','splash,gift,bond,torrent,scrappy,guard','bond'],
  ['V003','anger','snow crab teeth bird','hit,wait,manual,psych,guard,both,fan,scrappy','both'],
  ['V004','lock','octopus snake shadow illusion','lock,stall,wall,overgrow,song,lockSong','lock'],
  ['V005','revive','ice healer ghost maid','once,return,twice,hold,select','twice'],
  ['V006','swap','magician lamp armor coach','early,direct,donate,swap,bulk,fort,coach','swap'],
  ['V007','justice','cotton black drum volcano','late,premature,hold,after,swing,cover','after'],
  ['V008','anger','snow camel teeth bird','hit,wait,manual,psych,guard,both,fan,scrappy','both'],
  ['V009','justice','drum black cotton volcano','late,premature,hold,after,swing,cover','after'],
];
function list() {
  return plans.map(([id,family,keys,extra,selected])=>({id,family,keys:keys.split(' '),modes:common.concat(extra.split(',')),selected}));
}
function standard(p,team) {
  const [a,b]=team;
  switch(p.family) {
    case 'sushi':
      team[0]=make('Audino','Audinite','Regenerator','bulky','helpinghand,drainingkiss,dazzlinggleam,healpulse');
      team[2].item='Focus Sash';break;
    case 'bond':
      team[0]=make('Floette-Eternal','Focus Sash','Symbiosis','fast','moonblast,dazzlinggleam,lightofruin,energyball');
      team[1]=make('Greninja','Life Orb','Battle Bond','fast','hydropump,icebeam,darkpulse,watershuriken');break;
    case 'anger':
      team[0]=make('Froslass','Focus Sash','Cursed Body','fast','icebeam,shadowball,icywind,thunderbolt');
      b.ability=p.id==='V003'?'Iron Fist':'Solid Rock';
      if(b.species==='Camerupt')team[1]=make('Camerupt',b.item,b.ability,'bulky','heatwave,earthpower,flashcannon,protect');
      team[2].moves[0]='Rock Slide';break;
    case 'lock':a.moves[0]='Ice Punch';break;
    case 'revive':
      a.moves[0]='Earthquake';
      team[1]=make('Pawmot','Focus Sash','Iron Fist','jolly','machpunch,icepunch,closecombat,doubleshock');break;
    case 'swap':
      a.moves[0]='Icy Wind';
      team[1]=make('Chandelure','Choice Scarf','Flash Fire','special','overheat,heatwave,shadowball,energyball');break;
    case 'justice':
      if (a.species==='Rillaboom') a.moves[0]='High Horsepower';
      else a.moves[0]='Energy Ball';
      b.moves[1]='Shadow Claw';break;
    default:throw Error(p.family);
  }
}
function configure(p,mode) {
  const team=p.keys.map(set);
  let order='1234';
  if(mode==='standard')standard(p,team);
  if(mode==='overgrow')team[1].ability='Overgrow';
  if(mode==='torrent')team[1].ability='Torrent';
  if(mode==='scrappy')team.find(s=>s.species==='Flamigo').ability='Scrappy';
  if(mode==='noPoison')team[2].item='Focus Sash';
  if(p.family==='sushi'){
    if(mode==='direct')order='3214';
    if(['prepare','stack','scrappy','noPoison'].includes(mode))order='3124';
  }
  if(p.family==='swap'&&mode==='direct')order='3214';
  return {...p,mode,order,...validate(team)};
}
function entry(row) {
  return {row,variants:new Map(row.modes.map(m=>[m,configure(row,m)]))};
}
function show(plan,six=false) {
  const choice=[...plan.order].map(i=>plan.team[+i-1]);
  return paste(six?choice.concat(plan.six.slice(4)):choice);
}
module.exports={set,list,entry,configure,show,standard,templates};
if(require.main===module) {
  const [id,mode,len]=process.argv.slice(2);
  if(id) {
    const row=list().find(p=>p.id===id);
    if (!row||!row.modes.includes(mode||row.selected))throw Error('Unknown team or arm');
    console.log(show(configure(row,mode||row.selected),len==='6'));
  } else {
    const errors=new Set();
    for(const p of list())for(const m of p.modes)try{configure(p,m);}catch(e){errors.add(e.message);}
    if(errors.size)throw Error([...errors].join('\n'));
    console.log(list().length,'plans',list().reduce((s,p)=>s+p.modes.length,0),'arms');
  }
}
