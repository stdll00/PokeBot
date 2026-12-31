'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {game,roster,core,duel}=require('./bench.cjs');
const offlineHTML=require('../../../docs/offline.js');
const team=id=>roster.find(t=>t.id===id);
const battle=(t,teams)=>{
  const b=game.start(teams,[426,8,991,3]);
  t.after(()=>b.destroy());
  return b;
};

test('every preset is legal, with no shared reserve or double tera in the available orders',t=>{
  assert.equal(roster.length,55);
  assert.equal(roster.filter(t=>!t.trigger).length,24);
  const validator=core.TeamValidator.get(game.formatid);
  for(const r of roster){
    assert.equal(validator.validateTeam(core.Teams.unpack(r.packed)),null,r.id);
    const teams=[r,team('rain')],b=battle(t,teams);
    const choices=game.choices(b.p1);
    assert.ok(choices.length,r.id);
    assert.ok(choices.every(([a,b])=>!(a.tera&&b.tera)&&!(a.swap&&a.swap===b.swap)),r.id);
    const order=game.order(game.decide(b,0,teams));
    assert.ok(choices.some(p=>game.order(p)===order),r.id);
  }
});

test('four of six can be reselected without losing the other two',t=>{
  const sets=[...core.Teams.unpack(team('J040').packed),...core.Teams.unpack(team('rain').packed).slice(0,2)];
  assert.throws(()=>game.custom(core.Teams.export(sets.slice(0,3))),/4〜6/);
  const custom=game.custom(core.Teams.export(sets));
  custom.order='561234';
  const first=battle(t,[custom,team('burn')]);
  assert.deepEqual(first.p1.pokemon.map(p=>p.species.id),['pelipper','archaludon','sneaselhisui','espathra']);
  custom.order='345612';
  const next=battle(t,[custom,team('burn')]);
  assert.deepEqual(next.p1.pokemon.map(p=>p.species.id),['flamigo','kingambit','pelipper','archaludon']);
});

test('manual Fling and Psychic tera trigger both items, then Costar copies the boosts',t=>{
  const teams=[team('J040'),team('rain')],b=battle(t,teams);
  const choice=game.choices(b.p1).find(p=>game.order(p)==='move fling -2, move storedpower 1 terastallize');
  game.resolve(b,[choice,game.decide(b,1,teams)]);
  const ally=b.p1.active[1];
  assert.equal(ally.terastallized,'Psychic');
  assert.equal(ally.item,'');
  assert.equal(ally.boosts.spa,2);
  assert.equal(ally.boosts.spe,2);
  assert.equal(b.p1.requestState,'switch');
  assert.equal(game.decide(b,1,teams,'expert'),null);
  game.resolve(b,[game.choices(b.p1).find(p=>game.order(p)==='switch 3, pass'),null]);
  assert.equal(b.p1.active[0].species.id,'flamigo');
  assert.deepEqual(b.p1.active[0].boosts,ally.boosts);
  assert.equal(b.turn,2);
});

test('a turn-one pivot suggests Costar and resumes the pending attacks',t=>{
  for(const id of ['K001','K013','K001F']){
    const teams=[team(id),team('rain')],b=battle(t,teams);
    const before=JSON.stringify(b.toJSON());
    game.decide(b,1,teams,'expert');
    assert.equal(JSON.stringify(b.toJSON()),before);
    const plans=teams.map((_,i)=>game.decide(b,i,teams));
    assert.match(game.order(plans[0]),/^move uturn -2, .* terastallize$/);
    game.resolve(b,plans);
    assert.equal(b.p1.requestState,'switch');
    assert.equal(b.p1.active[1].boosts.spe,id==='K013'?2:1);
    const swap=game.decide(b,0,teams);
    assert.equal(game.order(swap),'switch 3, pass');
    game.resolve(b,[swap,null]);
    const copy=b.log.findIndex(l=>l.includes('|-copyboost|p1a: Flamigo|'));
    assert.ok(copy>=0);
    assert.ok(b.log.slice(copy+1).some(l=>l.startsWith('|move|p1b: ')));
  }
});

test('a fainted lead can be revived and use Explosion twice',t=>{
  const teams=[team('B006'),team('rain')],b=battle(t,teams);
  for(let i=0;i<2;i++){
    const orders=teams.map((_,k)=>game.decide(b,k,teams));
    assert.match(game.order(orders[0]),/^move explosion.*move revivalblessing$/);
    game.resolve(b,orders);
    const revive=game.decide(b,0,teams);
    assert.equal(revive[1].revival,true);
    assert.equal(revive[1].swap,1);
    game.resolve(b,[revive,null]);
    assert.ok(b.p1.active[0].hp>0);
  }
  assert.equal(b.turn,3);
});

test('expert rollouts change neither the real battle nor its random state',t=>{
  const teams=[team('J040'),team('rain')],b=battle(t,teams);
  const before=JSON.stringify(b.toJSON());
  const plans=teams.map((_,i)=>game.decide(b,i,teams,'expert'));
  assert.equal(JSON.stringify(b.toJSON()),before);
  game.resolve(b,plans);
  assert.notEqual(JSON.stringify(b.toJSON()),before);
});

test('AI battles with a charged move, Commander and Revival Blessing finish',()=>{
  for(const [a,b] of [['J008','burn'],['command','J001'],['B006','rain']]){
    const [winner,turn]=duel([team(a),team(b)],['normal','expert'],[426,8,991,3]);
    assert.match(winner,/^P[12]$/);
    assert.ok(turn>0&&turn<60);
  }
});

test('standalone download embeds all scripts, CSS, art and licenses',()=>{
  const html=offlineHTML(offlineHTML.files.map(file=>fs.readFileSync(path.join(__dirname,'../../../docs',file),'utf8')));
  assert.doesNotMatch(html,/<script defer src|<link rel="stylesheet"|url\(arena\.svg\)|href="licenses.txt"/);
  assert.match(html,/data:image\/svg\+xml,/);
  assert.match(html,/data:text\/plain;charset=utf-8,/);
  const scripts=offlineHTML.files.filter(file=>file.endsWith('.js')).length;
  assert.equal(html.split('<script>').length,scripts+1);
  assert.equal(html.split('</script>').length,scripts+1);
});

test('combo uses the planned setup, then exactly the existing expert search',t=>{
  for(const [id,opening] of [
    ['SB06',['move simplebeam -2, move shellsmash']],
    ['RL02',['move psychup -2, move shellsmash']],
    ['SB02',['move protect, move endure','move simplebeam -2, switch 3']],
  ]){
    const teams=[team(id),team('double')];
    const b=battle(t,teams);
    const choose=level=>game.order(game.decide(b,0,teams,level));
    for(const expected of opening){
      assert.equal(choose('combo'),expected);
      const shield=game.choices(b.p2).find(p=>game.order(p)==='move protect, move protect');
      assert.ok(shield);
      game.resolve(b,[game.decide(b,0,teams,'combo'),shield]);
    }
    const before=JSON.stringify(b.toJSON());
    assert.equal(choose('combo'),choose('expert'));
    assert.equal(JSON.stringify(b.toJSON()),before);
  }
});

test('combo uses expert from the start when a preset opening is unavailable',t=>{
  for(const lead of [team('rain'),{...team('SB02'),order:'2134'}]){
    const teams=[lead,team('sand')];
    const b=battle(t,teams);
    const choose=level=>game.order(game.decide(b,0,teams,level));
    assert.equal(choose('combo'),choose('expert'));
  }
});
