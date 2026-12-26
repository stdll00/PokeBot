'use strict';
// Choose the reference arms before examining the 128 confirmation matchups.
// Store [new policy, reference policy]. Always keep the two generic controls.
const contrasts={
  sushi:[['stack','prepare'],['stack','noPoison'],['stack','scrappy'],['stack','direct'],['stack','simple'],
    ['simple','join'],['boost','simple'],['simple','direct'],['prepare','direct']],
  bond:[['bond','torrent'],['bond','splash'],['bond','gift'],['bond','scrappy'],['guard','bond'],['gift','plain']],
  anger:[['hit','plain'],['wait','hit'],['psych','manual'],['guard','psych'],['both','guard'],['both','scrappy'],
    ['both','hit'],['fan','hit']],
  lock:[['wall','stall'],['wall','lock'],['lock','overgrow'],['song','plain'],['lockSong','song'],['lockSong','lock']],
  revive:[['twice','return'],['twice','once'],['twice','hold'],['select','twice'],['return','once'],['once','plain']],
  swap:[['direct','plain'],['donate','early'],['swap','donate'],['swap','direct'],['fort','bulk'],['fort','swap'],
    ['coach','fort']],
  justice:[['after','late'],['after','hold'],['after','premature'],['swing','after'],['cover','swing'],['late','plain']],
};
function comparisons(row) {
  return [[row.selected,'plain'],[row.selected,'standard'],...contrasts[row.family]];
}
module.exports={comparisons,contrasts};
