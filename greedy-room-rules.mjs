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

export const trainingWheelFoods = [
  ['🍎', 'تفاح', 3],
  ['🍇', 'عنب', 6],
  ['🍌', 'موز', 3],
  ['🍍', 'أناناس', 8],
  ['🍊', 'برتقال', 3],
  ['🍓', 'فراولة', 5],
  ['🍉', 'بطيخ', 4],
  ['🍒', 'كرز', 7],
];
export const trainingWheelAmounts = [10, 20, 50, 100];

export const roomWheelFundingTarget = 200_000;
export const roomWheelPrizeBudget = roomWheelFundingTarget * 4 / 5;

export function wheelSectorAngle(index, sectorCount) {
  return index * 360 / sectorCount;
}

export function wheelLandingAngle(winner, sectorCount) {
  return winner === null ? 0 : 5 * 360 + (360 - wheelSectorAngle(winner, sectorCount)) % 360;
}

export function roomWheelPayout(stake, multiplier) {
  return stake * multiplier;
}

export function selectRoomWheelResult(preferred, stakes, prizeBudget) {
  if (!Number.isSafeInteger(prizeBudget) || prizeBudget < 0) {
    throw new RangeError('Prize budget must be a non-negative safe integer');
  }
  const outcomes = roomWheelFoods.map(([, , multiplier], winner) => {
    const stake = stakes[winner] ?? 0;
    if (!Number.isSafeInteger(stake) || stake < 0) {
      throw new RangeError('Stake totals must be non-negative safe integers');
    }
    return {winner, payout:roomWheelPayout(stake, multiplier)};
  });
  const initial = outcomes[preferred];
  if (initial && initial.payout <= prizeBudget) return initial;

  let cheapest = null;
  for (const outcome of outcomes) {
    if (outcome.payout > 0 && outcome.payout <= prizeBudget &&
        (!cheapest || outcome.payout < cheapest.payout)) {
      cheapest = outcome;
    }
  }
  return cheapest ?? outcomes.find(outcome => outcome.payout === 0) ?? {winner:null, payout:0};
}
