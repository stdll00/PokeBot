'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {loadCSV}=require('./stats.cjs');
const {field}=require('./field.cjs');
const {play}=require('./play.cjs');
const {scenarios}=require('./validate.cjs');
const {counter}=require('./counter.cjs');
const {plans}=require('./pivot-check.cjs');
const {key,known,list,entry,guide}=require('./pivot.cjs');
const bench=require('./pivot-bench.cjs');
const {roster}=require('../arena/bench.cjs');

test('all 67 pairs are new in both directions and unlisted pairs have five observed months',()=>{
  const seen=known(),rows=list();
  assert.equal(rows.length,67);
  for(const r of rows){
    const pair=key(r.left,r.right);
    assert.ok(!seen.has(pair));
    seen.add(pair);
    const months=['202409','202410','202411','202412','202511'];
    assert.equal(+r.both,months.filter(m=>r['leftCount'+m]&&r['rightCount'+m]).length);
    if(r.band==='unlisted')assert.equal(+r.both,5);
    else assert.ok(+r.directions>0&&+r.peak<.05);
    assert.equal(r.band==='unlisted',r.peak===''&&r.directions==='0');
    assert.equal(entry(r).p.team[2].ability,'Costar');
  }
  assert.equal(rows.filter(r=>r.band==='unlisted').length,11);
});

test('on W2409-01 the immediate copy precedes the receiver attack and converts four KOs',()=>{
  const {opponent,seed}=scenarios('wide',2,27)[0].sample[1];
  assert.equal(opponent.id,'W2409-01');
  const row=plans().find(r=>r.id==='K001');
  const {p,simulate}=entry(row);
  const {log,winner}=play(p,opponent,'pivot',seed,{blue:guide,red:counter});
  assert.equal(winner,'Blue');
  const copy=log.findIndex(l=>l.includes('|-copyboost|p1a: Flamigo|p1b: Dudunsparce|'));
  assert.ok(copy>0&&copy<log.findIndex(l=>l.startsWith('|move|p1b: Dudunsparce|')));
  let user,count=0;
  for(const l of log){
    if(l.startsWith('|move|'))user=l.split('|')[2];
    if(l.startsWith('|-damage|p2')&&l.endsWith('|0 fnt')&&user==='p1a: Flamigo')count++;
  }
  assert.equal(count,4);
  assert.equal(simulate(opponent,'scrappy',seed)%2,0);
});

test('the follow-up changes only reserves and is playable as K001F',()=>{
  const p=bench.entry(bench.rows('fresh').find(r=>r.id==='K001')).variants;
  const team=p.get('pivot');
  assert.deepEqual(team.team.slice(0,2),p.get('original').team.slice(0,2));
  assert.equal(team.team[2].item,'Focus Sash');
  assert.equal(team.team[3].species,'Basculegion');
  assert.equal(team.packed,roster.find(r=>r.id==='K001F').packed);
  assert.equal(p.get('scrappy').team[2].ability,'Scrappy');
  assert.equal(p.get('standard').team[3].item,'Choice Scarf');
});

test('second retest uses 200 distinct quartets without any prior opponent roster',()=>{
  const key=names=>[...names].sort().join('/');
  const used=new Set(['tune','check','final','hard','fresh','wide'].flatMap(k=>field(k).map(b=>key(b.team.map(p=>p.species)))));
  const rows=loadCSV(__dirname+'/pivot-field.csv');
  assert.equal(rows.length,200);
  for(const {a,b,c,d} of rows){
    const hash=key([a,b,c,d]);
    assert.ok(!used.has(hash));used.add(hash);
  }
});
