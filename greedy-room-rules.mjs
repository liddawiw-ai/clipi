export const roomWheelFoods = [
  ['🥕', 'جزر', 4],
  ['🦐', 'جمبري', 8],
  ['🥦', 'بروكلي', 4],
  ['🍗', 'فخذ دجاج', 12],
  ['🍅', 'طماطم', 4],
  ['🥩', 'ستيك', 20],
  ['🌽', 'ذرة', 4],
  ['🐟', 'سمك', 30],
];

export const roomWheelFundingTarget = 200_000;
export const roomWheelPrizeBudget = roomWheelFundingTarget * 4 / 5;

export function roomWheelStakeLimit(multiplier) {
  return Math.floor(roomWheelPrizeBudget / multiplier);
}

export function roomWheelPayout(stake, multiplier) {
  return stake * multiplier;
}
