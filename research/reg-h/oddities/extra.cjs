// Held-out combinations. The same attack heuristic chooses Red's moves from turn 1.
const boards = require('../opponents.cjs');
const pool = new Map(boards.slice(0,13).flatMap(b=>b.team).map(s=>[s.species,s]));
const selections = [
  ['rain-fish','Pelipper','Basculegion','Archaludon','Amoonguss'],
  ['fire-grass','Incineroar','Rillaboom','Ursaluna-Bloodmoon','Dragonite'],
  ['double-dragon','Dragonite','Garchomp','Kingambit','Amoonguss'],
  ['blades','Sneasler','Kingambit','Rillaboom','Gholdengo'],
  ['sun','Torkoal','Ursaluna','Indeedee-F','Hatterene'],
  ['bulk','Archaludon','Amoonguss','Pelipper','Basculegion'],
  ['fast','Talonflame','Gholdengo','Garchomp','Incineroar'],
  ['normal','Ursaluna-Bloodmoon','Indeedee-F','Incineroar','Rillaboom'],
];
module.exports = selections.map(([id,...names])=>({id,team:names.map(n=>structuredClone(pool.get(n)))}));
