'use strict';
// Measure how often the opponent-side AI beats the research teams on the
// same 120 fixed games as `node arena/bench.cjs 120 <level>`. The seeds are
// fixed, so the counts change only when the AI, the teams or the simulator do.
// Writes shields.io endpoint files to docs/badges, served by GitHub Pages.
const fs=require('node:fs');
const path=require('node:path');
const {duel,pairing}=require('./bench.cjs');
const games=120;
const levels={normal:'標準AI',expert:'上級AI'};
// Fail CI when the expert AI clearly weakens. Recorded: standard 79, expert 108.
const minimum={expert:90};
const margin=10;
const out=path.resolve(__dirname,'../../../docs/badges');
function measure(level){
  let wins=0;
  for(let i=0;i<games;i++){
    const {teams,seed}=pairing(i);
    const [winner]=duel(teams,['normal',level],seed);
    if(winner==='P2')wins++;
  }
  return wins;
}
function color(rate){
  return rate>=.85?'brightgreen':rate>=.7?'green':rate>=.55?'yellowgreen':rate>=.45?'yellow':'orange';
}
function badge(level,wins){
  const rate=wins/games;
  return {schemaVersion:1,label:levels[level]+' 勝率',
    message:`${Math.round(rate*100)}% (${wins}/${games})`,color:color(rate)};
}
if(require.main===module){
  const wins=Object.fromEntries(Object.keys(levels).map(level=>[level,measure(level)]));
  fs.mkdirSync(out,{recursive:true});
  for(const [level,n] of Object.entries(wins)){
    fs.writeFileSync(path.join(out,level+'.json'),JSON.stringify(badge(level,n))+'\n');
  }
  const rows=Object.entries(wins).map(([level,n])=>`| ${levels[level]} | ${n}/${games} | ${(100*n/games).toFixed(1)}% |`);
  const summary=['| 対戦相手側のAI | 勝ち | 勝率 |','|---|---:|---:|',...rows].join('\n');
  console.log(summary);
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'### AIの強さ（固定120戦）\n\n'+summary+'\n');
  const problems=[];
  for(const [level,min] of Object.entries(minimum)){
    if(wins[level]<min)problems.push(`${levels[level]}の勝ちが ${wins[level]} で、下限 ${min} を下回った。`);
  }
  if(wins.expert-wins.normal<margin)problems.push(`上級AIと標準AIの差が ${wins.expert-wins.normal} 勝で、${margin} 勝に届かない。`);
  if(problems.length){console.error(problems.join('\n'));process.exitCode=1;}
}
module.exports={measure,badge,games};
