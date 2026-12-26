'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const records=[
  ['202608','5eefa3e342ae618c639e255daf41553bba1d9754',1269250,'4f1166e2536ce3dc34486ca641e1c892e339346ab3e6d9fc3e9ccbf1b94b0549'],
  ['202609','9ff148df50a5ede1d418b49965e65660cc1075aa',1631943,'47d6a6996bc80d78aaf1652d2c8b492c7158916657c79dc4b2f46e7570374676'],
  ['202610','bd0f686a0a84941a8f8fcc34bbacf302079ad533',1649648,'2a3df2f7e58bf09f038ef9796790647a7c0f507a0f741d50f7fa2fbe59b355ec'],
  ['202611','967394d547143d0fde53e7dd84c5e3f058b881e9',1063949,'f54f0efad68e723d60e0642732c6dc8ba84ac12b3672ca14bea80680c7b1184e'],
];
function months(dir,download=false) {
  if(download) fs.mkdirSync(dir,{recursive:true});
  return records.map(([month,rev,count,digest])=>{
    const file=path.join(dir,month+'.json');
    const url='https://raw.githubusercontent.com/pkmn/smogon/'+rev+'/data/stats/gen9championsvgc2026.json';
    if(download&&!fs.existsSync(file)) {
      execFileSync('curl',['--fail','--silent','--show-error','--location','--retry','3','--output',file,url]);
    }
    const bytes=fs.readFileSync(file);
    if(createHash('sha256').update(bytes).digest('hex')!==digest)throw Error('Wrong file '+file);
    const {pokemon,battles}=JSON.parse(bytes);
    if(battles!==count)throw Error('Wrong battle count '+file);
    return {month,pokemon};
  });
}
function history(source,left,right) {
  let both=0,neither=0;
  const values={},all=[];
  for(const {month,pokemon} of source){
    const a=pokemon[left],b=pokemon[right];
    if(a&&b)both++;
    if(!a&&!b)neither++;
    const x=a?.teammates[right],y=b?.teammates[left];
    for(const v of [x,y]) if(v!=null) all.push(v);
    Object.assign(values,{['leftN'+month]:a?.count??'',['rightN'+month]:b?.count??'',
      ['rightGivenLeft'+month]:x??'',['leftGivenRight'+month]:y??''});
  }
  const peak=all.length?Math.max(...all):'';
  const band=all.length?peak>=.05?'familiar':'below5':both===source.length?'unlisted':both?'partial':'unobserved';
  return {left,right,peak,band,directions:all.length,both,neither,...values};
}
function csv(rows,file) {
  if (!rows.length)throw Error('Empty table');
  const keys=Object.keys(rows[0]);
  const raw=[keys.join(','),...rows.map(r=>keys.map(k=>{
    const v=r[k];
    if(v==null || /[,\r\n"]/.test(v) || typeof v==='number' && !Number.isFinite(v)) throw Error(r.id+' '+k+' '+v);
    return v;
  }).join(','))].join('\n')+'\n';
  if(file)fs.writeFileSync(file,raw);
  else process.stdout.write(raw);
}
function readCSV(file) {
  const [head,...rows]=fs.readFileSync(file,'utf8').trim().split(/\r?\n/);
  const keys=head.split(',');
  return rows.map(line=>{
    const values=line.split(',');
    if(values.length!==keys.length) throw Error('Malformed CSV '+file);
    return Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
  });
}
module.exports={records,months,history,csv,readCSV};
if (require.main===module) {
  const [dir,option]=process.argv.slice(2);
  for(const {month,pokemon} of months(dir,option==='--download'))console.log(month,Object.keys(pokemon).length);
}
