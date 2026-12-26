// Read the study's simple, unquoted CSV files. All ratios use ALL battles in
// the mode as the denominator, including attempts that failed to set up.
const fs = require('node:fs');
const {plans} = require('./teams.cjs');
const boards = require('../opponents.cjs');
const weights = {
  win:20, lift:30, winBoom:10, winDouble:5, winSong:5, winPerish:10,
  winMulti:5, winTwice:10, winLink:5,
};
function read(file) {
  const [header,...lines] = fs.readFileSync(file,'utf8').trim().split(/\r?\n/);
  const keys = header.split(',');
  return lines.map(l=>Object.fromEntries(l.split(',').map((v,i)=>[keys[i],v])));
}
const data = read(process.argv[2] || __dirname + '/matches.csv');
const candidates = read(__dirname + '/candidates.csv');
const scenarios = process.argv[3] === 'extra' ? require('./extra.cjs') :
  boards.filter(b=>b.id.includes('-') === (process.argv[3] === 'tera'));
const scores = [];
for (const {id} of plans) {
  const candidate = candidates.find(x=>x.plan === id);
  const rows = data.filter(r=>r.plan === id && scenarios.some(b=>b.id === r.board));
  const byMode = {};
  for (const mode of new Set(rows.map(r=>r.mode))) {
    const group = rows.filter(r=>r.mode === mode);
    if (group.length !== scenarios.length || new Set(group.map(r=>r.board)).size !== scenarios.length ||
        group.some(r=>+r.n !== +data[0].n || +r.win + +r.loss + +r.other !== +r.n)) {
      throw Error('Incomplete results for ' + id + ' ' + mode);
    }
    const out = byMode[mode] = {};
    for (const key of Object.keys(group[0]).slice(3)) out[key] = group.reduce((sum,r)=>sum + Number(r[key]),0);
  }
  const {plain,full,core,once,song,early,defiant,pivot,pivotEarly,pivotPlain} = byMode;
  const lift = full.win - plain.win;
  const metrics = {...full,lift};
  const points = Object.entries(weights).reduce((s,[key,w])=>s+w*metrics[key]/full.n,0);
  const peak = Math.max(+candidate.rightGivenLeft,+candidate.leftGivenRight);
  scores.push({plan:id,frequency:candidate.frequency,
    pairMaxPct:candidate.frequency === 'unknown' ? '' : (100*peak).toFixed(2),
    points:points.toFixed(2), n:full.n,plain:plain.win,full:full.win,liftPP:(100*lift/full.n).toFixed(1),
    once:once?.win,core:core?.win,songOnly:song?.win,early:early?.win,defiant:defiant?.win,
    pivot:pivot?.win,pivotEarly:pivotEarly?.win,pivotPlain:pivotPlain?.win,
    ...Object.fromEntries(Object.entries(full).slice(4))});
}
const order = ['rare','unknown','familiar'];
scores.sort((a,b)=>order.indexOf(a.frequency)-order.indexOf(b.frequency) || b.points-a.points);
console.log(Object.keys(scores[0]).join(','));
for (const r of scores) console.log(Object.values(r).join(','));
