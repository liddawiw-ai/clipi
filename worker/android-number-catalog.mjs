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

// Reserve patterned replacements in each price tier. A sold number is never reissued.
const replacements = [
  pairs.flatMap(pair => Array.from({length:100}, (_,i) =>
    pair + String(i).padStart(2,'0') + pair)),
  pairs.flatMap(([a,b]) => Array.from('0123456789', c => a+b+c+c+b+a)),
  pairs.flatMap(([a,b]) => [a.repeat(3)+b.repeat(3),a.repeat(3)+b+a.repeat(3),a.repeat(2)+b.repeat(3)+a.repeat(2)])
];

export const androidNumberTiers = tiers.map(([cost,slots],index)=>{
  const initial=[...androidNumberPrices.keys()].filter(number=>androidNumberPrices.get(number)===cost);
  const pool=replacements[index].filter(number=>{
    if(reserved.has(number))return false;
    reserved.add(number);
    return true;
  });
  return {cost,slots,days:cost===1250?7:14,numbers:[...initial,...pool]};
});

export const isReservedNumber = number=>reserved.has(number);

export async function androidNumberOffers(q){
  const stock=await Promise.all(androidNumberTiers.map(async({cost,slots,days,numbers})=>{
    const available=[];
    for(let offset=0; offset<numbers.length&&available.length<slots; offset+=240){
      const {results}=await q(`SELECT value AS number FROM json_each(?) AS pool
        WHERE NOT EXISTS(SELECT 1 FROM public_numbers WHERE number=pool.value)
          AND NOT EXISTS(SELECT 1 FROM android_number_lease WHERE number=pool.value)
        ORDER BY pool.key LIMIT ?`,JSON.stringify(numbers.slice(offset,offset+240)),slots-available.length).all();
      available.push(...results.map(({number})=>({number,cost,days})));
    }
    return available;
  }));
  return stock.flat();
}

export function customAndroidNumberOffer(number){
  if(typeof number!=='string'||!/^[1-9][0-9]{2,6}$/.test(number))return null;
  const length=number.length;
  if(length<=5)return {number,cost:{3:5000,4:3000,5:2000}[length],days:length<=4?7:14};
  const distinct=new Set(number).size;
  const sequence='0123456789'.includes(number)||'9876543210'.includes(number);
  const palindrome=number===number.split('').reverse().join('');
  const rare=distinct<=2||sequence;
  return {number,cost:rare?1000:palindrome||distinct===3?750:500,days:rare?7:14};
}
