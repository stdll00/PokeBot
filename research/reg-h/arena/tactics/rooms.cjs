'use strict';
// Teams for the moves the expert AI overlooks, Trick Room and sleep above all.
// Each is [lead, lead, back, back].
const {make}=require('../../sweep/catalog.cjs');
const {team}=require('./plans.cjs');
const slow=(n,hp,atk,def,spa,spd)=>[n,hp,atk,def,spa,spd,0];
const Z={spe:0};
const P={
  farigiraf:['Farigiraf','Throat Spray','Armor Tail','Fairy',slow('Quiet',252,0,0,252,4),'trickroom,hypervoice,protect,psychic',Z],
  farihelp:['Farigiraf','Sitrus Berry','Armor Tail','Fairy',slow('Quiet',252,0,0,252,4),'trickroom,hypervoice,helpinghand,psychic',Z],
  ursaluna:['Ursaluna','Flame Orb','Guts','Normal',slow('Brave',252,252,0,0,4),'facade,headlongrush,earthquake,protect',Z],
  lunaghost:['Ursaluna','Flame Orb','Guts','Ghost',slow('Brave',252,252,0,0,4),'facade,headlongrush,firepunch,protect',Z],
  bloodmoon:['Ursaluna-Bloodmoon','Life Orb',"Mind's Eye",'Normal',slow('Quiet',252,0,0,252,4),'earthpower,hypervoice,bloodmoon,protect',Z],
  torkoal:['Torkoal','Charcoal','Drought','Fire',slow('Quiet',252,0,0,252,4),'eruption,weatherball,earthpower,protect',Z],
  torkheat:['Torkoal','Charcoal','Drought','Fire',slow('Quiet',252,0,0,252,4),'eruption,heatwave,earthpower,protect',Z],
  incineroar:['Incineroar','Safety Goggles','Intimidate','Ghost',slow('Brave',252,116,4,0,136),'fakeout,knockoff,flareblitz,partingshot',Z],
  lilligant:['Lilligant-Hisui','Focus Sash','Chlorophyll','Ghost',['Jolly',0,252,4,0,0,252],'afteryou,closecombat,sleeppowder,leafblade'],
  venusaur:['Venusaur','Focus Sash','Chlorophyll','Ghost','fast','sleeppowder,sludgebomb,energyball,earthpower'],
  vivillon:['Vivillon','Focus Sash','Compound Eyes','Ghost','fast','sleeppowder,ragepowder,pollenpuff,tailwind'],
  porygon2:['Porygon2','Eviolite','Download','Fighting',['Modest',252,0,28,204,20,4],'trickroom,recover,icebeam,thunderbolt'],
  indeedee:['Indeedee-F','Psychic Seed','Psychic Surge','Fairy',['Relaxed',252,0,252,0,4,0],'followme,trickroom,helpinghand,psychic',Z],
  armarouge:['Armarouge','Life Orb','Flash Fire','Psychic',slow('Quiet',252,0,0,252,4),'expandingforce,heatwave,trickroom,protect',Z],
  armasash:['Armarouge','Focus Sash','Flash Fire','Psychic',slow('Quiet',252,0,0,252,4),'expandingforce,heatwave,trickroom,protect',Z],
  hatterene:['Hatterene','Life Orb','Magic Bounce','Psychic',slow('Quiet',212,0,44,252,0),'dazzlinggleam,trickroom,expandingforce,protect',Z],
  sinistcha:['Sinistcha','Sitrus Berry','Hospitality','Fire',['Calm',236,0,52,0,220,0],'matchagotcha,ragepowder,trickroom,lifedew'],
  oranguru:['Oranguru','Sitrus Berry','Inner Focus','Ghost',slow('Quiet',252,0,0,252,4),'instruct,trickroom,psychic,protect',Z],
  gambit:['Kingambit','Black Glasses','Defiant','Dark',slow('Brave',252,252,0,0,4),'suckerpunch,kowtowcleave,ironhead,protect',Z],
  smeargle:['Smeargle','Focus Sash','Moody','Ghost',['Jolly',252,0,4,0,0,252],'spore,followme,fakeout,wideguard'],
  hariyama:['Hariyama','Assault Vest','Thick Fat','Fighting',slow('Brave',252,252,0,0,4),'fakeout,closecombat,knockoff,heavyslam',Z],
  primarina:['Primarina','Mystic Water','Liquid Voice','Steel',slow('Quiet',252,0,0,252,4),'hypervoice,moonblast,protect,icebeam',Z],
  gholdengo:['Gholdengo','Leftovers','Good as Gold','Steel','special','makeitrain,shadowball,protect,nastyplot'],
  dragonite:['Dragonite','Loaded Dice','Multiscale','Steel','offense','scaleshot,extremespeed,stompingtantrum,protect'],
  amoonguss:['Amoonguss','Sitrus Berry','Regenerator','Water',['Relaxed',244,0,156,0,108,0],'ragepowder,spore,pollenpuff,protect',Z],
  araquanid:['Araquanid','Mystic Water','Water Bubble','Water',slow('Brave',252,252,0,0,4),'liquidation,leechlife,wideguard,protect',Z],
  camerupt:['Camerupt','Life Orb','Solid Rock','Fire',slow('Quiet',252,0,0,252,4),'eruption,earthpower,heatwave,protect',Z],
  conkeldurr:['Conkeldurr','Clear Amulet','Iron Fist','Fighting',slow('Brave',252,252,0,0,4),'drainpunch,machpunch,icepunch,protect',Z],
};
const teams=Object.fromEntries(Object.entries({
  sun:'lilligant,torkoal,porygon2,ursaluna',sunFari:'lilligant,torkoal,farigiraf,ursaluna',sunFariMoon:'lilligant,torkoal,farigiraf,bloodmoon',
  sunMoon:'lilligant,torkoal,porygon2,bloodmoon',sunGold:'lilligant,torkoal,gholdengo,ursaluna',sunDnite:'lilligant,torkoal,dragonite,ursaluna',
  sunPrima:'lilligant,torkoal,primarina,ursaluna',sunHeat:'lilligant,torkheat,porygon2,ursaluna',sunIncin:'lilligant,torkoal,incineroar,ursaluna',
  venu:'venusaur,torkoal,porygon2,ursaluna',venuFari:'venusaur,torkoal,farigiraf,ursaluna',viviSun:'vivillon,torkoal,porygon2,ursaluna',
  room:'farigiraf,ursaluna,torkoal,incineroar',roomHelp:'farihelp,ursaluna,torkoal,incineroar',roomMoon:'farigiraf,bloodmoon,torkoal,incineroar',
  roomLilli:'farigiraf,ursaluna,torkoal,lilligant',roomGambit:'farigiraf,ursaluna,torkoal,gambit',roomP2:'porygon2,ursaluna,torkoal,incineroar',
  roomSini:'sinistcha,ursaluna,torkoal,incineroar',roomTork:'farigiraf,torkoal,ursaluna,lilligant',roomPrima:'farigiraf,ursaluna,torkoal,primarina',
  psyArma:'indeedee,armarouge,ursaluna,torkoal',psyHat:'indeedee,hatterene,ursaluna,torkoal',psyLuna:'indeedee,ursaluna,armarouge,torkoal',
  oraLuna:'oranguru,ursaluna,torkoal,incineroar',oraMoon:'oranguru,bloodmoon,torkoal,incineroar',smearLuna:'smeargle,ursaluna,torkoal,farigiraf',
  smearMoon:'smeargle,bloodmoon,dragonite,gholdengo',hariFari:'hariyama,farigiraf,ursaluna,torkoal',amoLuna:'amoonguss,ursaluna,torkoal,farigiraf',
  araFari:'farigiraf,araquanid,ursaluna,gambit',conkFari:'farigiraf,conkeldurr,ursaluna,torkoal',lilliLuna:'lilligant,ursaluna,torkoal,farigiraf',
  // Second round, around the plays that held up.
  r2Gold:'farigiraf,ursaluna,torkoal,gholdengo',r2P2:'farigiraf,ursaluna,torkoal,porygon2',r2Amo:'farigiraf,ursaluna,torkoal,amoonguss',
  r2Ghost:'farigiraf,lunaghost,torkoal,incineroar',r2Hat:'farigiraf,ursaluna,torkoal,hatterene',r2MoonGam:'farigiraf,bloodmoon,torkoal,gambit',
  r2Inde:'indeedee,ursaluna,torkoal,incineroar',r2IndeGam:'indeedee,ursaluna,armarouge,gambit',r2IndeMoon:'indeedee,bloodmoon,armasash,torkoal',
  r2IndeHat:'indeedee,ursaluna,hatterene,torkoal',r2P2Moon:'porygon2,bloodmoon,torkoal,incineroar',r2P2Gam:'porygon2,ursaluna,torkoal,gambit',
  r2SunMoonGold:'lilligant,torkoal,bloodmoon,gholdengo',r2SunMoonPrima:'lilligant,torkoal,bloodmoon,primarina',r2SunMoonInc:'lilligant,torkoal,bloodmoon,incineroar',
  r2SunMoonOra:'lilligant,torkoal,oranguru,bloodmoon',r2SunHeatMoon:'lilligant,torkheat,porygon2,bloodmoon',r2SunSini:'lilligant,torkoal,sinistcha,bloodmoon',
  r2SunDniteMoon:'lilligant,torkoal,dragonite,bloodmoon',r2SiniMoon:'sinistcha,bloodmoon,torkoal,incineroar',
  // Third round: who should attack beside Indeedee-F's Trick Room?
  r3Moon:'indeedee,bloodmoon,armasash,torkoal',r3Tork:'indeedee,torkoal,ursaluna,armarouge',r3Gambit:'indeedee,gambit,ursaluna,torkoal',
  r3Ara:'indeedee,araquanid,ursaluna,torkoal',r3Conk:'indeedee,conkeldurr,ursaluna,torkoal',r3Hari:'indeedee,hariyama,ursaluna,torkoal',
  r3Arma:'indeedee,armarouge,ursaluna,torkoal',r3Prima:'indeedee,ursaluna,primarina,torkoal',r3Gam2:'indeedee,ursaluna,gambit,torkoal',
}).map(([id,l])=>[id,l.split(',')]));
const sets=id=>teams[id].map(k=>{
  if(!P[k])throw Error(k);
  return make(...P[k]);
});
const build=id=>team({id,idea:id,sets:sets(id),script:undefined});
module.exports={teams,sets,build};
if(require.main===module){
  const {TeamValidator,Teams}=require('@pkmn/sim');
  for(const id in teams){const e=TeamValidator.get('gen9vgc2024regh').validateTeam(Teams.unpack(build(id).packed));if(e)console.log(id,e.join(' / '));}
}
