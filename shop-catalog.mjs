export const shopTabs=Object.freeze([
 ['frames','الإطارات'],['cars','السيارات'],['entrances','الدخوليات'],
 ['ribbons','شريط الدخول'],['other','امتيازات أخرى'],['bundle','البكج المميز']
]);
export const shopPriceTiers=Object.freeze([
 [5,200],[10,1000],[20,3000],[30,5000]
]);
const formerFrames=[

  ['frame-silver','فضي',0,'frame-silver'],['silver-sapphire','ياقوتي',1,'silver-sapphire'],
  ['golden-phoenix','ذهبي',2,'golden-phoenix'],['royal-violet','ملكي',3,'royal-violet'],
  ['emerald-crown','التاج الزمردي',3],['ember-dragon-frame','إطار تنين الجمر',3]
];
const animatedFrames=[
 ['clipi-frame-ruby-crown','التاج الياقوتي',3],
 ['clipi-frame-bronze-ring','الحلقة البرونزية',0],
 ['clipi-frame-golden-scroll','الزخرفة الذهبية',2],
 ['clipi-frame-emerald-dragon','التنين الزمردي',3],
 ['clipi-frame-laurel','إكليل الغار الذهبي',1],
 ['clipi-frame-sapphire-diamond','خاتم الألماس المتوّج',2],
 ['clipi-frame-imperial','الإطار الإمبراطوري الذهبي',3],
 ['clipi-frame-silver-ring','الحلقة الفضية',0],
 ['clipi-frame-winged-lion','الأسد المجنّح',3],
 ['clipi-frame-winged-crown','التاج الذهبي المجنّح',3],
 ['clipi-frame-royal-jewels','تاج الجواهر الملكي',3],
 ['clipi-frame-pink-diamond','ألماس وردي',2],
];
const animatedIds=new Set(animatedFrames.map(([sku])=>sku));
const retiredIds=new Set([...formerFrames.map(([sku])=>sku),'crown','jade','naval-crown']);
export const isAnimatedShopFrame=sku=>animatedIds.has(sku);
export const isRetiredShopFrame=sku=>retiredIds.has(sku);
export const animatedShopFramePath=(sku,still=false)=>'/royal-frames/'+sku+(still?'-still':'')+'.webp';
export const animatedShopFrameAsset=path=>animatedFrames.some(([sku])=>
 path===animatedShopFramePath(sku)||path===animatedShopFramePath(sku,true));
export const vipShopFrame='clipi-frame-ruby-crown';
const frameOpenings={
 'clipi-frame-ruby-crown':[23,29,54],
 'clipi-frame-bronze-ring':[13,13,74],
 'clipi-frame-golden-scroll':[20,23,60],
 'clipi-frame-emerald-dragon':[24,27,50],
 'clipi-frame-laurel':[20,20,60],
 'clipi-frame-sapphire-diamond':[19,21,64],
 'clipi-frame-imperial':[26,33,48],
 'clipi-frame-silver-ring':[17,17,67],
 'clipi-frame-winged-lion':[22,29,57],
 'clipi-frame-winged-crown':[30,34,41],
 'clipi-frame-royal-jewels':[21,21,59],
 'clipi-frame-pink-diamond':[23,23,56],
};
export function shopFramePortrait(sku){
 if(!isAnimatedShopFrame(sku))return undefined;
 const [left,top,diameter]=frameOpenings[sku];
 return {left:left+'%',top:top+'%',width:diameter+'%',height:diameter+'%'};
}
const groups={
 frames:[...animatedFrames,...formerFrames],
 cars:[['king-entrance','دخول الملك',3]],
 entrances:[
  ['store-stars','نجوم',0,'store-stars'],['store-portal','بوابة ضوء',1,'store-portal'],
  ['royal-ocean-liner','قلب الأسد الذهبي',2,'royal-ocean-liner'],['ember-dragon','تنين ملكي',3,'ember-dragon'],
  ['legend-fury','غضب الأساطير',2],['inferno-dragon','تنين الجحيم',3],['royal-fire-tiger','أسد كليبي الملتهب',3],['royal-throne','تاج كليبي الزمردي',3],
  ['red-flame-corvette','كورفيت حمراء مشتعلة',3],['fire-phoenix','العنقاء الناري',3]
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
export const shopByCategory=(category,includeRetired=false)=>Object.values(shopItems)
 .filter(item=>(includeRetired||!isRetiredShopFrame(item.sku))&&
  (item.category===category||(category==='cars'&&item.sku==='red-flame-corvette')));
export const shopFrameInventory=items=>Object.entries(items)
 .filter(([,item])=>item.slot==='frame')
 .map(([sku,item])=>shopItems[sku]??{sku,label:item.label,category:'frames'});
export const shopArtwork=art=>'/store-art/'+art+'.webp';
export const shopBundle=Object.freeze({
 id:'clipi-premium-bundle-v2',price:100000000,label:'البكج المميز',
 items:[
  ['clipi-frame-winged-crown','التاج الذهبي المجنّح'],['clipi-frame-royal-jewels','تاج الجواهر الملكي'],
  ['red-flame-corvette','كورفيت حمراء مشتعلة'],
  ['ember-dragon','تنين زمردي فاخر','bundle-dragon'],['royal-ocean-liner','قلب الأسد الذهبي','bundle-ship'],
  ['ribbon-emerald','شريط دخول ذهبي أخضر','bundle-emerald'],['ribbon-violet','شريط دخول بنفسجي فاخر','bundle-violet']
 ]
});
export const shopBundleItems=Object.freeze(shopBundle.items.map(([sku])=>sku));
export const formerShopBundleId='clipi-premium-bundle';
export const shopBundleIncludes=(bundle,sku)=>bundle===shopBundle.id?shopBundleItems.includes(sku):
 bundle===formerShopBundleId&&['golden-phoenix','royal-violet',...shopBundleItems.slice(2)].includes(sku);
export const shopNewPremium=Object.freeze({
 ...Object.fromEntries(animatedFrames.map(([sku])=>[sku,{slot:'frame',includedInVip:sku===vipShopFrame}])),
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
  shopBundleIncludes(record.sku,sku)||
  (record.sku===legacyBundle.id&&legacyBundle.items.includes(sku))||
  (record.sku==='royal-limited'&&['naval-crown','royal-ocean-liner'].includes(sku))||
  (record.sku==='vip'&&items[sku]?.includedInVip)));
}
