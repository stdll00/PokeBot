'use strict';
// Use the same assets for the download on Pages and the local ZIP build.
function offlineHTML([html,css,art,license,...js]){
  const style=css.replace('url(arena.svg)','url("data:image/svg+xml,'+encodeURIComponent(art)+'")');
  // After removing the external scripts, insert inline scripts at the end
  // so all controls exist before the UI starts.
  return html.replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+style+'</style>')
    .replace(/<script defer src="[^"]+"><\/script>/g,'')
    .replace('href="licenses.txt"','download="licenses.txt" href="data:text/plain;charset=utf-8,'+encodeURIComponent(license)+'"')
    .replace('</body>',()=>js.map(src=>'<script>'+src.replace(/<\/script/ig,'<\\/script')+'</script>').join('\n')+'</body>');
}
offlineHTML.files=['index.html','style.css','arena.svg','licenses.txt','sim.js','roster.js','dex.js','game.js','icons.js','sprites.js','team.js','log.js','ui.js'];
if(typeof module==='object')module.exports=offlineHTML;
