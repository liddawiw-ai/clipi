export const ageMessages={
  AGE_REQUIRED:'أدخل تاريخ ميلادك لإكمال التسجيل',
  DATE_INVALID:'أدخل تاريخ ميلاد صحيحًا باليوم والشهر والسنة',
  UNDER_18:'التسجيل في كليبي متاح من عمر ١٨ سنة. لا يمكنك إنشاء حساب الآن.'
};
export function digits(text){
  return String(text??'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15));
}
const calendar=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit'});
export function checkBirthDate(value,now=new Date()){
  if(value==null||value==='')return 'AGE_REQUIRED';
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return 'DATE_INVALID';
  const [year,month,day]=value.split('-').map(Number);
  const test=new Date(value+'T12:00:00Z');
  if(year<1||!Number.isFinite(test.getTime())||test.toISOString().slice(0,10)!==value)return 'DATE_INVALID';
  const today=Object.fromEntries(calendar.formatToParts(now).map(p=>[p.type,Number(p.value)]));
  const beforeBirthday=today.month<month||(today.month===month&&today.day<day);
  const age=today.year-year-Number(beforeBirthday);
  return age<0?'DATE_INVALID':age<18?'UNDER_18':null;
}
