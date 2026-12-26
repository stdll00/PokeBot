const fs = require('node:fs');
const path = require('node:path');
const {PRNG} = require('@pkmn/sim');
const {flag} = require('./events.cjs');
const weights = {
  win:20, lift:30, winBoom:10, winDouble:5, winSong:5, winPerish:10,
  winMulti:5, winTwice:10, winLink:5,
};
const tracked = ['boom','double','revive','song','perish','hit','multi','twice',
  'ability','policy','link','engaged','convert','friendlyKO','repeatBoost','crit','boostAttack',
  'super','triggerKO','enemy'];
const title = k=>'win' + k[0].toUpperCase() + k.slice(1);
const round = n=>Number(n.toFixed(2));
function score(row,config=weights) {
  return round(Object.entries(config).reduce((s,[k,w])=>s+w*Number(row[k])/row.n,0));
}
function counts(games,index,control) {
  let n=0,win=0,other=0,plain=0,gain=0,loss=0;
  const details = Object.fromEntries(tracked.flatMap(k=>[[k,0],[title(k),0]]));
  for (const row of games) {
    const mask = row[index], w = mask & flag.win, ref = row[control] & flag.win;
    n++;
    win += w;
    plain += ref;
    gain += w > ref;
    loss += w < ref;
    other += !!(mask & flag.other);
    for (const k of tracked) if (mask & flag[k]) {
      details[k]++;
      details[title(k)] += w;
    }
  }
  const lift = win-plain;
  const total = {n,plain,win,rate:round(100*win/n),lift,liftPP:round(100*lift/n),gain,loss,other,...details};
  return {...total,points:score(total)};
}
// Resample opponents, not turns or individual outcomes. All repetitions on one
// roster belong to a single block. Intervals are descriptive for a fixed pool.
function interval(differences,groups,draws=3000) {
  const blocks = new Map();
  for (const [i,d] of differences.entries()) {
    const g = groups[i];
    if (!blocks.has(g)) blocks.set(g,[0,0]);
    const b = blocks.get(g);
    b[0] += d;
    b[1]++;
  }
  const rng = new PRNG([2015,76,95,93]);
  const items = [...blocks.values()];
  const values = Array.from({length:draws},()=>{
    let total=0,n=0;
    for (let j=0;j<items.length;j++) {
      const [x,w] = items[rng.next(items.length)];
      total+=x; n+=w;
    }
    return 100*total/n;
  }).sort((a,b)=>a-b);
  return {blocks:items.length,low:round(values[Math.floor(draws*.025)]),high:round(values[Math.floor(draws*.975)])};
}
function read(dir,id) {
  const file = path.join(dir,id+'.json');
  const d = JSON.parse(fs.readFileSync(file,'utf8'));
  const {games,modes,boards,n} = d;
  if (id !== d.id || !Number.isInteger(n) || n<=0 || games.length !== boards.length || !boards.length ||
      new Set(boards).size!==boards.length || new Set(modes).size!==modes.length || !modes.length ||
      games.some(b=>b.length!==n || b.some(r=>r.length!==modes.length || r.some(v=>!Number.isInteger(v)||v<0)))) {
    throw Error('Malformed or incomplete result ' + file);
  }
  return d;
}
function summary(d,mode,ref='plain',groups) {
  const index = d.modes.indexOf(mode), control = d.modes.indexOf(ref);
  if (Math.min(index,control)<0) throw Error('Missing mode in ' + d.id);
  const total = counts(d.games.flat(),index,control);
  const by = d.games.map(g=>counts(g,index,control));
  const up = by.filter(r=>r.lift>0).length, down = by.filter(r=>r.lift<0).length;
  const ci = groups ? interval(by.map(r=>r.lift/r.n),groups) : {};
  return {mode,ref,...total,up,down,...ci};
}
function csv(rows,file) {
  if (!rows.length) throw Error('Empty table');
  const keys = Object.keys(rows[0]);
  const data = [keys.join(','),...rows.map(r=>keys.map(k=>{
    if (r[k] === undefined || /[,\r\n"]/.test(String(r[k])) || typeof r[k] === 'number' && !Number.isFinite(r[k])) {
      throw Error('Bad CSV value at ' + k + ' in ' + r.id);
    }
    return r[k];
  }).join(','))].join('\n')+'\n';
  if (file) fs.writeFileSync(file,data);
  else process.stdout.write(data);
}
function loadCSV(file) {
  const [header,...lines]=fs.readFileSync(file,'utf8').trim().split(/\r?\n/);
  const keys=header.split(',');
  return lines.map(l=>Object.fromEntries(l.split(',').map((v,i)=>[keys[i],v])));
}
function describe({id,family,left,right,frequency,gaps,rightGivenLeft,leftGivenRight}) {
  return {id,family,left,right,frequency,gaps,rightGivenLeft,leftGivenRight};
}
module.exports = {round,score,counts,summary,read,loadCSV,csv,interval,weights,describe};
