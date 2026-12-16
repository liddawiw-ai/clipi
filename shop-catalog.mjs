export const shopTabs=Object.freeze([
 ['frames','الإطارات'],['cars','السيارات'],['entrances','الدخوليات'],
 ['ribbons','شريط الدخول'],['other','امتيازات أخرى'],['bundle','البكج المميز']
]);
export const shopPriceTiers=Object.freeze([
 [5,200],[10,1000],[20,3000],[30,5000]
]);
const groups={
 frames:[
  ['frame-silver','فضي',0,'frame-silver'],['silver-sapphire','ياقوتي',1,'silver-sapphire'],
  ['golden-phoenix','ذهبي',2,'golden-phoenix'],['royal-violet','ملكي',3,'royal-violet'],
  ['emerald-crown','التاج الزمردي',3],['ember-dragon-frame','إطار تنين الجمر',3]
 ],
 cars:[
  ['olive-sport-suv','جيب رياضي زيتوني',0],['pearl-sport-suv','جيب رياضي لؤلؤي',0],
  ['obsidian-sport-suv','جيب رياضي أسود',0],['midnight-executive-suv','جيب تنفيذي أزرق ليلي',1],
  ['royal-sedan','سيارة رياضية ذهبية',2,'royal-sedan'],['midnight-car','سيارة رياضية سوداء بنفسجية',2,'midnight-car'],
  ['cherry-supercar','الكوبيه الخارقة',2],['imperial-limousine','الليموزين الإمبراطورية',3]
 ],
 entrances:[
  ['store-stars','نجوم',0,'store-stars'],['store-portal','بوابة ضوء',1,'store-portal'],
  ['royal-ocean-liner','قلب الأسد الذهبي',2,'royal-ocean-liner'],['ember-dragon','تنين ملكي',3,'ember-dragon'],
  ['legend-fury','غضب الأساطير',2],['inferno-dragon','تنين الجحيم',3],['royal-fire-tiger','أسد كليبي الملتهب',3],['royal-throne','تاج كليبي الزمردي',3],
  ['red-flame-corvette','كورفيت حمراء مشتعلة',3]
 ],
 ribbons:[
  ['ribbon-silver','شريط دخول فضي',0,'ribbon-silver'],['ribbon-sapphire','شريط دخول ياقوتي',1,'ribbon-sapphire'],
  ['ribbon-emerald','شريط دخول ذهبي أخضر',2,'ribbon-emerald'],['ribbon-violet','شريط دخول بنفسجي فاخر',3,'ribbon-violet']
 ]
};
export const shopItems=Object.freeze(Object.fromEntries(Object.entries(groups).flatMap(([category,items])=>
 items.map(([sku,label,tier,art])=>[sku,Object.freeze({
  sku,label,category,art,pi:shopPriceTiers[tier][0]*1000000,diamonds:shopPriceTiers[tier][1]
 })])
)));
export const shopByCategory=category=>Object.values(shopItems).filter(item=>item.category===category);
export const shopArtwork=art=>'/store-art/'+art+'.webp';
export const shopBundle=Object.freeze({
 id:'clipi-premium-bundle',price:100000000,label:'البكج المميز',
 items:[
  ['golden-phoenix','إطار ملكي فاخر','bundle-gold-frame'],['royal-violet','إطار ياقوتي فاخر','bundle-violet-frame'],
  ['royal-sedan','سيارة رياضية ذهبية','royal-sedan'],['midnight-car','سيارة رياضية سوداء بنفسجية','midnight-car'],
  ['ember-dragon','تنين زمردي فاخر','bundle-dragon'],['royal-ocean-liner','قلب الأسد الذهبي','bundle-ship'],
  ['ribbon-emerald','شريط دخول ذهبي أخضر','bundle-emerald'],['ribbon-violet','شريط دخول بنفسجي فاخر','bundle-violet']
 ]
});
export const shopBundleItems=Object.freeze(shopBundle.items.map(([sku])=>sku));
export const shopNewPremium=Object.freeze({
 'frame-silver':{slot:'frame'},'royal-violet':{slot:'frame'},
 'store-stars':{slot:'entrance',ride:21},'store-portal':{slot:'entrance',ride:22},
 ...Object.fromEntries(shopByCategory('ribbons').map(item=>[item.sku,{slot:'ribbon'}]))
});
export const shopFrameArtwork=id=>id==='frame-silver'||id==='royal-violet'?shopArtwork(id+'-equipped'):null;
export const shopRibbon=sku=>shopItems[sku]?.category==='ribbons'?shopItems[sku]:null;
export const shopRibbonColor=sku=>({
 'ribbon-silver':'#b4b9bf','ribbon-sapphire':'#0d43a7','ribbon-emerald':'#056144','ribbon-violet':'#560387'
})[sku];
export function shopOwns(state,sku,items,legacyBundle) {
 const active=[...(state?.owned??[]),...(state?.gifted??[])];
 return Boolean(state?.ownerAccess||active.some(record=>
  record.sku===sku||
  (record.sku===shopBundle.id&&shopBundleItems.includes(sku))||
  (record.sku===legacyBundle.id&&legacyBundle.items.includes(sku))||
  (record.sku==='vip'&&items[sku]?.includedInVip)));
}
