import {isRetiredCarEntrance} from './entranceStyles.mjs';
import {isAnimatedShopFrame,shopNewPremium,shopItems,isRetiredShopFrame} from './shop-catalog.mjs';
// Proposed prices are integer millionths of Pi, never diamond balances.
// The Worker quotes and verifies each available purchase.
export const serviceCatalog=Object.freeze([
 {id:'vip',ar:'العضوية الملكية',en:'Royal VIP',price:100_000_000,days:7,icon:'crown',arDetail:'شارة ملكية وإطار ومؤثرات حصرية لمدة أسبوع.',enDetail:'Exclusive badge, frame and entrance effects for seven days.'},
 {id:'rooms',ar:'الغرف الملكية',en:'Royal rooms',price:200000,days:1,icon:'room',arDetail:'تصميم غرفة فاخر لمدة يوم.',enDetail:'Premium room appearance for one day.'},
 {id:'collection',ar:'المقتنيات النادرة',en:'Rare collection',price:null,icon:'gem',arDetail:'إطارات ومؤثرات دخول وأرقام مميزة.',enDetail:'Frames, entrances and distinctive account numbers.'},
 {id:'equipment',ar:'معدات الألعاب',en:'Game studio',price:null,icon:'game',arDetail:'معدات تجميلية دون أي أفضلية تنافسية.',enDetail:'Cosmetic equipment with no competitive advantage.'},
 {id:'boost',ar:'ترويج المحتوى',en:'Creator promotion',price:300000,icon:'boost',arDetail:'ظهور إضافي معلن بوضوح دون ضمان مشاهدات.',enDetail:'Clearly labeled promotion without guaranteed views.'},
 {id:'tickets',ar:'الفعاليات والتذاكر',en:'Events and tickets',price:null,icon:'ticket',arDetail:'حفلات وأمسيات ودروس مباشرة.',enDetail:'Live performances, gatherings and lessons.'},
 {id:'fans',ar:'نادي المعجبين',en:'Fan clubs',price:1000000,days:30,icon:'heart',arDetail:'عضوية محددة المدة لدعم المبدعين.',enDetail:'Fixed-term membership supporting creators.'},
 {id:'talents',ar:'سوق المواهب',en:'Talent marketplace',price:null,icon:'talent',arDetail:'تعليم وتدريب وعروض وخدمات إبداعية.',enDetail:'Teaching, coaching, performances and creative services.'}
].map(product=>Object.freeze(product)));
export function displayPi(micro){if(!Number.isSafeInteger(micro)||micro<0)throw Error('Invalid price');return (micro/1000000).toFixed(6).replace(/\.?0+$/,'')||'0';}

export const premiumItems = Object.freeze({
  ...Object.fromEntries(Object.entries(shopNewPremium).map(([sku,item])=>[sku,{...item,label:shopItems[sku].label}])),
  crown: {includedInVip:true, slot:'frame', label:'إطار التاج'},
  jade: {includedInVip:true, slot:'frame', label:'إطار اليشم'},
  'ember-dragon': {includedInVip:true, slot:'entrance', label:'دخول تنين الجمر', price:10000000, ride:8},
  'midnight-car': {includedInVip:true, slot:'entrance', label:'دخول سيارة منتصف الليل', price:12000000, ride:9},
  'emerald-crown': {slot:'frame', label:'التاج الزمردي', price:5000000},
  'silver-sapphire': {slot:'frame', label:'الياقوت الفضي', price:5000000},
  'ember-dragon-frame': {slot:'frame', label:'إطار تنين الجمر', price:10000000},
  'golden-phoenix': {slot:'frame', label:'العنقاء الذهبية', price:10000000},
  'olive-sport-suv': {slot:'entrance', label:'جيب رياضي زيتوني', price:5000000, ride:10},
  'pearl-sport-suv': {slot:'entrance', label:'جيب رياضي لؤلؤي', price:5000000, ride:11},
  'obsidian-sport-suv': {slot:'entrance', label:'جيب رياضي أسود', price:5000000, ride:12},
  'midnight-executive-suv': {slot:'entrance', label:'جيب تنفيذي أزرق ليلي', price:8000000, ride:13},
  'royal-sedan': {slot:'entrance', label:'السيدان الملكية', price:12000000, ride:14},
  'cherry-supercar': {slot:'entrance', label:'الكوبيه الخارقة', price:18000000, ride:15},
  'imperial-limousine': {slot:'entrance', label:'الليموزين الإمبراطورية', price:25000000, ride:16},
  'royal-ocean-liner': {slot:'entrance', label:'قلب الأسد الذهبي', price:50000000, ride:17},
  'naval-crown': {slot:'frame',label:'إطار التاج البحري',limitedOnly:true}
});

export const royalFrames=Object.freeze(Object.keys(premiumItems).filter(id=>premiumItems[id].slot==='frame'&&(!premiumItems[id].includedInVip||isAnimatedShopFrame(id))));
export const hasRoyalFrame=id=>premiumItems[id]?.slot==='frame';

export const limitedOffer=Object.freeze({
  id:'royal-limited-v2',label:'المجموعة الملكية المحدودة',price:100000000,days:7,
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
export const giftablePremium=['vip',limitedOffer.id,...Object.keys(premiumItems).filter(sku=>!isRetiredShopFrame(sku)&&!isRetiredCarEntrance(premiumItems[sku].ride))];
