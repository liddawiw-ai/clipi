// Server-confirmed progress only. No timer interpolation or invented values.
export function conversionPercent(item){
  if(item.state==='ready'&&item.phase==='ready'&&item.percent===100)return 100;
  return item.state==='processing'&&item.phase==='encoding'&&Number.isInteger(item.percent)&&item.percent>=0&&item.percent<=99?item.percent:null;
}
export function conversionLabel(item,text){
  if(item.state==='ready')return text('الفيديو جاهز للعرض');
  if(item.state==='failed')return text('تعذّر تحويل الفيديو');
  switch(item.phase){
    case 'queued': return text('بانتظار دور التحويل')+(Number.isInteger(item.queuePosition)&&item.queuePosition>0?' · '+text('الترتيب')+' '+item.queuePosition:'');
    case 'preparing':return text('جارٍ تجهيز الملف على الخادم…');
    case 'publishing':return text('جارٍ نشر الفيديو…');
    case 'recovering':return text('جارٍ استعادة مهمة التحويل…');
    default:return text('جارٍ تحويل الفيديو…');
  }
}
