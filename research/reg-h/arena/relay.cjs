'use strict';
const {toID}=require('@pkmn/sim');
const {make,pack}=require('../sweep/catalog.cjs');

// The first move is the lead's scripted turn-one action.
const aces={
  fire:['Typhlosion','Charcoal','Blaze','Fire','fast','eruption,heatwave,focusblast,extrasensory'],
  cloak:['Typhlosion','Covert Cloak','Blaze','Fire','fast','eruption,heatwave,focusblast,extrasensory'],
  lawn:['Rotom-Mow','Life Orb','Levitate','Grass','fast','leafstorm,thunderbolt,darkpulse,voltswitch'],
  guts:['Luxray','Flame Orb','Guts','Electric','offense','wildcharge,facade,icefang,crunch'],
  rock:['Rhydon','Eviolite','Lightning Rod','Rock','adamant','rockslide,highhorsepower,icepunch,bodypress'],
  web:['Galvantula','Choice Specs','Compound Eyes','Electric','fast','electroweb,thunder,bugbuzz,energyball'],
  pixie:['Sylveon','Throat Spray','Pixilate','Fairy','modest','hypervoice,hyperbeam,psyshock,shadowball'],
  seal:['Primarina','Throat Spray','Liquid Voice','Water','modest','hypervoice,moonblast,icebeam,energyball'],
  punk:['Toxtricity','Throat Spray','Punk Rock','Electric','special','overdrive,sludgebomb,hypervoice,voltswitch'],
  boom:['Toxtricity','Throat Spray','Punk Rock','Normal','special','boomburst,overdrive,sludgebomb,voltswitch'],
  bat:['Noivern','Throat Spray','Infiltrator','Normal','fast','boomburst,dracometeor,airslash,flamethrower'],
  scales:['Kommo-o','Throat Spray','Soundproof','Dragon','special','clangingscales,aurasphere,flashcannon,flamethrower'],
  soul:['Kommo-o','Throat Spray','Soundproof','Steel','modest','clangoroussoul,clangingscales,aurasphere,flashcannon'],
  giraffe:['Farigiraf','Throat Spray','Armor Tail','Normal','modest','hypervoice,psychic,dazzlinggleam,shadowball'],
  pory:['Porygon-Z','Life Orb','Adaptability','Normal','special','hyperbeam,triattack,icebeam,shadowball'],
  jet:['Blastoise','Mystic Water','Torrent','Water','fast','waterspout,muddywater,icebeam,aurasphere'],
  turtle:['Blastoise','White Herb','Torrent','Water','modest','shellsmash,waterspout,icebeam,aurasphere'],
  tea:['Polteageist','White Herb','Weak Armor','Psychic','fast','shellsmash,storedpower,shadowball,gigadrain'],
  tree:['Torterra','White Herb','Overgrow','Grass','adamant','shellsmash,woodhammer,highhorsepower,rockslide'],
  bird:['Espathra','Life Orb','Speed Boost','Psychic','special','storedpower,dazzlinggleam,shadowball,energyball'],
  mirror:['Espathra','Mirror Herb','Opportunist','Psychic','special','storedpower,dazzlinggleam,shadowball,energyball'],
  claw:['Sneasler','Mirror Herb','Unburden','Flying','offense','acrobatics,direclaw,closecombat,throatchop'],
  hawk:['Hawlucha','Mirror Herb','Unburden','Flying','offense','acrobatics,closecombat,rockslide,ironhead'],
  squid:['Malamar','Assault Vest','Contrary','Fighting','adamant','superpower,knockoff,psychocut,rockslide'],
  bloom:['Lurantis','Assault Vest','Contrary','Fighting','offense','superpower,leafblade,knockoff,leechlife'],
  ivy:['Serperior','Wide Lens','Contrary','Grass','fast','leafstorm,dragonpulse,gigadrain,terablast'],
  star:['Serperior','Wide Lens','Contrary','Stellar','fast','terablast,leafstorm,dragonpulse,gigadrain'],
};
const spread=['pixie','seal','punk','scales','giraffe','jet'];
const setups=['soul','turtle','tea','tree'];
const groups={
  instruct:[...spread,...setups,'boom','bat'],
  cream:[...spread,...setups,'bird','mirror','pory'],
  paint:[...spread,...setups,'bird'],
  steal:['mirror','claw','hawk'],
  cat:['squid','bloom','ivy','star'],
  imp:['squid','bloom','ivy','star']
};
// All these helpers act after the turn-one setup. They stay on the field
// to attack with Stored Power instead of immediately switching to Flamigo.
const mirrors={
  sage:['Oranguru','Sitrus Berry','Symbiosis','Psychic','modest','psychup,storedpower,psychic,shadowball'],
  armor:['Farigiraf','Covert Cloak','Armor Tail','Psychic','modest','psychup,storedpower,hypervoice,dazzlinggleam'],
  ring:['Reuniclus','Life Orb','Magic Guard','Psychic','modest','psychup,storedpower,psychic,focusblast'],
  witch:['Hatterene','Covert Cloak','Magic Bounce','Psychic','modest','psychup,storedpower,psychic,dazzlinggleam'],
  deer:['Wyrdeer','Covert Cloak','Intimidate','Psychic','modest','psychup,storedpower,psychic,shadowball'],
  seed:['Exeggutor','Covert Cloak','Harvest','Psychic','modest','psychup,storedpower,psychic,energyball'],
  bug:['Rabsca','Covert Cloak','Telepathy','Psychic','modest','psychup,storedpower,bugbuzz,revivalblessing']
};
const mirrorIds=Object.keys(mirrors).flatMap(kind=>['turtle','tea','soul'].map(k=>kind+'-'+k));
const extra=['cream-fire','cream-cloak','cream-lawn','cream-guts','paint-rock','instruct-web'];
const candidates=()=>Object.entries(groups).flatMap(([kind,keys])=>keys.map(key=>kind+'-'+key)).concat(extra);
function build(id,mode='full'){
  // The gift variant keeps Symbiosis and the switch to Flamigo but lets
  // Oranguru attack instead of requesting a second Shell Smash.
  if(id==='gift-turtle'){
    const p=build('instruct-turtle',mode==='repeat'?'full':mode);
    p.id=id;
    if(p.relay)p.relay.support=mode==='repeat';
    return p;
  }
  const [kind,key]=id.split('-');
  if(!candidates().includes(id)&&!mirrorIds.includes(id))throw Error(id);
  const ace=make(...aces[key]);
  const setup=setups.includes(key),instruct=kind==='instruct',boom=['boom','bat'].includes(key);
  const pass=key==='web'?'Covert Cloak':setup?'Sitrus Berry':'Choice Specs';
  const slow=['Quiet',252,0,4,252,0,0];
  const helpers={
    instruct:['Oranguru',pass,'Symbiosis','Ghost',slow,'instruct,psychic,shadowball,focusblast',{spe:0}],
    cream:['Alcremie','Choice Scarf','Sweet Veil','Ghost','fast','decorate,dazzlinggleam,energyball,psychic'],
    paint:['Smeargle','Choice Scarf','Own Tempo','Ghost','chill','decorate,spore,followme,wideguard'],
    cat:['Incineroar','Covert Cloak','Intimidate','Ghost',['Brave',252,252,0,0,4,0],'partingshot,flareblitz,knockoff,fakeout',{spe:0}],
    imp:['Grimmsnarl','Covert Cloak','Prankster','Ghost','adamant','partingshot,spiritbreak,suckerpunch,fakeout'],
  };
  const lead=make(...(mirrors[kind]||helpers[kind==='steal'?'cream':kind]));
  const bird=make('Flamigo','Focus Sash','Costar','Fighting','offense','closecombat,bravebird,liquidation,wideguard');
  const last=make('Kingambit','Black Glasses','Defiant','Dark','adamant','suckerpunch,kowtowcleave,ironhead,protect');
  const ally=kind!=='steal'||mode==='ally';
  const relay={helper:toID(lead.species),ace:toID(ace.species),move:toID(ace.moves[0]),setup,ally,
    support:mode!=='solo',ghost:boom,copy:!mirrors[kind]&&(!instruct||setup)};
  switch(mode){
  case 'full': case 'plain': case 'solo': case 'ally': break;
  case 'scrappy': bird.ability='Scrappy'; break;
  case 'inner': lead.ability='Inner Focus'; break;
  case 'telepathy': lead.ability='Telepathy'; break;
  default: throw Error(mode);
  }
  const team=[lead,ace,bird,last];
  const plan={id,team,ace:ace.species,packed:pack(structuredClone(team))};
  if(mode!=='plain')Object.assign(plan,{trigger:toID(lead.moves[0]),relay});
  return plan;
}
const presets={
  RL01:['gift-turtle','しろいハーブからオボンへ','カメックスはからをやぶる。ヤレユータンは攻撃し、きょうせいでオボンのみを渡す。次にカラミンゴへ交代。'],
  RL02:['sage-turtle','きょうせい＋じこあんじ','カメックスのからをやぶるをヤレユータンがじこあんじでコピー。オボンのみを渡し、次はアシストパワーを狙う。'],
  RL03:['instruct-turtle','からをやぶるを一気に2回','ヤレユータンがカメックスにさいはい。2回目の防御・特防ダウンは残る。次にカラミンゴへ交代。'],
  RL04:['cream-seal','デコレーション＋のどスプレー','マホイップが味方をデコレーション。アシレーヌはみずテラスでハイパーボイス。次にカラミンゴへ交代。'],
  RL05:['cream-fire','デコレーション＋ふんか','マホイップが味方をデコレーション。バクフーンはほのおテラスでふんか。先に削られると威力が下がる。'],
  RL06:['steal-mirror','相手を強化して二重コピー','相手にデコレーション。クエスパトラはびんじょうとものまねハーブで写し、同じ相手にアシストパワー。倒せないと危険。'],
  RL07:['cat-squid','味方へのすてゼリフ','カラマネロがかくとうテラスでばかぢから。ガオガエンが味方にすてゼリフを使い、あまのじゃくで強化してカラミンゴに交代。'],
  RL08:['armor-turtle','先制技を防いでじこあんじ','リキキリンのテイルアーマーでねこだましを防ぎ、カメックスのからをやぶるをじこあんじでコピー。'],
  RL09:['ring-turtle','いのちのたま＋じこあんじ','ランクルスがカメックスのからをやぶるをじこあんじでコピー。マジックガードでいのちのたまの反動を防ぐ。'],
  RL10:['instruct-soul','ソウルビートを一気に2回','ジャラランガがソウルビート。のどスプレー消費後、ヤレユータンがオボンのみを渡し、さいはいでもう一度。次にカラミンゴへ交代。'],
  RL11:['ring-turtle','積みながら隣で攻撃','カメックスがからをやぶる間に、いのちのたまを持つランクルスは攻撃。RL09と同じ4匹で初手を比較できる。','solo'],
};
module.exports={build,candidates,mirrorIds,presets};
