const digits = '123456789';
const pairs = Array.from(digits).flatMap(a =>
  Array.from('0123456789').filter(b => a !== b).map(b => a + b));
const sequences = ['12345','23456','34567','45678','56789','67890',
  '98765','87654','76543','65432','54321','43210'];

const tiers = [
  [250, 110, ['1122334','345678','456789'],
    ['10','20','30','40','50','60','70','80','90'].flatMap(
      pair => Array.from(digits, digit => pair + digit + digit + pair)),
    sequences.flatMap(sequence => ['00','11','22','33'].map(ending => sequence + ending))],
  [600, 65, ['1234567','121212','12221','12345','67890','5656'],
    pairs.map(([a,b]) => a + b + a + b + a + b),
    pairs.map(([a,b]) => a + b + b + b + a)],
  [1250, 25, ['7777777','8888','1234','777','909','787'],
    Array.from(digits, digit => digit.repeat(4)),
    ['111','222','333','444','555','666','888','999','101','202','303','404']]
];

const reserved = new Set(tiers.flatMap(([, , featured]) => featured));
export const androidNumberPrices = new Map();
for (const [price, count, featured, ...patterns] of tiers) {
  const candidates = [...new Set(patterns.flat())].filter(number => !reserved.has(number));
  for (const number of [...featured, ...candidates].slice(0, count)) {
    reserved.add(number);
    androidNumberPrices.set(number, price);
  }
}
