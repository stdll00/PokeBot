// A split record contains exact HP and its rounded duplicate. Only keep the former.
function events(log) {
  const result = [];
  for (let i = log.indexOf('|turn|1'); i < log.length; i++) {
    if (log[i].startsWith('|split|')) {
      result.push(log[i+1]);
      i += 2;
    } else if (!log[i].startsWith('|t:|') && log[i] !== '|') result.push(log[i]);
  }
  return result;
}

function measure(log,winner) {
  const win = winner === 'Blue';
  let move = '', turn = 0, user = '', boom = 0, revived = false, receiver = false;
  let song = false, perishKO = 0, hits = 0, chain = false, absorb = false;
  const turns = new Set();
  const direct = ['Aqua Jet','Bullet Seed','Surf','Lava Plume'];
  for (const line of log) {
    const [,event,mon='',what='',target=''] = line.split('|');
    if (event === 'turn') turn = Number(mon);
    if (event === 'move') {
      user = mon;
      move = mon.startsWith('p1') ? what : '';
    }
    if (event === '-heal' && mon.startsWith('p1') && line.includes('Revival Blessing')) revived = true;
    if (event === '-heal' && mon.startsWith('p1') && target === '[from] ability: Volt Absorb' &&
        line.includes('[of] p1')) absorb = true;
    if (event === '-ability' && mon.startsWith('p1') && what === 'Galvanize' && line.includes('Receiver')) receiver = true;
    if (event === '-start' && mon.startsWith('p2')) {
      if (what === 'perish3') song = true;
      if (what === 'perish0') perishKO++;
    }
    if (move === 'Explosion' && event === '-damage' && mon.startsWith('p2') && !target) {
      boom++;
      move = '';
    }
    if (direct.includes(move) && user.startsWith('p1a') && mon.startsWith('p1b')) {
      if (event === '-damage' && !target) {
        turns.add(turn);
        hits++;
      }
      if (event === '-ability' && what === 'Well-Baked Body') turns.add(turn);
      if ((event === '-enditem' && what === 'Weakness Policy') || line.includes('Well-Baked Body')) chain = true;
    }
  }
  const twice = turns.size >= 2, doubleBoom = boom >= 2;
  const link = chain || receiver || revived;
  return {win,loss:winner === 'Red',other:!winner,boom:boom>0,doubleBoom,revived,receiver,song,
    perishKO:perishKO>0,multiHit:hits>=2,twice,link,absorb,
    winBoom:win && boom>0,winDouble:win && doubleBoom,winSong:win && song,winPerish:win && perishKO>0,
    winTwice:win && twice,winLink:win && link,winMulti:win && hits>=2};
}
module.exports = {events,measure};
