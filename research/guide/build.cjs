'use strict';
// Rebuild the offline viewer from the published CSVs and replayable teams.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {sv,md,csv,teams,byId}=require('./plans.cjs');
const {paste:svPaste}=require('../reg-h/sweep/catalog.cjs');
const {paste:mdPaste,dex}=require('../champions/rules.cjs');
const ja=require('./ja.json');
const sources=[
  // Results in the same pool must stay separate from the exploratory rows.
  [sv,'trial-results',30],
  [sv,'sneak-results',4],
  [sv,'extra-results',11],
  [md,'results',9], [md,'sushi-fresh',2,'sushi-counter'],
  [md,'transfer',8,'transfer-stress'],
  [sv,'unlisted-results',211], [sv,'relay-results',93], [sv,'blast-results',61],
  [sv,'pivot-results',67], [sv,'pivot-check',4],
  [sv,'handoff-results',59], [sv,'handoff-check',5],
  [md,'tea-results',53], [md,'inherit-results',138], [md,'encore-results',53], [md,'sushi-results',66],
];
const video={V001:'シンプルビームと毒寿司',V002:'なみのりできずなへんげ',V003:'いかりのつぼを複製',
  V004:'たこがためとあまのじゃく',V005:'だいばくはつと蘇生',V006:'もらいびを渡す',
  V007:'ふくろだたきからメガシンカ',V008:'いかりのつぼを複製',V009:'ぶんまわすからメガシンカ'};
function title(id,p) {
  if(video[id])return video[id];
  if(id.startsWith('Y'))return 'だいばくはつ・ほろびのうた';
  const move=ja[dex.moves.get(p.trigger).name];
  assert(move,'Missing move '+p.trigger);
  if(id[0]==='K')return move+'できょうえん';
  if(id[0]==='J')return move+(p.burst?'でだいばくはつを強化':'とじゃくてんほけん');
  return move+({R:'といかりのつぼ',B:'と蘇生',H:'ときょうせい',D:'ときょうせい',X:'と毒寿司'}[id[0]]||'');
}
function records(entries=teams(),files=sources) {
  const sets=[],index=new Map(),rows=[];
  // The repeat study has its own opponents and never replaces the primary result.
  const repeats=csv(sv,'retry-results-modes'),contrasts=csv(sv,'retry-results-pairs');
  const wide=byId(csv(sv,'wide-results')),widePairs=csv(sv,'wide-results-pairs');
  function followup(id){
    const r=wide.get(id);
    if(!r)return;
    const tests=widePairs.filter(t=>t.id===id&&t.mode===r.mode).map(t=>{
      assert.equal(+t.win,+r.win);
      assert.equal(+t.n,+r.n);
      assert.equal(+t.gain-t.loss,+t.win-t.refWin);
      return [t.ref,+t.refWin,+t.liftPP,+t.low,+t.high];
    });
    assert.deepEqual(tests.slice(0,2).map(t=>t[0]),['plain','standard']);
    return {tests,n:+r.n,win:+r.win,mode:r.mode,points:+r.romance};
  }
  function repeatStudy(id){
    const group=repeats.filter(t=>t.id===id);
    if(!group.length)return;
    const wins=new Map(group.map(t=>[t.mode,+t.win]));
    const n=+group[0].n;
    assert.equal(wins.size,7);
    assert(group.every(t=>+t.n===n));
    const tests=[['retry','open'],['tempo','retry'],['careful','retry'],['repeat','open']].map(([m,ref])=>{
      const row=contrasts.find(t=>t.id===id&&t.mode===m&&t.ref===ref);
      assert.equal(+row.win,wins.get(m));
      assert.equal(+row.refWin,wins.get(ref));
      return [m,ref,+row.liftPP,+row.low,+row.high];
    });
    return {n,wins:Object.fromEntries(wins),tests};
  }
  function setId(s,md) {
    const paste=(md?mdPaste:svPaste)([s]);
    if(!index.has(paste)) {
      const translate=k=>{assert(ja[k],'Missing name '+k);return ja[k];};
      index.set(paste,sets.length);
      sets.push({name:translate(s.species),item:translate(s.item),ability:translate(s.ability),
        type:md?'':translate('type:'+s.teraType),moves:s.moves.map(translate),paste});
    }
    return index.get(paste);
  }
  for(const [dir,stem,count,hard] of files) {
    const all=csv(dir,stem);
    const main=all.filter(r=>r.phase!=='hard');
    const check=['trial-results','results','sushi-fresh','transfer','sneak-results','extra-results','handoff-check','pivot-check'].includes(stem);
    const other=byId(hard?csv(dir,hard):all.filter(r=>r.phase==='hard'));
    const pairs=check?csv(dir,stem+'-pairs').filter(r=>r.phase!=='hard'):[];
    const modes=csv(dir,stem+'-modes').filter(r=>r.phase!=='hard');
    assert.equal(main.length,count,stem);
    for(const r of main){
      const {id,band,peak,both}=r,p=entries.get(id);
      const mode=r.selected||r.mode;
      const n=+r.n,win=+r.win,plain=+r.plain,standard=+r.standard,diff=+r.minPP;
      const group=modes.filter(a=>a.id===id),e=group.find(a=>a.mode===mode);
      assert.equal(p.sets.length,4);
      assert.equal(win,+e.win,id);
      assert.equal(+group.find(a=>a.mode==='plain').win,plain);
      assert.equal(+group.find(a=>a.mode==='standard').win,standard);
      assert(Math.abs(100*(win-Math.max(plain,standard))/n-diff)<0.006,id);
      const points=+(r.romance||r.minFocus);
      assert(Number.isFinite(points));
      const events=[e.winMulti,e.winTwice,e.winBoom??e.winBlast,e.winDouble,e.winSong,e.winPerish].map(Number);
      assert(events.every(k=>Number.isInteger(k)&&k>=0&&k<=win),id);
      const tests=pairs.filter(a=>a.id===id).map(a=>{
        assert.equal(+a.gain-a.loss,+a.win-a.refWin);
        assert.equal(+a.n,n);
        return [a.mode,a.ref,+a.liftPP,+a.low,+a.high,+a.gain,+a.loss];
      });
      if(check)for(const ref of ['plain','standard']){
        assert(tests.some(a=>a[0]===mode&&a[1]===ref),id+' '+ref);
      }
      const h=other.get(id);
      if(h)assert.equal(h.selected||h.mode,mode);
      const max=p.peak??peak;
      const transfer=e.winPositiveCopy??e.winCostar??e.winCopy;
      const extra={gift:+e.winGift,policy:+e.winPolicy,transfer:+transfer,revive:+e.winRevive};
      if(id[0]==='J')Object.assign(extra,{berry:+e.winBerryBoost,boom:+e.winPolicyBoom,dual:+e.winDualCopy});
      assert(Object.values(extra).every(k=>Number.isInteger(k)&&k<=win),id);
      rows.push({id,md:!!p.md,check,mode,title:title(id,p),n,win,plain,standard,diff,points,events,
        sets:p.sets.map(s=>setId(s,p.md)),tera:p.tera,band:p.band||band,peak:max===''?null:Number((100*max).toFixed(4)),
        months:p.both??both,tests,extra,other:h?[+h.win,+h.n,+h.minPP]:undefined,
        retry:check&&id[0]==='U'?repeatStudy(id):undefined,
        wide:check&&id[0]==='J'?followup(id):undefined,
        arms:group.map(a=>[a.mode,+a.win,a.romance!==undefined?+a.romance:a.mode===mode?points:null,+a.winTwice]),
        source:(dir===md?'champions/':'reg-h/sweep/')+stem+'.csv'});
    }
  }
  return {sets,rows};
}
const stringify=items=>items.map(item=>JSON.stringify(item).replaceAll('<','\\u003c')).join(',\n');
function update(data,file=path.join(__dirname,'index.html')){
  const old=fs.readFileSync(file,'utf8');
  const mark='<script id="data" type="application/json">';
  const start=old.indexOf(mark),end=old.indexOf('</script>',start);
  assert(start>=0&&end>start);
  const payload='\n{"sets":[\n'+stringify(data.sets)+'\n],"rows":[\n'+stringify(data.rows)+'\n]}\n';
  assert.deepEqual(JSON.parse(payload),JSON.parse(JSON.stringify(data)));
  fs.writeFileSync(file,old.slice(0,start+mark.length)+payload+old.slice(end));
  console.log(data.sets.length,'sets',data.rows.length,'rows');
}
module.exports={records,sources,update};
if(require.main===module)update(records());
