// Usage: node study.cjs [replicates] [optional board ID] [optional plan ID]
const fs = require('node:fs');
const {Battle, Teams, TeamValidator, PRNG} = require('@pkmn/sim');
const boards = require('./opponents.cjs');
const formatid = 'gen9vgc2024regh';
const validator = TeamValidator.get(formatid);
const n = Number(process.argv[2] || 64);
if (!Number.isInteger(n) || n < 1) throw Error('Use a positive integer for replicates');
const trace = process.argv[4] && n === 1;
const finish = process.env.PLAY_OUT === '1' ? require('./finish.cjs') : null;

function pack(team) {
  const errors = validator.validateTeam(team);
  if (errors) throw Error(errors.join('\n'));
  return Teams.pack(team);
}
const ours = Teams.import(fs.readFileSync(__dirname + '/team.txt', 'utf8'));
const standard = pack(ours);
const goggles = structuredClone(ours);
[goggles[0].item, goggles[5].item] = [goggles[5].item, goggles[0].item];
const swapped = pack(goggles);
const bulk = structuredClone(ours);
bulk[2].evs.def = 116;
bulk[2].evs.spa = 140;
const defense165 = pack(bulk);
const variant = structuredClone(ours);
variant[3] = Teams.import(fs.readFileSync(__dirname + '/bruxish.txt', 'utf8'))[0];
const fish = pack(variant);

function plans({id, ape, bridge, zap}) {
  const force = 'expandingforce 2 terastallize';
  const result = [
    ['A', '1234', 'beatup -2', ape],
    ['A-cover', '1234', 'followme', ape],
    ['B', '1342', 'beatup -2', bridge],
    ['B-cover', '1342', 'followme', bridge],
    ['B-pivot', '1342', 'uturn 1', 'electroshot ' + zap],
    ['B-rain', '4312', 'tailwind', 'electroshot ' + zap],
    ['C', '1562', 'uturn -2', force],
    ['C-foe', '1562', 'uturn 1', force],
    ['C-plain', '1562', 'uturn -2', 'expandingforce 2'],
    ['C-direct', '6512', 'helpinghand -2', force],
  ];
  if (['fake1', 'powder', 'redirect'].includes(id)) {
    for (const plan of result.slice()) {
      if (plan[0].length === 1) result.push([plan[0] + '-goggles', ...plan.slice(1)]);
    }
  }
  if (id === 'powder') {
    result.push(['B-grass', '1342', 'beatup -2', bridge + ' terastallize']);
    result.push(['B-grass-goggles', '1342', 'beatup -2', bridge + ' terastallize']);
  }
  result.push(['B165', '1342', 'beatup -2', bridge],
              ['B165-rain', '4312', 'tailwind', 'electroshot ' + zap],
              ['C-follow', '1562', 'uturn -2', force],
              ['C-foe-follow', '1562', 'uturn 1', force],
              ['C-direct-follow', '6512', 'helpinghand -2', force]);
  if (id === 'redirect') result.push(['C-reverse', '6512', 'trickroom', force]);
  result.push(['D-follow', '4562', 'flipturn -2', 'expandingforce 2'],
              ['D-foe-follow', '4562', 'flipturn 1', 'expandingforce 2']);
  return result;
}

// Omit duplicate public HP percentages and wall-clock timestamps from the replay.
function events(log) {
  const result = [];
  for (let i = log.indexOf('|turn|1'); i < log.length; i++) {
    const line = log[i];
    if (line.startsWith('|split|')) {
      result.push(log[i+1]);
      i += 2;
    } else if (!line.startsWith('|t:|') && line !== '|') result.push(line);
  }
  return result;
}

function measure(b, ace) {
  const log = events(b.log);
  let hp = ace.maxhp, cost = 0, hits = 0, ally = false, proc = false, acted = false, ready = false;
  for (const line of log) {
    const [,event,source,detail,target] = line.split('|');
    if (event === 'move') {
      ally = source.startsWith('p1a:') && ['U-turn','Beat Up','Flip Turn'].includes(detail) &&
             target.startsWith('p1b:');
      if (source.startsWith('p1b:')) {
        acted = true;
        ready = proc || hits === 4;
      }
    }
    if (!source?.startsWith('p1b:')) continue;
    if (event === '-enditem' && detail === 'Weakness Policy' && ally) proc = true;
    if (event === '-damage' || event === '-heal') {
      const current = parseInt(detail, 10);
      if (ally && event === '-damage') {
        cost += hp - current;
        hits++;
      }
      hp = current;
    }
  }
  const ko = 4 - b.p2.pokemonLeft;
  const loss = 4 - b.p1.pokemonLeft;
  return {hits, cost, proc, ready, acted, alive: !!ace.hp, ko, loss};
}

const rng = new PRNG([2024,12,4,9]);
const seeds = Array.from({length:n}, () => Array.from({length:4}, () => rng.next(65536)));
const commands = moves => moves.map(m => 'move ' + m).join(', ');
function choose(b, side, action) {
  if (!b.choose(side.id, action)) throw Error(action + ': ' + side.choice.error);
}
function run(board, [plan, order, first, second], seed) {
  const b = new Battle({formatid, seed:[...seed]});
  const team = plan.startsWith('D-') ? fish : plan.startsWith('B165') ? defense165 :
    plan.endsWith('-goggles') ? swapped : standard;
  b.setPlayer('p1', {name:'Blue', team});
  b.setPlayer('p2', {name:'Red', team:board.packed});
  choose(b, b.p1, 'team ' + order);
  choose(b, b.p2, 'team 1234');
  const ace = b.p1.active[1];
  choose(b, b.p1, commands([first, second]));
  choose(b, b.p2, commands(board.moves));
  // Resolve mid-turn pivots and replacements in the selected bench order.
  while (!b.ended && b.requestState === 'switch') b.makeChoices();
  const stats = measure(b, ace);
  if (finish) stats.result = finish(b, choose, plan.endsWith('-follow'));
  if (trace) console.error(events(b.log).join('\n'));
  b.destroy();
  return stats;
}

console.log('board,plan,n,ally4,allyWP,allyHit,minCost,maxCost,setupThenMove,aceMoved,aceAlive,ko1plus,ko2,netPlus,koTotal,lostTotal' +
            (finish ? ',win,loss,other' : ''));
for (const board of boards) {
  if (process.argv[3] && !process.argv[3].split(',').includes(board.id)) continue;
  board.packed = pack(board.team);
  for (const plan of plans(board)) {
    if (process.argv[4] && !process.argv[4].split(',').includes(plan[0])) continue;
    const rows = seeds.map(seed => run(board, plan, seed));
    const count = f => rows.filter(f).length;
    const sum = key => rows.reduce((s,r) => s + r[key], 0);
    const costs = rows.map(r=>r.cost).filter(Boolean);
    const data = [board.id, plan[0], n, count(r=>r.hits===4), count(r=>r.proc), costs.length,
      costs.length ? Math.min(...costs) : '', costs.length ? Math.max(...costs) : '',
      count(r=>r.ready), count(r=>r.acted), count(r=>r.alive), count(r=>r.ko>0), count(r=>r.ko===2),
      count(r=>r.ko>r.loss), sum('ko'), sum('loss')];
    if (finish) for (const result of ['Blue','Red','other']) data.push(count(r=>r.result===result));
    console.log(data.join(','));
  }
}
