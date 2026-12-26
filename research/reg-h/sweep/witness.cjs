// High bits are added arithmetically so the compact legacy masks remain readable.
// A record is an event in a battle, regardless of the ultimate winner.
const {Dex}=require('@pkmn/sim');
const {measure,flag}=require('./events.cjs');
const extra=['anger','psych','costar','maxCopy','copyHit','copyKO','support','redirected',
  'help','reviveBoom','third','doubleKO','setupKO','recovered','backlash'];
const bits=Object.fromEntries(extra.map((name,i)=>[name,2**(31+i)]));
const test=(v,name)=>Math.floor(v/bits[name])%2===1;
const short=name=>Dex.species.get(name).baseSpecies;
// Observe the intended red targets for the sole purpose of logging Follow Me.
// This callback runs after both sides have chosen their commands.
function observer() {
  const aims=new Map();
  function chosen(b,blue,red) {
    red.forEach((a,i)=>{
      const [action,id,target]=a.split(' ');
      const who=b.p2.active[i];
      if (who?.hp && action==='move' && Number(target)>0) {
        aims.set([b.turn,String(who),Dex.moves.get(id).name].join('/'),Number(target));
      }
    });
  }
  return {chosen,aims};
}
function witness(game,p,aims=new Map()) {
  let mask=measure(game,p);
  const left='p1a: '+short(p.team[0].species),right='p1b: '+short(p.team[1].species);
  const source=Dex.moves.get(p.trigger).name;
  const found=new Set();
  const stages=new Map(),copy=new Set();
  let act='',move='',turn=0,armed=false,follow='',boom=0,returned=false,trigger=false;
  let firstDamage=false,knocks=0,member=false;
  const stage=q=>{if(!stages.has(q)) stages.set(q,{});return stages.get(q);};
  const positive=q=>Object.values(stage(q)).some(v=>v>0);
  for(const line of game.log) {
    const [,ev,q='',v='',n='']=line.split('|');
    if (ev==='turn') {turn=+q;follow='';}
    if (['turn','cant','faint','upkeep','switch','drag'].includes(ev)) {
      if(ev!=='faint') {trigger=false;act='';move='';}
      if(ev==='switch'||ev==='drag') {
        stages.delete(q);copy.delete(q);
        if(q.startsWith('p1b:')) armed=false;
        if(q===left && returned) found.add('recovered');
      }
    }
    if (ev==='move') {
      act=q;move=v;
      trigger=q===left && move===source;
      member=copy.has(q)&&positive(q);
      firstDamage=true;knocks=0;
    }
    if(ev==='-clearallboost') {stages.clear();armed=false;copy.clear();}
    if(ev==='-clearboost') {stages.delete(q);copy.delete(q);if(q===right)armed=false;}
    if(ev==='-clearnegativeboost') for(const k in stage(q)) stage(q)[k]=Math.max(0,stage(q)[k]);
    if(ev==='-boost'||ev==='-unboost'||ev==='-setboost') {
      const delta=(ev==='-unboost'?-1:1)*Number(n);
      stage(q)[v]=Math.max(-6,Math.min(6,ev==='-setboost'?delta:(stage(q)[v]||0)+delta));
      if(trigger && q===right && line.includes('ability: Anger Point') && stage(q).atk===6) {
        found.add('anger');armed=true;
      }
    }
    if (ev==='-heal' && q.startsWith('p1') && line.includes('Revival Blessing') && boom) returned=true;
    if (ev==='-enditem' && trigger && q===right && v==='Weakness Policy' && !n) armed=true;
    if (ev==='-copyboost' && q.startsWith('p1') && v===right && armed && positive(v)) {
      stages.set(q,{...stage(v)});
      if (line.includes('Psych Up')) found.add('psych');
      if (line.includes('Costar')) found.add('costar');
      if (stage(v).atk===6) found.add('maxCopy');
      copy.add(q);
    }
    if (ev==='-singleturn' && q.startsWith('p1') && v==='move: Follow Me' && q.includes('Indeedee')) {
      follow=q;found.add('support');
    }
    if (ev==='-singleturn' && q.startsWith('p1') && v==='Helping Hand' && line.includes('Indeedee')) {
      found.add('support');found.add('help');
    }
    if(ev==='move' && q.startsWith('p2') && follow && n===follow) {
      const chosen=aims.get([turn,act,move].join('/'));
      if(chosen && chosen!==(follow.startsWith('p1a')?1:2)) found.add('redirected');
    }
    if(ev==='-damage' && !n && move==='Earthquake' && act===right && q===left && found.has('anger')) {
      found.add('backlash');
      mask|=flag.multi;
      if (v==='0 fnt') mask|=flag.friendlyKO;
    }
    if(ev==='-damage' && !n && q.startsWith('p2') && act.startsWith('p1')) {
      if (move==='Explosion' && firstDamage) {
        ++boom;
        if (returned && boom>=2) found.add('reviveBoom');
        if (returned && boom>=3) found.add('third');
      }
      firstDamage=false;
      if (member) {found.add('copyHit');if(v==='0 fnt')found.add('copyKO');}
      if (v==='0 fnt') {
        if(++knocks===2)found.add('doubleKO');
        if(armed && act===right && positive(act))found.add('setupKO');
      }
    }
  }
  if(found.has('psych') || found.has('costar') || found.has('reviveBoom')) mask|=flag.chain;
  for (const name of found) mask+=bits[name];
  if(!Number.isSafeInteger(mask)) throw Error('Event mask overflow');
  return mask;
}
function markers(d,mode) {
  const i=d.modes.indexOf(mode);
  if (i<0) throw Error('Unknown policy '+mode);
  const values=d.games.flat().map(row=>row[i]);
  const detail={};
  for(const name of extra) {
    const seen=values.filter(v=>test(v,name));
    detail[name]=seen.length;
    detail['win'+name[0].toUpperCase()+name.slice(1)]=seen.filter(v=>v&flag.win).length;
  }
  return detail;
}
module.exports={observer,witness,markers,extra,bits,test};
