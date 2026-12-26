// The original score remains available. This alternative gives less weight to
// sheer wins and rewards observed combinations in games that were won.
const {flag}=require('./events.cjs');
const {weights,score}=require('./stats.cjs');
const emphasis={...weights,win:5,winLayered:10,winConvert:5};
function layered(m) {
  return ((m&flag.policy) && (m&(flag.ability|flag.gift))) ||
    (m&(flag.chain|flag.copy|flag.last));
}
function outcomes(d,mode,ref='plain') {
  const i=d.modes.indexOf(mode),j=d.modes.indexOf(ref);
  if (Math.min(i,j)<0) throw Error('Missing arm in '+d.id);
  let layeredCount=0,winLayered=0,activeGain=0,layeredGain=0,convertedGain=0;
  for(const board of d.games) for(const row of board) {
    const m=row[i],win=m&flag.win,extra=layered(m);
    if(extra) {layeredCount++;winLayered+=win;}
    if(win && !(row[j]&flag.win)) {
      if(m&flag.engaged) activeGain++;
      if(extra) layeredGain++;
      if(m&flag.convert) convertedGain++;
    }
  }
  return {layered:layeredCount,winLayered,activeGain,layeredGain,convertedGain};
}
function evaluate(d,r) {
  const extra=outcomes(d,r.mode,r.ref);
  const focus=score({...r,...extra},emphasis);
  const bonus=score({...r,...extra,win:0,lift:0},emphasis);
  return {...extra,focus,bonus};
}
module.exports={emphasis,layered,outcomes,evaluate};
