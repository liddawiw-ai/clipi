export const nameColors = [
  ['#FFF6E0', 'عاجي'], ['#FFD36B', 'ذهبي'], ['#FFB1CE', 'وردي'],
  ['#D6B4FF', 'بنفسجي'], ['#92DEFF', 'سماوي'], ['#9EF1CD', 'نعناعي']
];
export const nameSizes = [[18, 'صغير'], [24, 'متوسط'], [30, 'كبير']];
export const defaultNameStyle = {color: nameColors[0][0], fontSize: 24};

export function validNameStyle(style) {
  return nameColors.some(([color]) => color === style?.color)
    && nameSizes.some(([size]) => size === style?.fontSize);
}
