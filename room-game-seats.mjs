const sides = ['bottom', 'left', 'top', 'right'];

export function tableMicPositions(count, viewerSeat) {
  const origin = Math.max(0, viewerSeat);
  return Array.from({length:count}, (_, seat) =>
    sides[count === 2 ? ((seat - origin + 2) % 2) * 2 : (seat - origin + 4) % 4]);
}
