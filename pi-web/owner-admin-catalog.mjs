const text=(key,label,max=80)=>({key,label,type:'text',max});
const integer=(key,label,min,max)=>({key,label,type:'integer',min,max});
const select=(key,label,choices)=>({key,label,type:'select',choices});
const media=(key,label,type,required=false)=>({key,label,type,required});
const date=(key,label,required=false)=>({key,label,type:'date',required});
const titles=[text('nameAr','الاسم بالعربي'),text('nameEn','الاسم بالإنجليزي')];
const price=integer('diamonds','السعر بالألماس',1,1_000_000);
const piPrice=integer('piMicros','السعر بالباي (Buy)',1,1_000_000_000);
export const pricedCosmetics=new Set(['frames','entrances']);
export function ownerEntranceGroup(fields){
  if(fields.entranceGroup)return fields.entranceGroup;
  return /سيار[ةه]|سيارات|طائر[ةه]|طائرات|مقاتل[ةه]|صاروخ|صواريخ|سفين[ةه]|سفن|ركوب|\b(?:cars?|aircraft|airplanes?|planes?|jets?|fighters?|rockets?|spaceships?|spacecraft|ships?)\b/i
    .test([fields.nameAr,fields.nameEn].join(' '))?'rides':'entrances';
}
export const managedCosmeticSku=(section,id)=>'managed:'+section+':'+id;
export function parseManagedCosmeticSku(sku){
  if(typeof sku!=='string')return null;
  const [prefix,section,id,...rest]=sku.split(':');
  return prefix==='managed'&&pricedCosmetics.has(section)&&uuid.test(id??'')&&!rest.length?{section,id}:null;
}
export function ownerPriceFieldVisible(section,platform,key){
  if(!pricedCosmetics.has(section))return true;
  return !(key==='piMicros'&&platform==='phone'||key==='diamonds'&&platform==='pi');
}
export function parseOwnerPiPrice(value){
  const match=/^(\d+)(?:\.(\d{1,6}))?$/.exec(value.trim());
  return match?Number(match[1])*1_000_000+Number((match[2]??'').padEnd(6,'0')):NaN;
}
const term=select('term','مدة الاستخدام',{week:'7 أيام',month:'30 يوم',permanent:'دائم'});
const size=select('size','حجم العرض',{mic:'عند المايك',medium:'متوسط',large:'كبير',full:'ملء الشاشة'});
const rates=[integer('hostShare','نسبة المضيف',0,100),integer('agencyShare','نسبة الوكالة',0,100),integer('appShare','نسبة التطبيق',0,100)];
export const ownerSections={
  gifts:{label:'الهدايا',fields:[...titles,media('image','صورة الهدية','image',true),media('video','فيديو الحركة','video'),
    media('audio','الصوت','audio'),price,select('category','التصنيف',{small:'صغيرة',luck:'حظ',luxury:'فاخرة',full:'ملء الشاشة'}),
    size,integer('seconds','مدة العرض بالثواني',1,20)]},
  frames:{label:'الإطارات',fields:[...titles,media('image','صورة الإطار','image',true),media('video','الحركة الصامتة','video'),
    piPrice,price,term,integer('level','المستوى',1,1000)]},
  entrances:{label:'الدخوليات',fields:[...titles,{...select('entranceGroup','قسم الدخولية',{entrances:'الدخوليات',rides:'ركوب'}),optional:true},
    media('image','صورة الدخولية','image'),media('video','فيديو الدخولية','video',true),media('audio','الصوت','audio'),piPrice,price,term]},
  packs:{label:'باقات الماس',fields:[...titles,integer('diamonds','عدد الماس',1,1000000),integer('bonus','الماس الإضافي',0,1000000),
    {...integer('usdCents','السعر بالسنتات الأمريكية',1,100000),optional:true},
    {...integer('piMicros','السعر بأجزاء المليون من Pi',1,1000000000),optional:true}]},
  banners:{label:'البنرات والإعلانات',fields:[...titles,media('image','الصورة','image',true),
    {key:'url',label:'رابط HTTPS عند الضغط',type:'url'},date('start','تاريخ البداية'),date('end','تاريخ النهاية')]},
  notifications:{label:'الإشعارات',fields:[...titles,text('bodyAr','نص الإشعار بالعربي',300),text('bodyEn','نص الإشعار بالإنجليزي',300),
    {...text('recipient','معرّف حساب المستلم أو اتركه فارغًا للإرسال للجميع',128),optional:true},date('sendAt','وقت الإرسال',true)]},
  games:{label:'الألعاب',fields:[...titles,integer('minimum','أقل رهان',1,1000000),integer('maximum','أعلى رهان',1,1000000),
    {key:'items',label:'العناصر والمضاعفات',type:'items'}]},
  hosts:{label:'سياسات المضيفين والوكالات',fields:[...titles,...rates,integer('micHours','ساعات المايك',0,744),
    integer('activeDays','أيام النشاط',0,31),integer('salaryCents','الراتب المستحق بالسنتات',0,10000000)]},
  settings:{label:'إعدادات التطبيق',singleton:true,fields:[
    {...text('messageAr','رسالة الصيانة بالعربي',300),optional:true}, {...text('messageEn','رسالة الصيانة بالإنجليزي',300),optional:true},
    ...rates,integer('diamondsRate','سعر تحويل الماس',1,1000000),{...text('salaryPolicy','سياسة الرواتب',500),optional:true}]},
};
export const gameSection='games';
export const draftSections=new Set(['games','hosts']);
export const ownerAssetPath=/^\/owner-media\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/;
export const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const mediaKinds=new Set(['image','video','audio']);
export const giftCategories={small:'هدايا صغيرة',luxury:'فاخر',full:'ملء الشاشة'};
export const initialSettings={messageAr:'كليبي تحت الصيانة حاليًا.',messageEn:'Clipi is undergoing maintenance.',
  hostShare:70,agencyShare:14,appShare:16,diamondsRate:1000,salaryPolicy:''};

export function validateOwnerFields(section,input,platform){
  const fields=ownerSections[section]?.fields;
  if(!fields||!input||typeof input!=='object'||Array.isArray(input))return null;
  const result={};
  for(const {key,type,min,max,choices,optional,required} of fields){
    if(!ownerPriceFieldVisible(section,platform,key))continue;
    const value=input[key];
    if(value==null||value===''){
      if(!optional&&type!=='date'&&!mediaKinds.has(type)||required)return null;
      continue;
    }
    switch(type){
      case 'integer':
        if(!Number.isSafeInteger(value)||value<min||value>max)return null;
        result[key]=value;
        break;
      case 'select':
        if(typeof value!=='string'||!Object.hasOwn(choices,value))return null;
        result[key]=value;
        break;
      case 'text':
        if(typeof value!=='string'||!value.trim()||value.trim().length>max||/[\p{Cc}\p{Cf}]/u.test(value))return null;
        result[key]=value.trim().normalize('NFC');
        break;
      case 'date':
        if(!Number.isSafeInteger(value)||value<1||value>4102444800000)return null;
        result[key]=value;
        break;
      case 'url':
        if(typeof value!=='string'||value.length>500)return null;
        try{
          const url=new URL(value);
          if(url.protocol!=='https:'||url.username||url.password)return null;
          result[key]=url.href;
        }catch{return null;}
        break;
      case 'items':{
        if(!Array.isArray(value)||!value.length||value.length>40)return null;
        const ids=new Set();
        result[key]=[];
        for(const item of value){
          if(!item||!uuid.test(item.id??'')||ids.has(item.id)||typeof item.name!=='string'||!item.name.trim()||
              item.name.trim().length>50||!Number.isInteger(item.multiplier)||item.multiplier<1||item.multiplier>1000)return null;
          ids.add(item.id);
          result[key].push({id:item.id,name:item.name.trim(),multiplier:item.multiplier});
        }
        break;
      }
      default:
        if(typeof value!=='string'||!ownerAssetPath.test(value))return null;
        result[key]=value;
    }
  }
  if((section==='settings'||section==='hosts')&&result.hostShare+result.agencyShare+result.appShare!==100)return null;
  if(section==='packs'&&((platform!=='pi'&&!result.usdCents)||(platform!=='phone'&&!result.piMicros)))return null;
  if(section==='banners'&&result.start&&result.end&&result.start>=result.end)return null;
  if(section==='games'&&result.minimum>result.maximum)return null;
  return result;
}
