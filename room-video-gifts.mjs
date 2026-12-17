const mediaDirectory='/entrance-fx/android-v1/';
const recordedGifts=[
  ['💒','زفاف الأحلام',500000,'dream-wedding','فاخر',27,16000],
  ['🌹','وردة الحب',10,'gift-love-rose','هدايا صغيرة',28,4000],
  ['⭐','نجمة ذهبية',20,'gift-gold-star','هدايا صغيرة',29,4000],
  ['💖','قلب لامع',35,'gift-glowing-heart','هدايا صغيرة',30,4000],
  ['🧸','دبدوب الحب',50,'gift-heart-bear','هدايا صغيرة',31,4000],
  ['🎁','صندوق القبلات',75,'gift-kiss-box','هدايا صغيرة',32,4000],
  ['👑','تاج ذهبي',100,'gift-gold-crown','هدايا صغيرة',33,4000]
];

const luckCategory='هدايا الحظ';
const luckGifts=[
  ['🍀','ورقة الحظ',20,'luck-clover',luckCategory,34,4000],
  ['🧲','حدوة الحظ',40,'luck-horseshoe',luckCategory,35,4000],
  ['🐱','قط الحظ',60,'luck-cat',luckCategory,36,4000],
  ['🪔','مصباح الأمنيات',100,'luck-lantern',luckCategory,37,4000],
  ['🧰','صندوق الكنز',150,'luck-chest',luckCategory,38,4000],
  ['💰','كيس الذهب',200,'luck-gold-bag',luckCategory,39,4000]
];
const giftTile=([icon,name,cost,id,category,ride])=>[icon,name,cost,id,category,ride,mediaDirectory+id+'-still.webp'];
export const roomLuckGifts=Object.freeze(luckGifts.map(giftTile));
export const luckGiftOdds=Object.freeze([
  {multiplier:0,chance:75},
  {multiplier:1,chance:24},
  {multiplier:10,chance:1}
]);

const giftScenes = new Map([...recordedGifts,...luckGifts].map(([, , ,id,category,ride,ms])=>{
  const base=mediaDirectory+id;
  const fullScreen=category==='فاخر';
  const recording={id,ms,roomSafe:true,roomGift:true,fullScreenGift:fullScreen};
  return [ride,{
    film:base+'.mp4',duration:ms,startupMs:6200,roomMatte:fullScreen,
    recording,
    fallback:{...recording,image:base+'-still.webp',sound:base+'.mp3',fitAspect:9/16}
  }];
}));

export const roomVideoGiftScene=ride=>giftScenes.get(ride);
export const recordedRoomGiftIds=[...recordedGifts,...luckGifts].map(gift=>gift[3]);

export const roomVideoGifts = Object.freeze([
  ['🚢','قلب الأسد الذهبي',90000,'golden-lion-heart','فاخر',17,'/entrance-cinema/golden-lion-heart.webp'],
  ['🦁','أسد كليبي الملتهب',70000,'blazing-lion','فاخر',20,'/entrance-fx/android-v1/royal-fire-tiger-still.webp?v=clipi-lion-3'],
  ['🏎️','كورفيت حمراء مشتعلة',60000,'red-flame-corvette','فاخر',24,'/entrance-fx/android-v1/red-flame-corvette-still.webp'],
  ['🔥','العنقاء الناري',120000,'fire-phoenix','فاخر',26,'/entrance-fx/android-v1/fire-phoenix-still.webp'],
  ...recordedGifts.map(giftTile)
]);

export const roomVideoGiftByName = new Map(roomVideoGifts.map(gift=>[gift[1],gift]));

const phoneRoomVideoGiftPrices = new Map([['fire-phoenix',90000],['dream-wedding',160000]]);

export function roomVideoGiftCost(name,mobile){
  const gift=roomVideoGiftByName.get(name);
  if(!gift)return undefined;
  return (mobile?phoneRoomVideoGiftPrices.get(gift[3]):undefined)??gift[2];
}
