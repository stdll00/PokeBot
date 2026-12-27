'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const block=id=>html.split('<script id="'+id+'"')[1].split('</script>')[0].replace(/^[^>]*>/,'');
const data=JSON.parse(block('data'));
const {prepare,selectRows,line,detail}=vm.runInNewContext(block('logic')+'\n;({prepare,selectRows,line,detail})');
const plans=prepare(data);
function pick(overrides={}) {
  return selectRows(plans,{rule:'sv',phase:'check',sort:'score',weights:[0,0,0,0,0,0],query:'',...overrides});
}
test('Every view contains four complete sets and a matched result',()=>{
  new vm.Script(block('ui'));
  const keys=new Set();
  for(const r of plans) {
    const key=r.id+' '+r.check;
    assert(!keys.has(key));keys.add(key);
    assert.equal(r.team.length,4);
    for(const set of r.team) {
      assert.equal(set.moves.length,4);
      assert.equal(set.paste.match(/^- /gm).length,4);
    }
    const result={...r,score:r.points};
    assert(!/NaN|undefined/.test(line(result)+detail(result)),r.id);
    assert.equal(r.arms.find(([m])=>m===r.mode)[1],r.win);
    assert.equal(!!r.tests.length,r.check);
  }
  assert.equal(keys.size,874);
});

test('The unlisted shortlist is limited to confirmed rows that beat both controls',()=>{
  const confirmed=plans.filter(r=>r.check);
  assert.equal(confirmed.length,73);
  const shortlist=['sv','md'].flatMap(rule=>Array.from(pick({rule,band:'unlisted',sure:true,plus:true}),r=>r.id));
  assert.deepEqual(shortlist.sort(),['K001','U029','U030','U129','U186']);
});

test('An exploratory second hit never replaces the declared primary arm',()=>{
  const row=pick({query:'U135',sure:true})[0];
  assert.equal(row.mode,'select');
  assert.equal(row.win,372);
  assert.equal(row.points,19.06);
  const repeat=row.arms.find(([mode])=>mode==='repeat');
  assert.equal(repeat[1],374);
  assert.equal(repeat[2],23.54);
  assert.equal(repeat[3],174);
  assert(detail(row).includes('23.54'));
  assert.equal(pick({query:'U129',band:'unlisted',sure:true})[0].win,379);
});
test('Kana search covers the reserves and does not mistake missing months for rarity',()=>{
  assert(pick({query:'るちゃぶる カラミンゴ なげつける'}).some(r=>r.id==='L023'));
  assert.equal(pick({query:'バスラオ',band:'missing'}).at(0).id,'L102');
  assert(!pick({query:'バスラオ',band:'unlisted'}).length);
  assert(pick({phase:'screen',query:'ジュナイパー',band:'unlisted',plus:true}).some(r=>r.id==='U029'));
});
test('Extra weights use achieved wins over all games, leaving the published score intact',()=>{
  const f={query:'L102',plus:true,sure:true};
  const base=pick(f)[0],bonus=pick({...f,weights:[0,10,0,0,0,0]})[0];
  assert.equal(base.points,13.32);
  assert.equal(bonus.score,base.points+10*295/1536);
  assert.equal(base.points,pick(f)[0].score);
  const b=pick({query:'B006',phase:'screen',song:true,boom:true})[0];
  assert.equal(b.events[4],6);
  assert.equal(b.events[3],12);
});
test('Retries use their own comparison pool and berry chains have verified events',()=>{
  assert.equal(plans.filter(r=>r.retry).length,6);
  const u=pick({query:'U029'})[0];
  assert.equal(u.n,1536);
  assert.equal(u.retry.n,640);
  assert(detail(u).includes('280 / 272'));
  assert(!pick({query:'U029',phase:'screen'})[0].retry);
  const j=pick({query:'ごうかざる チイラのみ',phase:'screen',band:'unlisted'}).find(r=>r.id==='J012');
  assert.equal(j.extra.dual,5);
  assert(detail(j).includes('チイラのみを味方に投げて'));
  assert.equal(pick({query:'J001',phase:'screen',boom:true})[0].extra.boom,43);
  const blast=pick({query:'J001',boom:true,sure:true})[0];
  assert.equal(blast.extra.boom,297);
  assert(detail(blast).includes('強化し即爆発 − 強化なし即爆発'));
  assert.equal(pick({query:'J008',sure:true})[0].extra.dual,27);
  assert.equal(pick({query:'J012'})[0].mode,'hit');
  assert.equal(j.mode,'psych');
  assert.equal(plans.filter(r=>r.wide).length,4);
  assert.equal(blast.wide.mode,'pick');
  assert(!j.wide);
  assert(detail(pick({query:'J040'})[0]).includes('409 / 800勝'));
  assert.equal(pick({query:'J040'})[0].win,272);
});
test('Separate fields, paired controls and selection order',()=>{
  const x=pick({rule:'md',query:'X002',plus:true,sure:true})[0];
  assert.equal(x.n,1280);
  assert.equal(x.team[1].name,'シャリタツ');
  assert.equal(x.diff,9.69);
  assert.equal(pick({rule:'md',phase:'screen',query:'X002'})[0].n,128);
  assert.equal(pick({rule:'md',query:'V005',plus:true}).length,0);
  assert.equal(pick({query:'B012',phase:'screen'})[0].team[0].name,'イエッサン（♀）');
  assert.equal(pick({rule:'md',phase:'screen',query:'C026',band:'unlisted'})[0].team[1].name,'ポットデス');
});

test('an allied switch separates attacking a foe from copying the boosts',()=>{
  const row=pick({query:'バルジーナ とんぼがえり',band:'unlisted',sure:true})[0];
  assert.equal(row.id,'K001');
  assert.equal(row.win,300);
  assert.equal(row.extra.transfer,284);
  assert(detail(row).includes('味方に当てて交代 − 相手に当てて交代'));
  assert.equal(pick({query:'K013'})[0].win,386);
  assert.equal(pick({query:'K062',plus:true}).length,0);
});
