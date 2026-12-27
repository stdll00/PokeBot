'use strict';
const glyphs={
  control:'M8 4h8c4 0 5 7 6 13 .4 3-2.8 4-4.6 2l-3.2-3.5H9.8L6.6 19C4.8 21 1.6 20 2 17 3 11 4 4 8 4ZM6 10h5M8.5 7.5v5M16 9h.1M18 12h.1',
  person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
  users:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1M17 4a4 4 0 0 1 0 8m2 2a5 5 0 0 1 3 5v1',
  cpu:'M7 6h10q4 0 4 4v6q0 4-4 4H7q-4 0-4-4v-6q0-4 4-4Zm5 0V2h-2m-2 9v3m8-3v3M1 11v4m22-4v4',
  settings:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 4v4h4V4zM13 10v4h4v-4zM7 16v4h4v-4z',
  restart:'M3 4v6h6M4 10a8.6 8.6 0 1 1 .5 6',
  close:'M6 6l12 12M6 18 18 6',check:'M4 12l5 5L20 6',arrow:'M4 12h15m-6-6 6 6-6 6',
  swap:'M3 7h17l-4-4m5 14H4l4 4',back:'M20 12H4m6-6-6 6 6 6',
  log:'M4 3h16v18H4zM8 8h8m-8 4h8m-8 4h5',download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01',
  play:'M6 4l14 8-14 8z',pause:'M7 4v16M17 4v16',step:'M5 5l10 7-10 7zM19 5v14',
  chevron:'M9 5l7 7-7 7',down:'M6 9l6 6 6-6',edit:'M4 16 16 4l4 4L8 20H4zM13 7l4 4',
  gem:'M3 9l4-5h10l4 5-9 12zM3 9h18M12 21 8 9l4-5 4 5-4 12',
  sparkle:'M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM18 2v6m-3-3h6',
  rain:'M6 14a4 4 0 0 1-1-8 6 6 0 0 1 11-1 5 5 0 0 1 2 9H6zm2 3-1 3m6-3-1 4m6-4-1 3',
  shield:'M12 2l9 4v5q-1 8-9 11-8-3-9-11V6zM8 11l3 3 5-5',
  target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 2v5m0 10v5M2 12h5m10 0h5',
  copy:'M9 9h12v12H9zM15 6V3H3v12h3',
};
function icon(name,size=18){
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+glyphs[name]+'"/></svg>';
}
// Original abstract elemental emblems. The battlefield uses only SVG geometry.
const types={
  Normal:['#8993a3','ノーマル','M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0m4 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0'],
  Fighting:['#ec653c','かくとう','M4 15V8l3-1 1 4V5l3-1 1 6V3l3 1 1 6V5l3 2v7l-4 7H8zm9-3-6 1 2 2 3-1-1 4 4-5z'],
  Flying:['#7b95ef','ひこう','M2 17 8 6l15-2-5 6-8 2 6 1-4 3-5 1-2 4z'],
  Poison:['#ac50ce','どく','M10 2h4l1 5 6 4v7l-5 3H7l-4-3v-7l6-4zm-3 9v3l4 1v-3zm10 0-4 1v3l4-1z'],
  Ground:['#b37a48','じめん','M1 19 8 7l4 6 4-10 7 16zM13 15l4-1-1-4z'],
  Rock:['#aa9559','いわ','M2 15 6 6l10-3 6 8-4 9H7zm6-1 9-2-2-6-4 2z'],
  Bug:['#8caa26','むし','M4 2l6 4h4l6-4-3 6 4 3-1 6-6 5V11h-4v11l-6-5-1-6 4-3z'],
  Ghost:['#7156bd','ゴースト','M3 20v-8a9 9 0 1 1 18 0v9l-5-3-4 4-5-4zm4-11v4l4 1v-3zm10 0-4 2v3l4-1z'],
  Steel:['#557f9c','はがね','M1 12 7 3h10l6 9-6 9H7zm7 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0'],
  Fire:['#f4513d','ほのお','M12 1q0 6-5 10L6 7q-9 12 5 15-4-3 1-10 5 5 2 10 11-3 5-16l-2 5q0-6-5-10z'],
  Water:['#2484eb','みず','M12 1 5 11a8 8 0 1 0 14 0zM6 14q0 6 6 6l-1-2q-2 0-3-4z'],
  Grass:['#35ac70','くさ','M3 18Q0 7 20 2q3 20-15 18L16 8 3 18z'],
  Electric:['#f3b221','でんき','M11 1 3 14h8L8 23 22 9h-9l5-8z'],
  Psychic:['#e75299','エスパー','M1 12Q12-4 23 12 12 28 1 12zm6 0a5 5 0 1 0 10 0 5 5 0 1 0-10 0m3 0a2 2 0 1 1 4 0 2 2 0 1 1-4 0'],
  Ice:['#29bcca','こおり','M11 1h2v4l4-2-4 5v3l4-2 1-4 1 3 4-1-2 3-6 2 6 2 2 3-4-1-1 3-1-4-4-2v3l4 5-4-2v4h-2v-4l-4 2 4-5v-3l-4 2-1 4-1-3-4 1 2-3 6-2-6-2-2-3 4 1 1-3 1 4 4 2V8L7 3l4 2z'],
  Dragon:['#604cdc','ドラゴン','M3 19 8 9 5 8l9-7v5l7-3-3 7 4 6-9-4-3 4 7-1 3 4-12 3zm9-11 1 2 3-1z'],
  Dark:['#55526a','あく','M8 2a10 10 0 1 1-6 13A8 8 0 1 0 8 2'],
  Fairy:['#e884c7','フェアリー','M12 1l4 7 7 4-7 4-4 7-4-7-7-4 7-4zm0 6-3 5 3 5 3-5z'],
  Stellar:['#18aaad','ステラ','M12 1l3 7 8 1-6 6 2 7-7-4-7 4 2-7-6-6 8-1z']
};
function emblem(t){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="'+(types[t]||types.Normal)[2]+'"/></svg>';
}
function chip(t){
  return '<span class="type" style="--type:'+(types[t]||types.Normal)[0]+'" title="'+(types[t]||types.Normal)[1]+'">'+emblem(t)+'</span>';
}
