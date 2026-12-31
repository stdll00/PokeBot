'use strict';
// New openings for Regulation H. Each line: id, idea, four sets, script.
// Script orders: 'move id', target -2/-1 (ally), 1/2 or 'foe', 'tera', or
// 'switch species'. A blank slot is left to the expert search.
const {make,pack}=require('../../sweep/catalog.cjs');
const {toID}=require('@pkmn/sim');
const slow=(n,a,s)=>[n,252,a,4,s,0,0];
const S={
  // Back pairs and frequent partners: standard sets
  dragonite:['Dragonite','Loaded Dice','Multiscale','Steel','offense','scaleshot,extremespeed,stompingtantrum,protect'],
  esp:['Dragonite','Choice Band','Multiscale','Normal','offense','extremespeed,scaleshot,stompingtantrum,ironhead'],
  gholdengo:['Gholdengo','Life Orb','Good as Gold','Steel','special','makeitrain,shadowball,protect,nastyplot'],
  garchomp:['Garchomp','Clear Amulet','Rough Skin','Ground','jolly','earthquake,stompingtantrum,dragonclaw,protect'],
  rocky:['Garchomp','Clear Amulet','Rough Skin','Steel','jolly','rockslide,stompingtantrum,dragonclaw,protect'],
  kingambit:['Kingambit','Black Glasses','Defiant','Dark','adamant','suckerpunch,kowtowcleave,ironhead,protect'],
  incineroar:['Incineroar','Safety Goggles','Intimidate','Ghost',['Adamant',252,116,4,0,76,60],'fakeout,knockoff,flareblitz,partingshot'],
  primarina:['Primarina','Throat Spray','Liquid Voice','Steel','modest','hypervoice,moonblast,protect,icebeam'],
  sylveon:['Sylveon','Pixie Plate','Pixilate','Fire','modest','hypervoice,quickattack,shadowball,protect'],
  archaludon:['Archaludon','Assault Vest','Stamina','Fairy','modest','electroshot,flashcannon,bodypress,dracometeor'],
  basculegion:['Basculegion','Choice Scarf','Adaptability','Water','offense','lastrespects,wavecrash,aquajet,flipturn'],
  sneasler:['Sneasler','Focus Sash','Unburden','Flying','jolly','closecombat,direclaw,acrobatics,protect'],
  rillaboom:['Rillaboom','Assault Vest','Grassy Surge','Fire',['Adamant',252,116,4,0,76,60],'fakeout,grassyglide,woodhammer,highhorsepower'],
  flamigo:['Flamigo','Focus Sash','Costar','Fighting','offense','closecombat,bravebird,liquidation,wideguard'],
  tatsugiri:['Tatsugiri','Choice Scarf','Commander','Steel','fast','muddywater,dracometeor,icywind,dragonpulse'],
  dondozo:['Dondozo','Leftovers','Unaware','Grass','offense','wavecrash,earthquake,orderup,protect'],
  pelipper:['Pelipper','Covert Cloak','Drizzle','Ghost','fast','weatherball,hurricane,tailwind,wideguard'],
  whimsicott:['Whimsicott','Focus Sash','Prankster','Ghost','fast','tailwind,moonblast,encore,faketears'],
  hydreigon:['Hydreigon','Choice Specs','Levitate','Steel','fast','dracometeor,darkpulse,snarl,flashcannon'],
  volcarona:['Volcarona','Covert Cloak','Flame Body','Grass','special','heatwave,quiverdance,gigadrain,protect'],
  bloodmoon:['Ursaluna-Bloodmoon','Life Orb',"Mind's Eye",'Normal','special','earthpower,hypervoice,bloodmoon,protect'],
};
const plans=[];
const names=x=>typeof x==='string'?S[x]:x;
function plan(id,idea,sets,script,extra={}){
  const team=sets.map(x=>{const v=names(x);if(!v)throw Error(id+' '+x);return make(...v);});
  plans.push({id,idea,sets:team,script,...extra});
}
// T1 is one step of a script.
const T=(l,r,o={})=>({do:[l,r],...o});

// 1. Skill Swap: hand a strong ability to the partner
const medi=(item='Focus Sash')=>['Medicham',item,'Pure Power','Ghost','jolly','skillswap,fakeout,drainpunch,icepunch'];
const mscarf=['Medicham','Choice Scarf','Pure Power','Ghost','jolly','skillswap,closecombat,zenheadbutt,icepunch'];
const slaking=(item='Clear Amulet',tera='Normal')=>['Slaking',item,'Truant',tera,'offense','doubleedge,highhorsepower,knockoff,'+(item.startsWith('Choice')?'gigaimpact':'protect')];
const swap=[T('move skillswap -2','')];
plan('PP-rilla','ヨガパワーをゴリランダーに渡し、グラススライダーを2倍に',[medi(),['Rillaboom','Miracle Seed','Grassy Surge','Grass','adamant','fakeout,grassyglide,woodhammer,highhorsepower'],'dragonite','gholdengo'],[T('move skillswap -2','move fakeout foe')]);
plan('PP-esp','ヨガパワーをカイリューに渡し、しんそくを2倍に',[medi(),['Dragonite','Silk Scarf','Multiscale','Normal','offense','extremespeed,scaleshot,stompingtantrum,protect'],'gholdengo','garchomp'],swap);
plan('PP-gambit','ヨガパワーをドドゲザンに渡す',[medi(),'kingambit','dragonite','gholdengo'],swap);
plan('PP-incin','ヨガパワーをガオガエンに渡し、いかくを2回',[medi(),['Incineroar','Safety Goggles','Intimidate','Fire','adamant','fakeout,knockoff,flareblitz,partingshot'],'dragonite','gholdengo'],[T('move skillswap -2','move fakeout foe')]);
plan('PP-bascul','ヨガパワーをイダイトウに渡す',[medi(),['Basculegion','Choice Scarf','Adaptability','Water','offense','wavecrash,lastrespects,aquajet,flipturn'],'dragonite','gholdengo'],swap);
plan('PP-chomp','ヨガパワーをガブリアスに渡す',[mscarf,'rocky','dragonite','gholdengo'],swap);
plan('PP-slaking','ヨガパワーをケッキングに渡す',[mscarf,slaking(),'dragonite','gholdengo'],swap);
plan('PP-slaking2','同・初手はケッキングがまもる',[medi(),slaking(),'dragonite','gholdengo'],[T('move skillswap -2','move protect')]);
plan('SK-meow','いたずらごころのニャオニクスがなまけを消す',[['Meowstic','Focus Sash','Prankster','Ghost','jolly','skillswap,fakeout,helpinghand,psychic'],slaking('Choice Scarf'),'dragonite','gholdengo'],swap);
plan('SK-sable','いたずらごころのヤミラミがなまけを消す',[['Sableye','Roseli Berry','Prankster','Ghost',['Careful',252,0,4,0,252,0],'skillswap,fakeout,quash,foulplay'],slaking('Choice Scarf'),'dragonite','gholdengo'],swap);
plan('SK-sable2','次のターンはなまけを相手に押しつける',[['Sableye','Roseli Berry','Prankster','Ghost',['Careful',252,0,4,0,252,0],'skillswap,fakeout,quash,foulplay'],slaking('Choice Scarf'),'dragonite','gholdengo'],[...swap,T('move skillswap foe','')]);
plan('SK-espathra','かそくをケッキングに渡す',[['Espathra','Focus Sash','Speed Boost','Ghost','fast','skillswap,luminacrash,dazzlinggleam,protect'],slaking(),'dragonite','gholdengo'],swap);
plan('SK-gourd','なまけを相手に渡すゲンガー',[['Gengar','Focus Sash','Cursed Body','Ghost','fast','skillswap,shadowball,sludgebomb,icywind'],slaking('Choice Band'),'dragonite','gholdengo'],[...swap,T('move skillswap foe','')]);
const mala=['Malamar','Choice Scarf','Contrary','Fighting','adamant','skillswap,superpower,knockoff,psychocut'];
plan('CT-hydrei','あまのじゃくをサザンドラに渡しりゅうせいぐんを連発',[mala,['Hydreigon','Life Orb','Levitate','Steel','fast','dracometeor,darkpulse,flashcannon,protect'],'dragonite','kingambit'],swap);
plan('CT-sneas','あまのじゃくをオオニューラに渡しインファイトで固くする',[mala,['Sneasler','Clear Amulet','Unburden','Fighting','jolly','closecombat,direclaw,throatchop,protect'],'dragonite','gholdengo'],swap);
plan('CT-arch','あまのじゃくをブリジュラスに渡しりゅうせいぐんを連発',[mala,['Archaludon','Power Herb','Stamina','Dragon','special','dracometeor,flashcannon,bodypress,protect'],'dragonite','gholdengo'],swap);
plan('CT-typh','あまのじゃくをバクフーンに渡しオーバーヒート',[mala,['Typhlosion-Hisui','Life Orb','Blaze','Fire','fast','overheat,shadowball,focusblast,protect'],'dragonite','garchomp'],swap);

// 2. Entrainment: give Water Bubble to a partner and keep it
const spider=(item='Focus Sash')=>['Araquanid',item,'Water Bubble','Water','adamant','entrainment,liquidation,leechlife,'+(item.startsWith('Choice')?'icebeam':'wideguard')];
const turtle=['Blastoise','White Herb','Torrent','Water','modest','shellsmash,waterspout,icebeam,aurasphere'];
plan('WB-turtle','すいほうをカメックスに渡し、からをやぶるからしおふき',[spider(),turtle,'dragonite','gholdengo'],[T('move entrainment -2','move shellsmash')]);
plan('WB-turtle-scarf','同・スカーフのオニシズクモ',[spider('Choice Scarf'),turtle,'dragonite','gholdengo'],[T('move entrainment -2','move shellsmash')]);
plan('WB-turtle-pel','同・控えに雨',[spider(),turtle,'pelipper','dragonite'],[T('move entrainment -2','move shellsmash')]);
plan('WB-spout','すいほうを即しおふき',[spider('Choice Scarf'),['Blastoise','Mystic Water','Torrent','Water','special','waterspout,icebeam,aurasphere,protect'],'dragonite','gholdengo'],[T('move entrainment -2','')]);
plan('WB-bascul','すいほうをイダイトウに渡す',[spider(),['Basculegion','Choice Scarf','Adaptability','Water','offense','wavecrash,lastrespects,aquajet,flipturn'],'dragonite','gholdengo'],[T('move entrainment -2','')]);
plan('WB-prima','すいほうをアシレーヌに渡す',[spider(),['Primarina','Mystic Water','Torrent','Water','modest','sparklingaria,moonblast,icebeam,protect'],'dragonite','gholdengo'],[T('move entrainment -2','move protect')]);
plan('WB-kingdra','すいほうを雨のキングドラに渡す',[spider('Choice Scarf'),['Kingdra','Life Orb','Swift Swim','Water','special','muddywater,dracometeor,icebeam,protect'],'pelipper','dragonite'],[T('move entrainment -2','')]);
plan('WB-skewda','すいほうをカマスジョーに渡す',[spider(),['Barraskewda','Choice Band','Propeller Tail','Water','jolly','liquidation,closecombat,aquajet,psychicfangs'],'dragonite','gholdengo'],[T('move entrainment -2','')]);

// 3. Shed Tail
const cyc=(m='shedtail,taunt,dracometeor,knockoff',item='Focus Sash')=>['Cyclizar',item,'Regenerator','Ghost','fast',m];
plan('ST-sushi','しっぽきりでみがわり付きのヘイラッシャを出し、そのまま合体',[cyc(),'tatsugiri','dondozo','dragonite'],[T('move shedtail','',{send:'dondozo'})]);
plan('ST-sushi2','同・シャリタツはまもる',[cyc(),['Tatsugiri','Covert Cloak','Commander','Steel','fast','muddywater,dracometeor,icywind,protect'],'dondozo','dragonite'],[T('move shedtail','move protect',{send:'dondozo'})]);
plan('ST-sushi3','同・サイクルにオボン、控えにサーフゴー',[cyc(undefined,'Sitrus Berry'),'tatsugiri',['Dondozo','Leftovers','Unaware','Steel','offense','wavecrash,earthquake,orderup,protect'],'gholdengo'],[T('move shedtail','',{send:'dondozo'})]);
const azu=['Azumarill','Sitrus Berry','Huge Power','Water','adamant','bellydrum,aquajet,playrough,liquidation'];
plan('ST-azu','しっぽきりでマリルリを出し、はらだいこ',[cyc(),'incineroar',azu,'gholdengo'],[T('move shedtail','move fakeout foe',{send:'azumarill'}),T('move bellydrum','',{who:['azumarill','']})]);
plan('ST-gold','しっぽきりでサーフゴーを出し、わるだくみ',[cyc(),'incineroar','gholdengo','dragonite'],[T('move shedtail','move fakeout foe',{send:'gholdengo'}),T('move nastyplot','',{who:['gholdengo','']})]);
plan('ST-volc','しっぽきりでウルガモスを出し、ちょうのまい',[cyc(),'incineroar','volcarona','dragonite'],[T('move shedtail','move fakeout foe',{send:'volcarona'}),T('move quiverdance','',{who:['volcarona','']})]);
plan('ST-gambit','しっぽきりでドドゲザンを出し、つるぎのまい',[cyc(),'incineroar',['Kingambit','Black Glasses','Defiant','Dark','adamant','suckerpunch,kowtowcleave,swordsdance,ironhead'],'dragonite'],[T('move shedtail','move fakeout foe',{send:'kingambit'}),T('move swordsdance','',{who:['kingambit','']})]);
plan('ST-dnite','しっぽきりでカイリューを出し、りゅうのまい',[cyc(),'incineroar',['Dragonite','Loaded Dice','Multiscale','Steel','offense','scaleshot,extremespeed,dragondance,stompingtantrum'],'gholdengo'],[T('move shedtail','move fakeout foe',{send:'dragonite'}),T('move dragondance','',{who:['dragonite','']})]);

// 4. Dragon Cheer and guaranteed critical hits
const kd=(a='Sniper')=>['Kingdra','Scope Lens',a,'Water','special','muddywater,dracometeor,icebeam,'+(a==='Sniper'?'focusenergy':'protect')];
plan('DC-king','ドラゴンエールとピントレンズで確定急所、スナイパーのキングドラ',[['Dragapult','Focus Sash','Clear Body','Ghost','fast','dragoncheer,dracometeor,shadowball,thunderbolt'],kd(),'pelipper','kingambit'],[T('move dragoncheer','')]);
plan('DC-king-pel','ペリッパーの雨できあいだめ',[['Pelipper','Focus Sash','Drizzle','Ghost','fast','weatherball,hurricane,tailwind,wideguard'],kd(),'dragonite','gholdengo'],[T('','move focusenergy')]);
plan('DC-king-follow','このゆびとまれの隣できあいだめ',[['Indeedee-F','Sitrus Berry','Psychic Surge','Fairy',slow('Relaxed',0,0),'followme,trickroom,helpinghand,psychic',{spe:0}],kd(),'pelipper','kingambit'],[T('move followme','move focusenergy')]);
plan('DC-arch','カイリューのエールでブリジュラスを確定急所に',[['Dragonite','Loaded Dice','Multiscale','Steel','offense','dragoncheer,scaleshot,extremespeed,protect'],['Archaludon','Scope Lens','Stamina','Dragon','special','dracometeor,flashcannon,electroshot,protect'],'pelipper','kingambit'],[T('move dragoncheer','')]);
plan('DC-dnite','シャリタツのエールでカイリューのスケイルショットを確定急所に',[['Tatsugiri','Focus Sash','Storm Drain','Steel','fast','dragoncheer,muddywater,icywind,dracometeor'],['Dragonite','Scope Lens','Multiscale','Normal','offense','extremespeed,scaleshot,stompingtantrum,protect'],'gholdengo','kingambit'],[T('move dragoncheer','')]);
plan('DC-pult','ボーマンダのエールでドラパルトを確定急所に',[['Salamence','Focus Sash','Intimidate','Steel','fast','dragoncheer,tailwind,dracometeor,airslash'],['Dragapult','Scope Lens','Clear Body','Dragon','jolly','dragondarts,phantomforce,suckerpunch,protect'],'gholdengo','kingambit'],[T('move dragoncheer','')]);
plan('DC-bax','ガブリアスのエールでセグレイブを確定急所に',[['Garchomp','Focus Sash','Rough Skin','Steel','jolly','dragoncheer,rockslide,stompingtantrum,dragonclaw'],['Baxcalibur','Scope Lens','Thermal Exchange','Dragon','offense','glaiverush,iciclecrash,iceshard,protect'],'gholdengo','incineroar'],[T('move dragoncheer','')]);

// 5. Swagger on the ally, cured by Lum Berry
const grim=['Grimmsnarl','Light Clay','Prankster','Ghost',['Careful',244,0,148,0,116,0],'swagger,spiritbreak,lightscreen,reflect'];
const sw=[T('move swagger -2','')];
plan('SW-dnite','先制いばるを味方のラムのカイリューに',[grim,['Dragonite','Lum Berry','Multiscale','Normal','offense','extremespeed,scaleshot,stompingtantrum,protect'],'gholdengo','garchomp'],sw);
plan('SW-dnite2','同・はがねテラス',[grim,['Dragonite','Lum Berry','Multiscale','Steel','offense','extremespeed,scaleshot,stompingtantrum,ironhead'],'gholdengo','kingambit'],sw);
plan('SW-chomp','先制いばるを味方のラムのガブリアスに',[grim,['Garchomp','Lum Berry','Rough Skin','Steel','jolly','rockslide,stompingtantrum,dragonclaw,protect'],'gholdengo','dragonite'],sw);
plan('SW-sneas','先制いばるでラムを消費しかるわざも起動',[grim,['Sneasler','Lum Berry','Unburden','Flying','offense','acrobatics,closecombat,direclaw,protect'],'gholdengo','dragonite'],sw);
plan('SW-hawl','同・ルチャブル',[grim,['Hawlucha','Lum Berry','Unburden','Flying','offense','acrobatics,closecombat,stoneedge,protect'],'gholdengo','dragonite'],sw);
plan('SW-gambit','先制いばるを味方のラムのドドゲザンに',[grim,['Kingambit','Lum Berry','Defiant','Dark','adamant','suckerpunch,kowtowcleave,ironhead,protect'],'gholdengo','dragonite'],sw);
plan('SW-ape','先制いばるを味方のラムのコノヨザルに',[grim,['Annihilape','Lum Berry','Vital Spirit','Ghost','offense','ragefist,drainpunch,rockslide,protect'],'gholdengo','dragonite'],sw);

// 6. Sleep and accuracy
const viv=['Vivillon','Focus Sash','Compound Eyes','Ghost','fast','sleeppowder,ragepowder,pollenpuff,tailwind'];
const sp2=[T('move sleeppowder foe',''),T('move sleeppowder foe','')];
plan('SL-viv-gold','ふくがんねむりごなを2回、隣はわるだくみ',[viv,'gholdengo','dragonite','kingambit'],[T('move sleeppowder foe',''),T('move sleeppowder foe','')]);
plan('SL-viv-dnite','同・隣はカイリュー',[viv,'dragonite','gholdengo','kingambit'],sp2);
plan('SL-viv-chomp','同・隣はガブリアス',[viv,'garchomp','gholdengo','dragonite'],sp2);
plan('SL-viv-sushi','眠らせてから寿司',[viv,'tatsugiri','dondozo','dragonite'],[T('move sleeppowder foe',''),T('switch dondozo','')]);
plan('SL-bre','キノガッサのほうし＋ねこだまし',[['Breloom','Focus Sash','Technician','Ghost','jolly','spore,machpunch,bulletseed,protect'],'incineroar','gholdengo','dragonite'],[T('move spore foe','move fakeout foe'),T('move spore foe','')]);
plan('SL-smear','ドーブルのほうし2回',[['Smeargle','Focus Sash','Own Tempo','Ghost','jolly','spore,fakeout,followme,wideguard'],'gholdengo','dragonite','kingambit'],[T('move spore foe',''),T('move spore foe','')]);
plan('SL-lilli','ドレディアのねむりごなとふんか',[['Lilligant-Hisui','Focus Sash','Chlorophyll','Ghost','jolly','afteryou,closecombat,sleeppowder,leafblade'],['Torkoal','Charcoal','Drought','Fire',slow('Quiet',0,252),'eruption,weatherball,earthpower,protect',{spe:0}],'gholdengo','dragonite'],[T('move sleeppowder foe','')]);
plan('GR-hyp','じゅうりょくで催眠術と地震を必中に',[['Porygon2','Eviolite','Download','Ghost',slow('Calm',0,0),'gravity,icebeam,thunderbolt,recover'],['Gallade','Life Orb','Sharpness','Steel','jolly','hypnosis,sacredsword,psychocut,protect'],'garchomp','kingambit'],[T('move gravity',''),T('','move hypnosis foe')]);

// 7. Halve a defence before the partner moves
plan('FT-gold','先制うそなきからゴールドラッシュ',['whimsicott',['Gholdengo','Choice Specs','Good as Gold','Steel','special','makeitrain,shadowball,thunderbolt,powergem'],'dragonite','kingambit'],[T('move faketears foe','')]);
plan('FT-moon','先制うそなきから赫月',['whimsicott','bloodmoon','dragonite','kingambit'],[T('move faketears foe','')]);
plan('FT-hydrei','先制うそなきからサザンドラ',['whimsicott','hydreigon','dragonite','kingambit'],[T('move faketears foe','')]);
plan('SC-dnite','先制いやなおとからカイリュー',[['Murkrow','Eviolite','Prankster','Ghost',['Calm',244,0,12,0,192,60],'tailwind,haze,screech,foulplay'],'dragonite','gholdengo','kingambit'],[T('move screech foe','')]);
plan('SC-luna','先制いやなおとからガチグマ',[['Murkrow','Eviolite','Prankster','Ghost',['Calm',244,0,12,0,192,60],'tailwind,quash,screech,foulplay'],['Ursaluna','Flame Orb','Guts','Normal','adamant','facade,headlongrush,earthquake,protect'],'gholdengo','dragonite'],[T('move screech foe','')]);

// 8. Room with Instruct, set-up behind redirection, perish trap
const oran=['Oranguru','Sitrus Berry','Inner Focus','Ghost',slow('Quiet',0,252),'instruct,trickroom,psychic,protect',{spe:0}];
const tork=['Torkoal','Charcoal','Drought','Fire',slow('Quiet',0,252),'eruption,weatherball,earthpower,protect',{spe:0}];
plan('IN-tork','トリックルームからふんか＋さいはい',[oran,tork,'garchomp','gholdengo'],[T('move trickroom','move protect'),T('move instruct -2','move eruption')]);
plan('IN-moon','トリックルームからハイパーボイス＋さいはい',[oran,['Ursaluna-Bloodmoon','Life Orb',"Mind's Eye",'Normal',slow('Quiet',0,252),'hypervoice,earthpower,bloodmoon,protect',{spe:0}],tork,'incineroar'],[T('move trickroom','move protect'),T('move instruct -2','move hypervoice')]);
plan('IN-luna','トリックルームからからげんき＋さいはい',[oran,['Ursaluna','Flame Orb','Guts','Normal',['Brave',252,252,0,0,4,0],'facade,headlongrush,earthquake,protect',{spe:0}],tork,'incineroar'],[T('move trickroom','move protect'),T('move instruct -2','')]);
plan('BD-azu','このゆびとまれの隣ではらだいこ',[['Maushold','Focus Sash','Friend Guard','Ghost','jolly','followme,protect,taunt,superfang'],azu,'gholdengo','dragonite'],[T('move followme','move bellydrum')]);
plan('BD-azu-copy','はらだいこ後にカラミンゴがきょうえん',[['Indeedee-F','Rocky Helmet','Psychic Surge','Fairy',slow('Relaxed',0,0),'followme,helpinghand,healpulse,psychic',{spe:0}],azu,'flamigo','gholdengo'],[T('move followme','move bellydrum'),T('switch flamigo','',{when:[[1,'boost','atk']]})]);
plan('FM-gold','このゆびとまれの隣でわるだくみ',[['Maushold','Focus Sash','Friend Guard','Ghost','jolly','followme,protect,taunt,superfang'],['Gholdengo','Leftovers','Good as Gold','Water',['Modest',252,0,60,180,12,4],'makeitrain,shadowball,protect,nastyplot'],'dragonite','kingambit'],[T('move followme','move nastyplot')]);
plan('FM-volc','このゆびとまれの隣でちょうのまい',[['Maushold','Focus Sash','Friend Guard','Ghost','jolly','followme,protect,taunt,superfang'],'volcarona','dragonite','gholdengo'],[T('move followme','move quiverdance')]);
const goth=['Gothitelle','Sitrus Berry','Shadow Tag','Ghost',['Sassy',252,0,116,0,140,0],'fakeout,protect,psychic,helpinghand',{spe:0}];
plan('PT-poli','かげふみ＋ほろびのうた',[goth,['Politoed','Leftovers','Drizzle','Ghost',['Calm',252,0,60,4,76,116],'perishsong,protect,icywind,weatherball'],'incineroar','dragonite'],[T('move fakeout foe','move perishsong'),T('move protect','move protect'),T('',''),T('switch incineroar','switch dragonite')]);
plan('PT-murk','同・いたずらごころのほろびのうた',[goth,['Murkrow','Eviolite','Prankster','Ghost',['Calm',244,0,12,0,192,60],'perishsong,protect,foulplay,haze'],'incineroar','dragonite'],[T('move fakeout foe','move perishsong'),T('move protect','move protect'),T('',''),T('switch incineroar','switch dragonite')]);

// 9. Terrain seeds
plan('SE-inde','サイコシードのオオニューラ',[['Indeedee-F','Rocky Helmet','Psychic Surge','Fairy',slow('Relaxed',0,0),'followme,helpinghand,trickroom,psychic',{spe:0}],['Sneasler','Psychic Seed','Unburden','Flying','offense','acrobatics,closecombat,direclaw,protect'],'gholdengo','dragonite'],[]);
plan('SE-rilla','グラスシードのオオニューラ',['rillaboom',['Sneasler','Grassy Seed','Unburden','Flying','offense','acrobatics,closecombat,direclaw,protect'],'gholdengo','dragonite'],[]);
plan('SE-rilla-hawl','グラスシードのルチャブル',['rillaboom',['Hawlucha','Grassy Seed','Unburden','Flying','offense','acrobatics,closecombat,stoneedge,protect'],'gholdengo','dragonite'],[]);
plan('TG-volbeat','先制ほたるびをバトンタッチ',[['Volbeat','Focus Sash','Prankster','Ghost',['Calm',252,0,4,0,252,0],'tailglow,batonpass,encore,tailwind'],'incineroar','hydreigon','gholdengo'],[T('move tailglow','move fakeout foe'),T('move batonpass','',{send:'gholdengo'})]);

function team(p,{script=p.script,sets=p.sets,id=p.id}={}){
  return {id,title:p.idea,packed:pack(structuredClone(sets)),leads:sets.slice(0,2).map(s=>toID(s.species)),script};
}
module.exports={plans,plan,team,S,T};
if(require.main===module){
  const {TeamValidator}=require('@pkmn/sim');
  const v=TeamValidator.get('gen9vgc2024regh');
  for(const p of plans){const e=v.validateTeam(structuredClone(p.sets));if(e)console.log(p.id,e.join(' / '));}
  console.log(plans.length);
}
