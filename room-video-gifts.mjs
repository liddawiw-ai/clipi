const weddingAsset='/entrance-fx/android-v1/dream-wedding';
const weddingRide=27;
export const dreamWeddingGiftScene={
  film:weddingAsset+'.mp4',duration:16000,startupMs:6200,roomMatte:true,
  recording:{id:'dream-wedding',ms:16000,roomSafe:true,roomGift:true},
  fallback:{id:'dream-wedding',image:weddingAsset+'-still.webp',sound:weddingAsset+'.mp3',ms:16000,roomSafe:true,roomGift:true,fitAspect:288/512}
};

export const roomVideoGifts = Object.freeze([
  ['🚢','قلب الأسد الذهبي',90000,'golden-lion-heart','فاخر',17,'/entrance-cinema/golden-lion-heart.webp'],
  ['🦁','أسد كليبي الملتهب',70000,'blazing-lion','فاخر',20,'/entrance-fx/android-v1/royal-fire-tiger-still.webp?v=clipi-lion-3'],
  ['🏎️','كورفيت حمراء مشتعلة',60000,'red-flame-corvette','فاخر',24,'/entrance-fx/android-v1/red-flame-corvette-still.webp'],
  ['🔥','العنقاء الناري',120000,'fire-phoenix','فاخر',26,'/entrance-fx/android-v1/fire-phoenix-still.webp'],
  ['💒','زفاف الأحلام',500000,'dream-wedding','فاخر',weddingRide,weddingAsset+'-still.webp']
]);

export const roomVideoGiftByName = new Map(roomVideoGifts.map(gift=>[gift[1],gift]));

export const dreamWeddingSceneForRide=ride=>ride===weddingRide?dreamWeddingGiftScene:null;

const phoneRoomVideoGiftPrices = new Map([['fire-phoenix',90000],['dream-wedding',160000]]);

export function roomVideoGiftCost(name,mobile){
  const gift=roomVideoGiftByName.get(name);
  if(!gift)return undefined;
  return (mobile?phoneRoomVideoGiftPrices.get(gift[3]):undefined)??gift[2];
}
