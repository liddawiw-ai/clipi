import {isRetiredCarEntrance} from './entranceStyles.mjs';
import {isAnimatedShopFrame,shopNewPremium,shopItems} from './shop-catalog.mjs';
import {recordedEntrances} from './android-entrance-catalog.mjs';

// Proposed prices are integer millionths of Pi, never diamond balances.
// The Worker quotes and verifies each available purchase.
export const serviceCatalog=Object.freeze([
 {id:'vip',ar:'العضوية الملكية',en:'Royal VIP',price:500000,days:7,icon:'crown',arDetail:'شارة ملكية وإطار ومؤثرات حصرية لمدة أسبوع.',enDetail:'Exclusive badge, frame and entrance effects for seven days.'},
 {id:'rooms',ar:'الغرف الملكية',en:'Royal rooms',price:200000,days:1,icon:'room',arDetail:'تصميم غرفة فاخر لمدة يوم.',enDetail:'Premium room appearance for one day.'},
 {id:'collection',ar:'المقتنيات النادرة',en:'Rare collection',price:null,icon:'gem',arDetail:'إطارات ومؤثرات دخول وأرقام مميزة.',enDetail:'Frames, entrances and distinctive account numbers.'},
 {id:'equipment',ar:'معدات الألعاب',en:'Game studio',price:null,icon:'game',arDetail:'معدات تجميلية دون أي أفضلية تنافسية.',enDetail:'Cosmetic equipment with no competitive advantage.'},
 {id:'boost',ar:'ترويج المحتوى',en:'Creator promotion',price:300000,icon:'boost',arDetail:'ظهور إضافي معلن بوضوح دون ضمان مشاهدات.',enDetail:'Clearly labeled promotion without guaranteed views.'},
 {id:'tickets',ar:'الفعاليات والتذاكر',en:'Events and tickets',price:null,icon:'ticket',arDetail:'حفلات وأمسيات ودروس مباشرة.',enDetail:'Live performances, gatherings and lessons.'},
 {id:'fans',ar:'نادي المعجبين',en:'Fan clubs',price:1000000,days:30,icon:'heart',arDetail:'عضوية محددة المدة لدعم المبدعين.',enDetail:'Fixed-term membership supporting creators.'},
 {id:'talents',ar:'سوق المواهب',en:'Talent marketplace',price:null,icon:'talent',arDetail:'تعليم وتدريب وعروض وخدمات إبداعية.',enDetail:'Teaching, coaching, performances and creative services.'}
].map(product=>Object.freeze(product)));

export const premiumItems = Object.freeze({
  ...Object.fromEntries(Object.entries(shopNewPremium).map(([sku,item])=>[sku,{...item,label:shopItems[sku].label}])),
  ...recordedEntrances,
  crown: {includedInVip:true, slot:'frame', label:'إطار التاج'},
  jade: {includedInVip:true, slot:'frame', label:'إطار اليشم'},
  'ember-dragon': {includedInVip:true, slot:'entrance', label:'دخول تنين الجمر', ride:8},
  'midnight-car': {includedInVip:true, slot:'entrance', label:'دخول سيارة منتصف الليل', ride:9},
  'emerald-crown': {slot:'frame', label:'التاج الزمردي'},
  'silver-sapphire': {slot:'frame', label:'الياقوت الفضي'},
  'ember-dragon-frame': {slot:'frame', label:'إطار تنين الجمر'},
  'golden-phoenix': {slot:'frame', label:'العنقاء الذهبية'},
  'olive-sport-suv': {slot:'entrance', label:'جيب رياضي زيتوني', ride:10},
  'pearl-sport-suv': {slot:'entrance', label:'جيب رياضي لؤلؤي', ride:11},
  'obsidian-sport-suv': {slot:'entrance', label:'جيب رياضي أسود', ride:12},
  'midnight-executive-suv': {slot:'entrance', label:'جيب تنفيذي أزرق ليلي', ride:13},
  'royal-sedan': {slot:'entrance', label:'السيدان الملكية', ride:14},
  'cherry-supercar': {slot:'entrance', label:'الكوبيه الخارقة', ride:15},
  'imperial-limousine': {slot:'entrance', label:'الليموزين الإمبراطورية', ride:16},
  'royal-ocean-liner': {slot:'entrance', label:'قلب الأسد الذهبي', ride:17},
  'naval-crown': {slot:'frame',label:'إطار التاج البحري'}
});

export const royalFrames=Object.freeze(Object.keys(premiumItems).filter(id=>
  premiumItems[id].slot==='frame'&&(!premiumItems[id].includedInVip||isAnimatedShopFrame(id))));
export const hasRoyalFrame=id=>Object.hasOwn(premiumItems,id)&&premiumItems[id].slot==='frame';

export const limitedOffer=Object.freeze({
  id:'royal-limited-v2',label:'المجموعة الملكية المحدودة',days:7,
  items:['clipi-frame-winged-lion','royal-ocean-liner']
});
export const formerLimitedOfferId='royal-limited';
export const premiumItemDays=sku=>sku==='vip'||sku===limitedOffer.id||sku===formerLimitedOfferId||[
  'ember-dragon-frame','golden-phoenix','cherry-supercar','imperial-limousine','royal-ocean-liner','naval-crown'
].includes(sku)?7:null;
export const vipTiers=Object.freeze([
  {id:'vip1',label:'VIP 1',groups:[['clipi-frame-ruby-crown','clipi-frame-silver-ring','clipi-frame-bronze-ring','clipi-frame-laurel'],['ember-dragon']]},
  {id:'vip2',label:'VIP 2',groups:[['clipi-frame-emerald-dragon','clipi-frame-golden-scroll'],['ember-dragon']]},
  {id:'vip3',label:'VIP 3',groups:[['clipi-frame-imperial','clipi-frame-winged-crown'],['ember-dragon','royal-ocean-liner']]},
  {id:'limited',label:'محدودة',groups:limitedOffer.items.map(sku=>[sku])}
]);
const limitedItems=new Set(limitedOffer.items);

export function canEquipPremium(state,sku,now=Date.now()/1000){
  const item=Object.hasOwn(premiumItems,sku)?premiumItems[sku]:null;
  if(!state||!item||isRetiredCarEntrance(item.ride))return false;
  const access=new Set([...(state.owned??[]),...(state.gifted??[])]
    .filter(record=>record.expires==null||record.expires>now).map(record=>record.sku));
  return state.ownerAccess===true||access.has(sku)||(item.includedInVip&&access.has('vip'))||
    (access.has(limitedOffer.id)&&limitedItems.has(sku))||
    (access.has(formerLimitedOfferId)&&['naval-crown','royal-ocean-liner'].includes(sku));
}
