export const shotPatterns=[
  [0],
  [-11,11],
  [-18,0,18],
  [-30,-15,0,15,30],
];

export function shotPattern(level){
  return shotPatterns[Math.max(1,Math.min(4,Math.floor(level)||1))-1];
}

export function stageRules(stage){
  const level=Math.max(1,Math.floor(stage)||1);
  return {
    waveDuration:Math.min(40,20+(level-1)*5),
    spawnInterval:Math.max(2.3,4.2-(level-1)*.28),
    enemySpeed:Math.min(175,82+level*8),
    enemyHealth:Math.min(4,1+Math.floor((level-1)/3)),
    boss:level%3===0,
    bossHealth:Math.min(90,18+level*5),
    bossSpeed:Math.min(135,65+level*6),
  };
}

export const waveCount=3;
export const castleMissLimit=3;

export function stageProgress(rules,elapsed){
  const wave=Math.min(waveCount,1+Math.floor(elapsed/rules.waveDuration));
  return {
    wave,
    secondsLeft:Math.max(0,Math.ceil(rules.waveDuration*waveCount-elapsed)),
  };
}

export function canClearStage(rules,{elapsed,hearts,bossDefeated}){
  return hearts>0&&elapsed>=rules.waveDuration*waveCount&&(!rules.boss||bossDefeated);
}

export function nextCombo(combo,elapsed){
  return elapsed>2.8?1:combo+1;
}

export function upgradeLevel(level){
  return Math.min(4,Math.max(1,Math.floor(level)||1)+1);
}
