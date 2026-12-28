// Display only actual numeric counts returned by the server. Zero is a valid count.
export const knownViews=value=>Number.isSafeInteger(value)&&value>=0;
export const latestViews=(...values)=>{
  const counts=values.filter(knownViews);
  return counts.length?Math.max(...counts):null;
};
export function viewLabel(count,label,locale){
  if(!knownViews(count))return '';
  let formatted=String(count);
  try{formatted=new Intl.NumberFormat(locale).format(count);}catch{}
  return '👁 '+formatted+(label?' · '+label:'');
}
