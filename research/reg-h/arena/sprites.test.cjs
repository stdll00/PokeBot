'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {roster,core}=require('./bench.cjs');
const ids=require('../../../docs/sprites.js');
test('every Pokémon in the bundled teams, and its other forms, maps to a PokeAPI image id',()=>{
  const missing=[];
  for(const t of roster)for(const set of core.Teams.unpack(t.packed)){
    const s=core.Dex.species.get(set.species);
    for(const name of [s.name,...(s.otherFormes||[])]){
      const id=core.Dex.species.get(name).id;
      if(!Number.isInteger(ids[id])||ids[id]<=0)missing.push(t.id+' '+name);
    }
  }
  assert.deepEqual(missing,[]);
});
test('regional and gendered forms use their own images, not the base species',()=>{
  assert.equal(ids.sneaselhisui,10235);
  assert.equal(ids.ursalunabloodmoon,10272);
  assert.equal(ids.basculegionf,10248);
  assert.equal(ids.indeedeef,10186);
  assert.equal(ids.palafinhero,10256);
  assert.equal(ids.maushold,10257);
  assert.equal(ids.mausholdfour,925);
  assert.notEqual(ids.taurospaldeaaqua,ids.tauros);
});
