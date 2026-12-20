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
    enemyCount:5+(level-1)*2,
    enemySpeed:88+level*11,
    enemyHealth:1+Math.floor((level-1)/3),
    boss:level%3===0,
    bossHealth:18+level*5,
    bossSpeed:65+level*6,
  };
}

export function nextCombo(combo,elapsed){
  return elapsed>2.8?1:combo+1;
}

export function upgradeLevel(level){
  return Math.min(4,Math.max(1,Math.floor(level)||1)+1);
}
