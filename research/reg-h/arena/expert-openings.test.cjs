'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {core,game}=require('./bench.cjs');
const {field,team,play,studies}=require('./expert-openings.cjs');
const {summarize}=require('./expert-report.cjs');
const {loadCSV}=require('../sweep/stats.cjs');
const read=name=>loadCSV(__dirname+'/expert-'+name+'.csv');
const strings=row=>Object.fromEntries(Object.entries(row).map(([key,v])=>[key,String(v)]));

test('expert controls isolate the selected instruction or ability on the same four sets',()=>{
  const validator=core.TeamValidator.get(game.formatid);
  for(const [id,policy] of studies.confirm){
    const base=team(id,'combo'),other=team(id,policy);
    assert.equal(validator.validateTeam(core.Teams.unpack(other.packed)),null);
    if(policy==='scrappy'){
      const sets=core.Teams.unpack(other.packed);
      const bird=sets.find(s=>s.species==='Flamigo');
      assert.equal(bird.ability,'Scrappy');
      bird.ability='Costar';
      other.packed=core.Teams.pack(sets);
    }
    if(policy==='noBeam'){
      assert.equal(other.stack.beam,false);
      other.stack.beam=true;
    }
    if(policy==='solo'){
      assert.equal(other.relay.support,false);
      other.relay.support=true;
    }
    assert.deepEqual(other,base);
  }
});

test('all opponent blocks, intervals and matched comparisons reproduce from individual games',()=>{
  const games=read('games');
  const tables=summarize(games);
  for(const [key,table] of Object.entries(tables))assert.deepEqual(read(key),table.map(strings));
  for(const r of games){
    if(r.policy==='noBeam')assert.equal(+r.beam,0);
    if(r.policy==='scrappy')assert.equal(+r.copy,0);
    if(r.id==='SB02'&&r.policy!=='expert')assert.equal(r.first,'move protect / move endure');
    if(r.id==='SB06'&&r.policy==='combo')assert.equal(r.first,'move simplebeam -2 / move shellsmash');
  }
});

test('replay both seats and the scripted and unscripted openings against expert opponents',()=>{
  const games=read('games');
  for(const [stage,id,policy,index] of [
    ['screen','SB02','expert',22],['opening','SB06','combo',0],
    ['confirm','RL02','solo',24],['confirm','SB02','combo',46]
  ]){
    const r=games.find(g=>g.stage===stage&&g.id===id&&g.policy===policy&&+g.index===index);
    const opp=field.find(t=>t.id===r.opp);
    const result=play(team(id,policy),opp,policy,+r.series,index,+r.round);
    for(const [key,v] of Object.entries(result))assert.equal(r[key],String(v),key);
  }
});
