'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const offlineHTML=require('../../../docs/offline.js');
const root=path.resolve(__dirname,'../../..');
const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pokebot-'));
try {
  const src=path.join(temp,'PokeBot.html');
  fs.writeFileSync(src,offlineHTML(offlineHTML.files.map(file=>fs.readFileSync(path.join(root,'docs',file),'utf8'))));
  // Keep the archive stable across builds of the same assets.
  fs.chmodSync(src,0o644);
  fs.utimesSync(src,946684800,946684800);
  execFileSync('zip',['-X','-9','-q','PokeBot.zip','PokeBot.html'],{cwd:temp,env:{...process.env,TZ:'UTC'}});
  fs.copyFileSync(path.join(temp,'PokeBot.zip'),path.join(root,'PokeBot.zip'));
} finally {
  fs.rmSync(temp,{recursive:true,force:true});
}
