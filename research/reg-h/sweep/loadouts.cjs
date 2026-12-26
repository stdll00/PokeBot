const {Dex}=require('@pkmn/sim');
const {make,pack}=require('./catalog.cjs');
const {templates}=require('./field.cjs');
const {rows,makePlan}=require('./validate.cjs');
const {lookup}=require('./history.cjs');
const {prior}=require('./compare.cjs');
const original=new Map(rows().map(r=>[r.id,r]));
const selected=[
  'E001','E005','E028','E029','E032','E059','E064','E073','E074','E077','E109','E122','E127','E131',
  'E172','E185','E196','E200','E218','E320','E330','E341','E353','E686','E688','E706','E824','E830','E831',
  'E570','E604','S171','S175','S266','S273','S285','S296','S303','S015','S017','E918','E938','E947','E977',
];
const backs={
  base:['Gengar','Kommo-o'],
  armor:['Dragonite','Kingambit'],
  grass:['Rillaboom','Sneasler'],
  copy:['Flamigo','Kingambit'],
};
function lineup(key) {
  if (key==='base') return makePlan(original.get('E032')).team.slice(2);
  return backs[key].map(n=>{
    if (n==='Flamigo') return make(n,'White Herb','Costar','Flying','jolly','closecombat,bravebird,throatchop,feint');
    const set=structuredClone(templates.get(n));
    if (n==='Sneasler') set.item='Grassy Seed';
    return set;
  });
}
function reset(set,profile,ivs) {
  Object.assign(set,make(set.species,set.item,set.ability,set.teraType,profile,set.moves.join(','),ivs));
}
function change(set,from,to) {
  const i=set.moves.findIndex(m=>Dex.moves.get(m).id===from);
  if (i>=0) set.moves[i]=Dex.moves.get(to).name;
}
function offense(p) {
  const [a,b]=p.team;
  if (p.trigger==='fling' && a.species==='Sceptile') a.ability='Unburden';
  if (['fling','beatup','aquajet','bulldoze','brutalswing'].includes(p.trigger) && a.nature==='Jolly') {
    reset(a,'jolly');
  }
  if (p.trigger==='frostbreath' && a.species==='Cryogonal') reset(a,'fast');
  if (a.species==='Misdreavus' && p.trigger==='shadowsneak') a.item='Eviolite';
  if (b.species==='Dudunsparce') change(b,'shadowball','earthpower');
  if (p.family==='boom-revive' && a.species==='Skuntank') change(a,'suckerpunch','doubleedge');
}
function delay(p) {
  const [a,b]=p.team;
  for(const set of [a,b]) {
    if (!set.moves.includes('Protect') && !set.item.startsWith('Choice') && set.item!=='Assault Vest') {
      const last=set.moves[3];
      change(set,Dex.moves.get(last).id,'protect');
    }
  }
}
// Alternative attacking sets for the same four species. Keep the two reserves.
const alternatives={
  Dudunsparce:['Throat Spray','Serene Grace','Normal','special','hypervoice,earthpower,icebeam,flamethrower'],
  Dunsparce:['Eviolite','Serene Grace','Normal','modest','hypervoice,earthpower,icebeam,flamethrower'],
  Armarouge:['Life Orb','Flash Fire','Fire','special','heatwave,armorcannon,psychic,aurasphere'],
  Ceruledge:['Clear Amulet','Flash Fire','Fire','jolly','bitterblade,shadowsneak,closecombat,shadowclaw'],
  Polteageist:['Focus Sash','Weak Armor','Ghost','fast','shadowball,gigadrain,storedpower,shellsmash'],
  Primeape:['Eviolite','Defiant','Fighting','jolly','ragefist,closecombat,rockslide,drainpunch'],
  Palossand:['Life Orb','Water Compaction','Ground','modest','earthpower,shadowball,gigadrain,sludgebomb'],
  Dachsbun:['Leftovers','Well-Baked Body','Fighting','press','bodypress,playrough,crunch,stompingtantrum'],
  Rabsca:['Sitrus Berry','Telepathy','Psychic','modest','psychic,bugbuzz,earthpower,dazzlinggleam'],
  Pawmot:['Punching Glove','Volt Absorb','Electric','jolly','fakeout,closecombat,icepunch,thunderpunch'],
  Houndstone:['Spell Tag','Fluffy','Ghost','adamant','lastrespects,playrough,shadowsneak,bodypress'],
};
const moves={
  Sceptile:'leafstorm,dragonpulse,focusblast,vacuumwave',
  Jumpluff:'tailwind,leafstorm,pollenpuff,dazzlinggleam',
  Ambipom:'fakeout,tripleaxel,knockoff,acrobatics',
  Floatzel:'wavecrash,icespinner,crunch,aquajet',
  Sneasel:'fakeout,knockoff,tripleaxel,lowkick',
  Hawlucha:'acrobatics,closecombat,rockslide,throatchop',
  Gardevoir:'dazzlinggleam,psychic,moonblast,shadowball',
  Beartic:'closecombat,iciclecrash,rockslide,aquajet',
  Cryogonal:'freezedry,icywind,flashcannon,icebeam',
  Tinkaton:'fakeout,gigatonhammer,knockoff,playrough',
  Jolteon:'shadowball,alluringvoice,thunderbolt,thunder',
  Golem:'highhorsepower,rockslide,doubleedge,bodypress',
  Metagross:'ironhead,psychicfangs,stompingtantrum,bulletpunch',
  Skuntank:'gunkshot,knockoff,suckerpunch,doubleedge',
};
function standard(p) {
  const team=structuredClone(p.team);
  const [a,b]=team;
  if (alternatives[b.species]) team[1]=make(b.species,...alternatives[b.species]);
  if (moves[a.species]) a.moves=moves[a.species].split(',').map(m=>Dex.moves.get(m).name);
  if (a.item==='Salac Berry' || a.item==='Covert Cloak' || a.item==='Wide Lens' || a.item==='Normal Gem') {
    a.item=({Sceptile:'White Herb',Hawlucha:'White Herb',Ambipom:'Wide Lens',Gardevoir:'Choice Scarf',
      Sneasel:'Focus Sash',Jumpluff:'Covert Cloak',Jolteon:'Choice Specs',Misdreavus:'Eviolite'})[a.species] || 'Focus Sash';
  }
  if (a.species==='Sceptile') a.ability='Unburden';
  if (a.species==='Cryogonal') reset(a,'fast');
  if (a.species==='Beartic' || a.nature==='Jolly') reset(a,'jolly');
  if (b.species.startsWith('Basculegion')) team[1].teraType='Water';
  const tera=1;
  noDuplicateItems(team,[2,3,1,0]);
  return {team,tera,packed:pack(structuredClone(team))};
}
function noDuplicateItems(team,order=[1,0,2,3]) {
  const used=new Set();
  for(const i of order) {
    const set=team[i];
    if (used.has(set.item)) {
      set.item=['Focus Sash','Covert Cloak','Sitrus Berry','Lum Berry'].find(x=>!used.has(x));
    }
    used.add(set.item);
  }
}
function loadout(id,parent,bench,variant) {
  const p=makePlan(original.get(parent));
  p.team=p.team.slice(0,2).concat(lineup(bench));
  if (variant!=='initial') offense(p);
  if (variant==='guard') delay(p);
  if (variant==='petaya') p.team[0].item='Petaya Berry';
  if (variant==='max') p.team[0].item='Choice Band';
  if (variant==='coat') p.team[0].item='Covert Cloak';
  if (variant==='speed') reset(p.team[1],'fast');
  noDuplicateItems(p.team);
  const alt=standard(p);
  return {...p,id,parent,bench,variant,alt,packed:pack(structuredClone(p.team))};
}
function specs() {
  const h=lookup(),data=[];
  function add(parent,bench,variant) {
    const {family,left,right}=original.get(parent);
    const {peak,band}=h.get(left+'/'+right);
    const id='L'+String(data.length+1).padStart(3,'0');
    data.push({id,parent,bench,variant,family,left,right,band,peak,reference:prior(original.get(parent))});
  }
  for(const id of selected) {
    for (const bench of ['armor','grass']) add(id,bench,'power');
    const {family}=original.get(id);
    if (['salac','beat-armor','crit-rage','ground-charge','jet-sand','sneak'].includes(family)) add(id,'copy','power');
    if (['salac','crit-rage','sneak'].includes(family)) add(id,'armor','guard');
    if (['boom-revive','boom-last','boom-pawmot'].includes(family)) add(id,'armor','max');
  }
  for(const id of ['E032','E122','E127','E001','E077','E073']) {
    add(id,'base','power');
    add(id,'armor','petaya');
    add(id,'armor','speed');
  }
  for(const id of ['S273','S285','S017','E938','E122','E032','E341','S175','E831']) add(id,'base','initial');
  return data;
}
const config=row=>loadout(row.id,row.parent,row.bench,row.variant);
function sets() {return specs().flatMap(r=>{const p=config(r);return p.team.concat(p.alt.team);});}
module.exports={lineup,selected,loadout,config,specs,standard,sets};
if(require.main===module) {
  const arg=process.argv[2];
  const problems=new Set();
  for(const r of specs().filter(r=>!arg||arg===r.id)) {
    try {
      const p=config(r);
      if (arg) console.log(require('./catalog.cjs').paste(process.argv[3]==='standard'?p.alt.team:p.team));
    } catch(e){problems.add(e.message);}
  }
  if (problems.size) throw Error([...problems].join('\n'));
  if (!arg) console.log('Validated '+specs().length+' variants and their controls');
}
