// Supply five local pkmn/smogon snapshots. Optional download uses only public,
// revision-pinned data. No network is used to play or re-score games.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {csv,loadCSV} = require('./stats.cjs');
const snapshots = [
  ['202409','d4ef1979fab1a73802d68e42ee245b1fa51b4a06',1569067,'754b371470c65841220c6df68713469399eb88cdca8f74bbb7b856b3d4a08f18'],
  ['202410','fa1e380435e5f06d8b00e580020b7d81201f4e4b',1305337,'38682db6a229d97ae44f165b4556843664df859395f6e8b2e705dc9c40c8bf94'],
  ['202411','5b20ce23c2b2936ba7899d58d17efab540d18410',965304,'7cb0b6fd674741a542d09834a12ae88c364aa156bc1650c370645ce1734ec14b'],
  ['202412','76563ef448c5474602fdb10ec8bf10bb418bd6e8',554433,'bc13cee4fc8a9e62e4afdb00029bf98f3a0d872c6fd705ab66647be77b913c1a'],
  ['202511','e10e183404c617cc4cd4cb93c18e7231e8240ac4',301347,'10993815db3e1f39235d32b229cc5e7b4c7c7da89d98bb2d906467e85f39f651'],
];
function snapshot(dir,month,download=false) {
  const [,sha,battles,digest]=snapshots.find(x=>x[0]===month);
  const year=month.slice(0,4);
  const u='https://raw.githubusercontent.com/pkmn/smogon/'+sha+'/data/stats/gen9vgc'+year+'.json';
  const name=path.join(dir,month+'.json');
  if (download && !fs.existsSync(name)) {
    fs.mkdirSync(dir,{recursive:true});
    execFileSync('curl',['--fail','--silent','--show-error','--location','--retry','3','--output',name,u]);
  }
  const buf=fs.readFileSync(name);
  if (createHash('sha256').update(buf).digest('hex')!==digest) throw Error('Wrong source ' + name);
  const d=JSON.parse(buf);
  if (d.battles!==battles) throw Error('Wrong number of games ' + name);
  return d.pokemon;
}
function history(left,right,months) {
  const values={}, rates=[];
  let both=0, adequate=0;
  for (const [month,p] of months) {
    const l=p[left], r=p[right];
    if (l && r) both++;
    if (l?.count>=500 && r?.count>=500) adequate++;
    const x=l?.teammates[right], y=r?.teammates[left];
    values['rightGivenLeft'+month]=x??'';
    values['leftGivenRight'+month]=y??'';
    values['leftCount'+month]=l?.count??'';
    values['rightCount'+month]=r?.count??'';
    if (x!=null) rates.push(x);
    if (y!=null) rates.push(y);
  }
  const peak=rates.length?Math.max(...rates):'';
  const band=peak>=.05?'familiar':rates.length?'below5':both===months.length?'unlisted':'sparse';
  return {left,right,band,peak,directions:rates.length,both,adequate,...values};
}
function lookup() {
  return new Map(loadCSV(__dirname+'/history.csv').map(r=>[r.left+'/'+r.right,r]));
}
module.exports={snapshots,snapshot,history,lookup};
if (require.main===module) {
  const months=snapshots.map(([m])=>[m,snapshot(process.argv[2],m,process.argv.includes('--download'))]);
  const seen=new Map();
  const data=loadCSV(__dirname+'/../oddities/candidates.csv').concat(loadCSV(__dirname+'/extensions.csv'));
  for (const {left,right} of data) {
    const pair=left+'/'+right;
    if (!seen.has(pair)) seen.set(pair,history(left,right,months));
  }
  csv([...seen.values()]);
}
