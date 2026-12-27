// Browser entry. No networking or filesystem dependencies in the engine.
const {Battle,Teams,TeamValidator,Dex,toID}=require('@pkmn/sim');
const {counter,danger,active}=require('../sweep/counter.cjs');
const {attack,rank}=require('../sweep/attack.cjs');
const {endgame,noSpread}=require('../sweep/policy.cjs');
module.exports={Battle,Teams,TeamValidator,Dex,toID,counter,danger,active,attack,rank,endgame,noSpread};
