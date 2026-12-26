// Three extensions probe the value of passing a second item, copying boosts,
// or using an explosion to power Last Respects. See CHAINS.md for controls.
const path=require('node:path');
const {Dex}=require('@pkmn/sim');
const {make,pack,paste,targets,partner,sound}=require('./catalog.cjs');
const {recipients}=require('./extensions.cjs');
const {rows,makePlan,scenarios,run,batch}=require('./validate.cjs');
const {csv,loadCSV}=require('./stats.cjs');
const {snapshots,snapshot,history}=require('./history.cjs');
const {measure}=require('./events.cjs');
const {play}=require('./play.cjs');
const {flee,base,swap,reserve,endgame}=require('./policy.cjs');
const {projected,anticipate}=require('./forecast.cjs');
const {hasMove:can,attack}=require('./attack.cjs');
const {counter,active,fakeable}=require('./counter.cjs');
const source=new Map(rows().map(r=>[r.id,r]));
const giftTargets={
  ...recipients,
  Archaludon:['Weakness Policy','Stamina','Water','modest','bodypress,flashcannon,dragonpulse,darkpulse'],
  Metagross:['Weakness Policy','Clear Body','Water','offense','ironhead,psychicfangs,stompingtantrum,bulletpunch'],
  Magnezone:['Weakness Policy','Sturdy','Water','special','thunderbolt,flashcannon,electroweb,bodypress'],
  Klawf:['Weakness Policy','Anger Shell','Water','jolly','rockslide,highhorsepower,knockoff,stompingtantrum'],
  Mudsdale:['Weakness Policy','Stamina','Ground','adamant','bodypress,highhorsepower,heavyslam,rockslide'],
  Annihilape:['Weakness Policy','Defiant','Water','jolly','ragefist,drainpunch,closecombat,rockslide'],
};
const helper={
  Noivern:['Focus Sash','Telepathy','Ghost','fast','tailwind,airslash,dracometeor,heatwave'],
  Medicham:['Focus Sash','Telepathy','Ghost','jolly','feint,helpinghand,closecombat,psychocut'],
  Sableye:['Focus Sash','Prankster','Ghost','bulky','feint,helpinghand,fakeout,knockoff'],
  Rabsca:targets.Rabsca,
};
function catalog(dir) {
  const out=[];
  const data=snapshots.map(([m])=>[m,snapshot(dir,m)]);
  function add(family,left,right,style,item='',parent='') {
    const {peak,band,directions,both}=history(left,right,data);
    out.push({id:'C'+String(out.length+1).padStart(3,'0'),family,left,right,style,item,parent,peak,band,directions,both});
  }
  for (const item of ['Choice Scarf','Life Orb']) {
    for(const m of ['bulldoze','earthquake']) {
      for(const b of ['Armarouge','Ceruledge','Bellibolt','Archaludon','Metagross','Magnezone','Klawf']) {
        add('gift','Oranguru',b,m,item);
      }
    }
    for(const b of ['Armarouge','Ceruledge','Kilowattrel','Archaludon','Mudsdale','Klawf','Annihilape']) {
      add('gift','Florges',b,'petalblizzard',item);
    }
  }
  for(const id of ['E001','E032','E055','E073','E127','E172','E244','E320','E341','E353',
    'E688','S175','S273','S279','S296','S266','S017','S260','E200','E185']) {
    const p=source.get(id);
    if (p.family==='boom-revive') continue;
    add('costar',p.left,p.right,p.family,'',id);
  }
  for(const left of ['Golem','Golem-Alola','Shiftry','Metagross','Drifblim','Weezing-Galar','Skuntank','Garganacl']) {
    for(const right of Object.keys(helper)) add('last',left,right,right==='Rabsca'?'revive':right==='Noivern'?'speed':'cover');
  }
  return out;
}
function list() {return loadCSV(path.join(__dirname,'chains.csv'));}
function flamingo() {
  return make('Flamigo','White Herb','Costar','Flying','jolly','closecombat,bravebird,throatchop,feint');
}
function back() {return [flamingo(),sound('Kommo-o')];}
function gift(r) {
  const ape=r.left==='Oranguru';
  const moves=r.style+(ape?',psychic,shadowball,instruct':',moonblast,dazzlinggleam,pollenpuff');
  const a=make(r.left,r.item,'Symbiosis','Ground','fast',moves);
  const b=make(r.right,...giftTargets[r.right]);
  b.item='Weakness Policy';
  if (!ape) b.teraType='Water';
  const tera=ape?(r.right==='Bellibolt'?0:-1):1;
  const modes=ape?['plain','once','core','instruct','noGift','pass']:['plain','core','noGift','pass'];
  return {team:[a,b,...back()],tera,trigger:r.style,modes};
}
function copy(r) {
  const p=makePlan(source.get(r.parent));
  const team=p.team.slice(0,2).concat(back());
  if (team[1].item==='White Herb') team[2].item='Focus Sash';
  return {team,trigger:p.trigger,tera:p.tera,modes:['plain','once','pass','scrappy']};
}
function finale(r) {
  const a=partner(r.left,'explosion');
  if (r.style==='speed') a.item='Choice Band';
  if (r.left==='Golem-Alola' && r.right!=='Sableye') {
    a.ability='Galvanize'; a.teraType='Electric';
  }
  const b=make(r.right,...helper[r.right]);
  const fish=make('Basculegion','Mystic Water','Swift Swim','Ghost','offense','wavecrash,lastrespects,aquajet,crunch');
  const frog=make('Politoed','Damp Rock','Drizzle','Grass','modest','weatherball,icebeam,perishsong,protect');
  const modes=['plain','core','select'];
  if (r.style==='revive') modes.push('once');
  if (r.style==='cover') modes.push('help','feint');
  if (r.style==='speed') modes.push('tailwindOnly');
  return {team:[a,b,fish,frog],tera:0,trigger:'explosion',modes};
}
function team(row) {
  const build={costar:copy,gift,last:finale}[row.family](row);
  const p={...row,...build};
  p.packed=pack(structuredClone(p.team));
  const alt=structuredClone(p.team);
  if (row.family==='gift') alt[0].ability=row.left==='Oranguru'?'Telepathy':'Flower Veil';
  if (row.family==='costar') alt[2].ability='Scrappy';
  p.control=pack(alt);
  return p;
}
function potential(p) {
  return Math.max(p.boosts.atk,p.boosts.spe)>=2 && p.hp>p.maxhp*.15;
}
function pass(s,a,leads) {
  const [l,r]=leads;
  const sub=reserve(s).find(p=>p.species.id==='flamigo');
  if (s.battle.turn===2 && sub && l===s.active[0] && r===s.active[1] && l.hp && r.hp &&
      !l.trapped && potential(r)) a[0]=swap(sub);
}
function give(b,p,mode,leads) {
  const s=b.p1;
  const tera=b.turn===1?p.tera:-1;
  const a=base(s,tera);
  if (b.turn===1 && !['plain','instruct'].includes(mode)) {
    a[0]='move '+p.trigger;
    const r=leads[1], forecast=projected(s,a,tera===1?r.teraType:null);
    if (forecast && mode!=='noGift') forecast.item=leads[0].item;
    a[1]=attack(s,1,null,tera===1,forecast);
  }
  if (b.turn===2 && ['core','noGift','instruct'].includes(mode) && can(s,0,'instruct') &&
      leads.every((q,i)=>q===s.active[i]&&q.hp) && leads[1].lastMove?.category!=='Status' && leads[1].lastMove) {
    a[0]='move instruct -2';
  }
  if (mode==='pass') pass(s,a,leads);
  if (tera>=0) a[tera]+=' terastallize';
  flee(s,a,1);
  return a;
}
function handoff(b,p,mode,leads) {
  const a=anticipate(b,p,mode==='plain'?'plain':'once',leads);
  if (mode==='pass' || mode==='scrappy') pass(b.p1,a,leads);
  return a;
}
// Read revealed movesets only. This rule never sees the opposing turn command.
function favorable(s) {
  const [source,helper]=s.active, foes=s.foe.active.filter(active);
  const type=source.hasAbility('galvanize')?'Electric':'Normal';
  const feint=helper?.hp && can(s,1,'feint');
  if (foes.some(t=>t.hasAbility('damp'))) return false;
  if (foes.some(t=>t.moves.includes('wideguard')) && !feint) return false;
  const open=foes.filter(t=>Dex.getImmunity(type,t) && Dex.getEffectiveness(type,t)>=0 &&
    (type!=='Electric'||!t.hasAbility(['lightningrod','voltabsorb','motordrive'])));
  return open.length===2 || (open.length===1 && (feint || source.hasItem('choiceband')));
}
function finish(b,p,mode,leads) {
  const s=b.p1, first=b.turn===1;
  const a=base(s,first?0:-1);
  const team=leads.every((q,i)=>q===s.active[i]&&q.hp);
  const foes=s.foe.active.filter(active);
  if (first) {
    const boom=mode!=='plain' && mode!=='tailwindOnly' && (mode!=='select'||favorable(s));
    if (p.style==='speed' && mode!=='plain') a[1]='move tailwind';
    if (boom) {
      a[0]='move explosion';
      if (p.style==='revive' && mode!=='once') a[1]='move revivalblessing';
      if (p.style==='cover') {
        const t=foes.find(t=>t.moves.includes('wideguard'))||foes.find(t=>t.moves.includes('protect'))||foes[0];
        const fake=foes.find(t=>fakeable(foes,t,b.field)&&t.moves.includes('fakeout'));
        if (mode==='feint' || (mode!=='help' && t.moves.includes('wideguard'))) a[1]='move feint '+(t.position+1);
        else if (mode!=='help' && fake && can(s,1,'fakeout')) a[1]='move fakeout '+(fake.position+1);
        else a[1]='move helpinghand -1';
      }
    }
    a[0]+=' terastallize';
  }
  if (p.style==='revive' && b.turn===2 && team && can(s,0,'explosion') &&
    b.log.some(l=>l.startsWith('|-heal|p1') && l.includes('Revival Blessing'))) a[0]='move explosion';
  const fish=s.active.findIndex(q=>q?.hp && q.species.id==='basculegion');
  if (fish>=0 && !b.field.isWeather('raindance')) {
    const frog=reserve(s).find(q=>q.species.id==='politoed');
    const mate=s.active[1-fish];
    if (frog && mate?.hp && !mate.trapped) a[1-fish]=swap(frog);
  }
  endgame(s,a);
  flee(s,a,1);
  return a;
}
function simulate(p,opponent,mode,seed,trace=false) {
  const plan=['noGift','scrappy'].includes(mode)?{...p,packed:p.control}:p;
  const blue={costar:handoff,gift:give,last:finish}[p.family];
  const g=play(plan,opponent,mode,seed,{blue,red:counter,trace});
  return measure(g,p);
}
const sets=()=>list().flatMap(r=>team(r).team);
module.exports={catalog,list,team,simulate,sets,give,handoff,finish};
if (require.main===module) {
  const [dir,shard,shards,ids,board,mode,rep]=process.argv.slice(2);
  if (dir==='catalog') {
    const out=catalog(shard);
    const errors=new Set();
    for (const r of out) try {team(r);} catch(e){errors.add(e.message);}
    if (errors.size) throw Error([...errors].join('\n'));
    csv(out);
  } else if (dir==='paste') console.log(paste(team(list().find(r=>r.id===shard)).team));
  else {
    const series=4,fixtures=scenarios('tune',2,series);
    if (board) {
      const p=team(list().find(r=>r.id===ids));
      const {opponent,seed}=fixtures.find(f=>f.board.id===board).sample[rep-1];
      if (!p.modes.includes(mode)) throw Error(mode);
      console.log(simulate(p,opponent,mode,seed,true));
    } else batch({dir,shard,shards,ids,cases:list()},row=>{
      const p=team(row);
      return run({dir,id:p.id,series,fixtures,modes:p.modes,resume:process.env.RESUME==='1',
        simulate:(opp,m,seed)=>simulate(p,opp,m,seed)});
    });
  }
}
