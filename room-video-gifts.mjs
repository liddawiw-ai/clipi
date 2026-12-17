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

const giftScenes = new Map(recordedGifts.map(([, , ,id,category,ride,ms])=>{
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
export const recordedRoomGiftIds=recordedGifts.map(gift=>gift[3]);

export const roomVideoGifts = Object.freeze([
  ['🚢','قلب الأسد الذهبي',90000,'golden-lion-heart','فاخر',17,'/entrance-cinema/golden-lion-heart.webp'],
  ['🦁','أسد كليبي الملتهب',70000,'blazing-lion','فاخر',20,'/entrance-fx/android-v1/royal-fire-tiger-still.webp?v=clipi-lion-3'],
  ['🏎️','كورفيت حمراء مشتعلة',60000,'red-flame-corvette','فاخر',24,'/entrance-fx/android-v1/red-flame-corvette-still.webp'],
  ['🔥','العنقاء الناري',120000,'fire-phoenix','فاخر',26,'/entrance-fx/android-v1/fire-phoenix-still.webp'],
  ...recordedGifts.map(([icon,name,cost,id,category,ride])=>[icon,name,cost,id,category,ride,mediaDirectory+id+'-still.webp'])
]);

export const roomVideoGiftByName = new Map(roomVideoGifts.map(gift=>[gift[1],gift]));

const phoneRoomVideoGiftPrices = new Map([['fire-phoenix',90000],['dream-wedding',160000]]);

export function roomVideoGiftCost(name,mobile){
  const gift=roomVideoGiftByName.get(name);
  if(!gift)return undefined;
  return (mobile?phoneRoomVideoGiftPrices.get(gift[3]):undefined)??gift[2];
}
