export const roomWheelFoods = [
  ['🥕', 'جزر', 5],
  ['🦐', 'جمبري', 10],
  ['🥦', 'بروكلي', 5],
  ['🍗', 'فخذ دجاج', 15],
  ['🍅', 'طماطم', 5],
  ['🥩', 'ستيك', 25],
  ['🌽', 'ذرة', 5],
  ['🐟', 'سمك', 45],
];

export const roomWheelFundingTarget = 200_000;
export const roomWheelPrizeBudget = roomWheelFundingTarget * 4 / 5;

export function roomWheelStakeLimit(multiplier) {
  return Math.floor(roomWheelPrizeBudget / multiplier);
}

export function roomWheelPayout(stake, multiplier) {
  return stake * multiplier;
}
