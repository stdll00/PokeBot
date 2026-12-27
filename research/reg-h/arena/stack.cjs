'use strict';
const {toID}=require('@pkmn/sim');
const {make,pack}=require('../sweep/catalog.cjs');
const helpers={
  duck:['Golduck','Choice Scarf','Cloud Nine','Ghost','fast','simplebeam,hydropump,icebeam,psychic'],
  paint:['Smeargle','Focus Sash','Own Tempo','Ghost','jolly','simplebeam,spore,fakeout,followme'],
  pig:['Grumpig','Covert Cloak','Thick Fat','Ghost','fast','simplebeam,psychic,focusblast,shadowball']
};
const targets={
  sushi:['Dondozo','Clear Amulet','Unaware','Grass','offense','liquidation,orderup,bodypress,rockslide'],
  curse:['Dondozo','Leftovers','Unaware','Grass','offense','curse,liquidation,orderup,bodypress'],
  soul:['Kommo-o','Throat Spray','Soundproof','Steel','modest','clangoroussoul,clangingscales,aurasphere,flashcannon'],
  tea:['Polteageist','White Herb','Weak Armor','Psychic','fast','shellsmash,storedpower,shadowball,gigadrain'],
  fish:['Veluza','Sitrus Berry','Sharpness','Psychic','special','filletaway,storedpower,hydropump,icebeam'],
  line:['Falinks','Clear Amulet','Defiant','Steel','offense','noretreat,closecombat,ironhead,rockslide'],
  turtle:['Blastoise','White Herb','Torrent','Water','special','shellsmash,waterspout,icebeam,aurasphere'],
  tree:['Torterra','White Herb','Overgrow','Fire','offense','shellsmash,woodhammer,highhorsepower,rockslide'],
};
const sushi=k=>['sushi','curse'].includes(k);
const variants=['full','noBeam','scrappy','plain'];
function modesFor(id,phase){
  const fish=sushi(id.split('-')[2]);
  if(phase==='screen')return ['full'];
  if(phase==='expert')return ['full',fish?'direct':'noBeam'];
  if(phase==='fresh'){
    if(id==='S-duck-turtle')return [...variants,'bulky','cloak'];
    if(id==='S-duck-sushi-endure')return ['full','noBeam','scrappy','orb','scarf'];
    throw Error('Unexpected finalist');
  }
  if(phase!=='check')throw Error('Unknown phase');
  return fish?[...variants,'direct','orb']:variants;
}
function build(id,mode='full'){
  const [,helper,key,start]=id.split('-');
  const lead=make(...helpers[helper]),ace=make(...targets[key]);
  const isFish=sushi(key);
  const bird=make('Flamigo',helper==='paint'?'Life Orb':'Focus Sash',mode==='scrappy'?'Scrappy':'Costar',
    'Fighting','offense','closecombat,bravebird,liquidation,wideguard');
  const last=isFish?make('Tatsugiri',mode==='direct'?'Dragon Fang':'Toxic Orb','Commander','Steel','fast',
    'endure,muddywater,dracometeor,icywind',{hp:0,def:0,spd:0}):
    make('Kingambit','Black Glasses','Defiant','Dark','adamant','suckerpunch,kowtowcleave,ironhead,protect');
  const delayed=start==='endure';
  if(delayed&&helper==='duck'){
    lead.item='Focus Sash';
    lead.moves[3]='Protect';
    bird.item='Life Orb';
  }
  if(delayed&&helper==='paint')lead.moves[3]='Protect';
  if(mode==='bulky'||mode==='cloak'){
    if(id!=='S-duck-turtle')throw Error('Expected turtle');
    ace.evs={hp:252,atk:0,def:4,spa:252,spd:0,spe:0};
    if(mode==='cloak')lead.item='Covert Cloak';
  }
  if(mode==='scarf'){
    if(id!=='S-duck-sushi-endure')throw Error('Expected delayed Commander');
    Object.assign(last,make('Tatsugiri','Choice Scarf','Commander','Steel','fast',
      'muddywater,dracometeor,icywind,dragonpulse'));
  }
  const team=delayed?[lead,last,ace,bird]:[lead,ace,isFish?last:bird,isFish?bird:last];
  const plan={id,team,ace:ace.species,packed:pack(structuredClone(team))};
  if(['direct','orb','scarf'].includes(mode)){
    if(!isFish)throw Error('Commander needs Dondozo');
    plan.order=delayed?'3214':'2314';
  }else if(mode!=='plain'){
    if(![...variants,'bulky','cloak'].includes(mode))throw Error(mode);
    plan.trigger='simplebeam';
    plan.stack={helper:toID(lead.species),ace:toID(ace.species),setup:key==='sushi'?'':toID(ace.moves[0]),
      delayed,beam:mode!=='noBeam'};
  }
  return plan;
}
function candidates(){
  const list=[];
  for(const helper in helpers){
    for(const key in targets){
      list.push('S-'+helper+'-'+key);
      if(sushi(key))list.push('S-'+helper+'-'+key+'-endure');
    }
  }
  return list;
}
module.exports={build,candidates,modesFor};
