// Perish Song + an allied hit on a singer holding Eject Button. The first
// reserve is Gothitelle. A separate arm lets opponents trigger the button.
const {make,pack,paste}=require('./catalog.cjs');
const {hasMove:can,attack}=require('./attack.cjs');
const {base,wait,flee,reserve,timer,swap,endgame}=require('./policy.cjs');
const {active,fakeable,counter}=require('./counter.cjs');
const {play}=require('./play.cjs');
const {scenarios,batch,run}=require('./validate.cjs');
const {measure}=require('./events.cjs');
const {lookup}=require('./history.cjs');
const singing={
  Murkrow:['Prankster','wall','foulplay,snarl'],
  Mismagius:['Levitate','speed','shadowball,dazzlinggleam'],
  Misdreavus:['Levitate','speed','shadowball,icywind'],
  Gengar:['Cursed Body','speed','shadowball,sludgebomb'],
  Politoed:['Drizzle','speed','weatherball,muddywater'],
  Altaria:['Cloud Nine','speed','moonblast,dragonpulse'],
};
const support={
  'Electrode-Hisui':['bulletseed','electroweb,energyball'],
  Electrode:['thundershock','electroweb,thunderbolt'],
  'Kommo-o':['scaleshot','clangingscales,aurasphere'],
  Abomasnow:['bulletseed','icebeam,earthpower'],
  Bastiodon:['rockblast','bodypress,heavyslam'],
};
const combos=[
  ['Electrode-Hisui',['Murkrow','Gengar','Mismagius','Misdreavus']],
  ['Electrode',['Murkrow','Gengar','Mismagius','Misdreavus']],
  ['Kommo-o',['Murkrow','Mismagius','Gengar','Misdreavus']],
  ['Abomasnow',['Murkrow','Mismagius','Gengar','Politoed','Altaria']],
  ['Bastiodon',['Murkrow','Mismagius','Misdreavus','Politoed']],
];
function catalog() {
  const all=[], history=lookup();
  for(const [left,targets] of combos) for(const right of targets) {
    const {band,peak}=history.get(left+'/'+right);
    const ball=left.startsWith('Electrode');
    const variants=ball ? ['guard','blast','pivot'] : ['guard'];
    for (const style of variants) {
      const id='P'+String(all.length+1).padStart(3,'0');
      all.push({id,family:'eject',style,left,right,band,peak});
    }
  }
  return all;
}
function team(row) {
  const {left,right,style}=row;
  const [trigger,attacks]=support[left];
  const [ability,profile,options]=singing[right];
  const crow=right==='Murkrow';
  const ball=left.startsWith('Electrode');
  const blast=style==='blast';
  // Ensure Perish Song normally goes first even for base 150 Speed Electrode.
  const slow=right==='Misdreavus' && ball;
  const nature=slow?['Quiet',252,0,4,252,0,0]:crow&&ball?'fast':left==='Bastiodon'?'wall':'modest';
  const item=blast?'Normal Gem':ball?'Covert Cloak':left==='Kommo-o'?'Throat Spray':'Leftovers';
  const chosen=style==='pivot'?'voltswitch':trigger;
  const a=make(left,item,'Soundproof','Ghost',nature,
    chosen+','+(blast?'explosion,thunderbolt':attacks)+',protect',slow?{spe:0,atk:0}:{atk:0});
  const b=make(right,'Eject Button',ability,'Ghost',profile,'perishsong,protect,'+options);
  const goth=make('Gothitelle','Sitrus Berry','Shadow Tag','Dark','bulky','fakeout,psychic,protect,foulplay');
  const last=make('Basculegion','Choice Band',right==='Politoed'?'Swift Swim':'Adaptability','Ghost','offense',
    'lastrespects,wavecrash,aquajet,crunch');
  const team=[a,b,goth,last];
  const modes=blast?['plain','song','core','burst']:['plain','song','core'];
  return {...row,trigger:chosen,tera:1,team,modes,packed:pack(structuredClone(team))};
}
function tactics(b,plan,mode,leads) {
  const s=b.p1, foe=s.foe.active.filter(active);
  const a=base(s,b.turn===1?1:-1);
  if (b.turn===1) {
    if (plan.style==='pivot') {
      const t=foe.find(q=>!q.hasType('Ground') && !q.hasAbility(['voltabsorb','lightningrod','motordrive']));
      if (mode==='core' && t) a[0]='move voltswitch '+(t.position+1);
      if (mode!=='core' && a[0].startsWith('move voltswitch')) a[0]=attack(s,0,new Set(['voltswitch']));
    } else if (mode==='core' || mode==='burst') a[0]='move '+plan.trigger+' -2';
    if (mode!=='plain') a[1]='move perishsong';
    a[1]+=' terastallize';
    return a;
  }
  if (mode==='plain') return a;
  const counting=foe.filter(timer);
  const goth=reserve(s).find(p=>p.species.id==='gothitelle');
  if (counting.length) {
    const next=Math.min(...counting.map(timer));
    const target=foe.find(p=>fakeable(foe,p,b.field));
    for (const [i,p] of s.active.entries()) {
      if (!active(p)) continue;
      if (p===leads[1] && timer(p) && !p.trapped && next>1) {
        const sub=goth || reserve(s).find(t=>t.hasAbility('soundproof'));
        if (sub) { a[i]=swap(sub); continue; }
      }
      if (p.species.id==='gothitelle' && !p.activeMoveActions && can(s,i,'fakeout') && target) {
        a[i]='move fakeout '+(target.position+1);
      } else if ((next%2===1 || p.species.id==='gothitelle') && wait(s,i)) a[i]='move protect';
    }
  } else {
    endgame(s,a);
    if (mode==='burst' && s.active[0]===leads[0] && leads[0].hp && can(s,0,'explosion') &&
        !foe.every(p=>p.hasType('Ghost'))) {
      const partner=s.active[1];
      if (!partner?.hp || partner.hasType('Ghost') || wait(s,1)) {
        a[0]='move explosion';
        if (partner?.hp && !partner.hasType('Ghost')) a[1]='move protect';
      }
    }
  }
  flee(s,a,1);
  return a;
}
function simulate(plan,opponent,mode,seed,trace=false) {
  const g=play(plan,opponent,mode,seed,{blue:tactics,red:counter,trace});
  return measure(g,plan);
}
module.exports={catalog,team,tactics,simulate};
if (require.main===module) {
  const [dir,shard,shards,ids,board,mode,rep]=process.argv.slice(2);
  if (dir==='paste') console.log(paste(team(catalog().find(r=>r.id===shard)).team));
  else {
    const series=3,fixtures=scenarios('tune',4,series);
    if (board) {
      const p=team(catalog().find(r=>r.id===ids));
      const {opponent,seed}=fixtures.find(f=>f.board.id===board).sample[rep-1];
      if (!p.modes.includes(mode)) throw Error(mode);
      console.log(simulate(p,opponent,mode,seed,true));
    } else batch({dir,shard,shards,ids,cases:catalog()},row=>{
      const p=team(row);
      return run({dir,id:p.id,series,fixtures,modes:p.modes,resume:process.env.RESUME==='1',
        simulate:(opp,m,seed)=>simulate(p,opp,m,seed)});
    });
  }
}
