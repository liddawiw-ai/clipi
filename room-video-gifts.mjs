export const roomVideoGifts = Object.freeze([
  ['🚢','قلب الأسد الذهبي',90000,'golden-lion-heart','فاخر',17,'/entrance-cinema/golden-lion-heart.webp'],
  ['🦁','أسد كليبي الملتهب',70000,'blazing-lion','فاخر',20,'/entrance-fx/android-v1/royal-fire-tiger-still.webp?v=clipi-lion-3']
]);

export const roomVideoGiftByName = new Map(roomVideoGifts.map(gift=>[gift[1],gift]));
