const shortcuts=[
  ['store','المتجر','▦'],['inventory','الحقيبة','▣'],['vipBenefits','VIP','♛'],['profileBadges','شاراتي','✦'],
  ['profileFamily','العائلة','⌂'],['myAgency','وكالتي','◇'],['agencies','الوكالات','♧'],['profileMoments','لحظاتي','▸'],
];
const activities=[
  ['profileGames','الألعاب'],['profileFriends','الأصدقاء'],['profileDaily','المكافأة اليومية'],
  ['profileGifts','جدار الهدايا'],['royalPreviews','تخصيص المظهر'],['hostCenter','مركز المضيف'],
];
const settings=[
  ['accountSettings','الإعدادات العامة'],['profileMessageSettings','إعدادات الرسائل'],
  ['profileEdit','إعدادات الحساب'],['profilePrivacy','إعدادات الخصوصية'],['help','خدمة العملاء'],
  ['accountLanguage','اللغة'],['profileAbout','عن كليبي'],
];

export function profileGroups(platform){
  const phone=platform==='phone';
  return {
    shortcuts,
    activities:[[phone?'inbox':'messages','الرسائل'],...activities,
      ...(phone?[]:[['profileClips','المقاطع المنشورة'],['rooms','الغرف'],['premium','خدمات كليبي']])],
    settings:phone?[...settings,['profileCache','مسح ذاكرة التخزين المؤقت']]:settings,
  };
}

export const giftGroups={
  small:'هدايا صغيرة',luxury:'فاخر',luck:'هدايا الحظ',
};

export function arrange(items,layout,key=item=>item[0]){
  if(!layout)return items;
  const ranks=new Map(layout.order.map((id,index)=>[id,index]));
  const hidden=new Set(layout.hidden);
  return items.filter(item=>!hidden.has(key(item)))
    .sort((a,b)=>(ranks.get(key(a))??Infinity)-(ranks.get(key(b))??Infinity));
}

export function arrangeGifts(gifts,layouts){
  if(!layouts||!Object.keys(layouts).length)return gifts;
  const ordered=new Map(Object.entries(giftGroups).map(([id,category])=>[
    category,arrange(gifts.filter(gift=>gift[4]===category),layouts[id],gift=>gift[3]).values(),
  ]));
  return gifts.map(gift=>ordered.get(gift[4])?.next().value??gift);
}
