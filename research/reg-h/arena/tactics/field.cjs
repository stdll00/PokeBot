'use strict';
// Opponents: the site's 24 fixed teams, and real quartets from public logs.
// Species, leads and back pair come from ../stack-field.csv and
// ../relay-field.csv. Moves, item, ability, Tera type and spread are the most
// common choices for that species in the same month's Smogon statistics, so
// they are typical sets, not the sheets of the players in those battles.
const path=require('node:path');
const {Teams,TeamValidator,Dex,toID}=require('@pkmn/sim');
const {snapshot}=require('../../sweep/history.cjs');
const {loadCSV}=require('../../sweep/stats.cjs');
const {roster}=require('../bench.cjs');
const formatid='gen9vgc2024regh';
const fixed=roster.filter(t=>!t.trigger);
const stats=['hp','atk','def','spa','spd','spe'];
const top=(o={})=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k])=>k);
const cache=new Map();
function typical(dir,month,species,used){
  const key=month+species;
  if(!cache.has(dir+month))cache.set(dir+month,snapshot(dir,month));
  const p=cache.get(dir+month)[species];
  if(!p||p.count<100)return null;
  const [nature,evs]=(top(p.spreads)[0]||'').split(':');
  if(!evs)return null;
  const item=top(p.items).find(n=>Dex.items.get(n).exists&&!used.has(n));
  if(!item)return null;
  const locked=item.startsWith('Choice')||item==='Assault Vest';
  const moves=[];
  for(const n of top(p.moves)){
    const m=Dex.moves.get(n);
    if(!m.exists||locked&&['protect','spikyshield','detect'].includes(m.id)||item==='Assault Vest'&&m.category==='Status')continue;
    moves.push(m.name);
    if(moves.length===4)break;
  }
  const dex=Dex.species.get(species),values=evs.split('/').map(Number);
  const slow=['Brave','Quiet','Relaxed','Sassy'].includes(nature),special=!moves.some(n=>Dex.moves.get(n).category==='Physical');
  return {species:dex.name,name:dex.name,level:50,gender:dex.gender||(dex.genderRatio.M===0?'F':'M'),
    ability:top(p.abilities)[0],item,teraType:top(p.teraTypes)[0],nature,moves,
    evs:Object.fromEntries(stats.map((k,i)=>[k,values[i]])),
    ivs:{hp:31,atk:special?0:31,def:31,spa:31,spd:31,spe:slow?0:31}};
}
let logged;
function logs(dir){
  if(logged)return logged;
  const validator=TeamValidator.get(formatid),out=[];
  for(const file of ['relay-field.csv','stack-field.csv'])for(const r of loadCSV(path.join(__dirname,'..',file))){
    const month=r.id.match(/20\d{4}/)[0],used=new Set(),team=[];
    for(const n of [r.lead,r.mate,r.c,r.d]){
      const p=typical(dir,month,n,used);
      if(!p)break;
      used.add(p.item);team.push(p);
    }
    if(team.length<4||validator.validateTeam(structuredClone(team)))continue;
    out.push({id:r.phase[0].toUpperCase()+':'+r.id,title:r.id,month,packed:Teams.pack(team)});
  }
  // Deal the months evenly, in the frozen file order.
  const groups=new Map();
  for(const t of out){if(!groups.has(t.month))groups.set(t.month,[]);groups.get(t.month).push(t);}
  const mixed=[];
  for(let i=0;mixed.length<out.length;i++)for(const g of groups.values())if(g[i])mixed.push(g[i]);
  return logged=mixed;
}
// Disjoint slices of the log-derived teams for each stage of the study.
const slices={tune:[0,48],check:[48,248],final:[248,648],more:[648,744]};
function opponents(name,dir){
  if(name==='fixed')return fixed;
  const [a,b]=slices[name],list=logs(dir).slice(a,b);
  if(list.length<b-a)throw Error('Only '+list.length+' teams for '+name);
  return list;
}
module.exports={fixed,logs,opponents,slices,typical};
if(require.main===module){
  const l=logs(process.argv[2]);
  console.log(l.length);
  for(const t of l.slice(0,6))console.log(t.id,t.packed);
}
