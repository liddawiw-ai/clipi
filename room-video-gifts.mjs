export const roomVideoGifts = Object.freeze([
  ['🚢','قلب الأسد الذهبي',90000,'golden-lion-heart','فاخر',17,'/entrance-cinema/golden-lion-heart.webp'],
  ['🦁','أسد كليبي الملتهب',70000,'blazing-lion','فاخر',20,'/entrance-fx/android-v1/royal-fire-tiger-still.webp?v=clipi-lion-3'],
  ['🏎️','كورفيت حمراء مشتعلة',60000,'red-flame-corvette','فاخر',24,'/entrance-fx/android-v1/red-flame-corvette-still.webp'],
  ['🔥','العنقاء الناري',120000,'fire-phoenix','فاخر',26,'/entrance-fx/android-v1/fire-phoenix-still.webp']
]);

export const roomVideoGiftByName = new Map(roomVideoGifts.map(gift=>[gift[1],gift]));

const phoneRoomVideoGiftPrices = new Map([['fire-phoenix',90000]]);

export function roomVideoGiftCost(name,mobile){
  const gift=roomVideoGiftByName.get(name);
  if(!gift)return undefined;
  return (mobile?phoneRoomVideoGiftPrices.get(gift[3]):undefined)??gift[2];
}
