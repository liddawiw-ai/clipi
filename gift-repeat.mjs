import {giftQuantityCost} from './room-gift-presentation.mjs';
export const giftRepeatMs=3000;
export const confirmLargeGift=(quantity,cost)=>quantity>1&&(quantity>=16||cost>=100000);
export function repeatSeconds(record,now=Date.now()){return record&&!record.pending?Math.max(0,Math.ceil((record.expires-now)/1000)):0}
export function repeatMatches(record,context,now=Date.now(),allowPicker=false){
  if(!record||!context||(!record.pending&&record.expires<=now)||context.blocked||(!allowPicker&&context.pickerOpen)||record.scope!==context.scope)return false;
  const recipient=context.people?.find(person=>person.uid===record.recipientUid);
  return !!recipient&&(recipient.uid!==context.userId||context.allowSelf)&&!recipient.waiting&&giftQuantityCost(record.gift[2],record.quantity)===record.cost;
}
export function repeatCatalogueGift(record,custom,base){
  if(!Array.isArray(custom)||!Array.isArray(base))return null;
  const match=[...custom,...base].find(g=>g?.[1]===record.gift[1]);
  return match&&match[3]===record.gift[3]&&match[4]!=='هدايا الحظ'&&match[2]===record.gift[2]&&giftQuantityCost(match[2],record.quantity)===record.cost?match:null;
}
export function repeatPollBalance(snapshot,trial,dual){
  const value=dual&&!trial?snapshot?.paidSupportBalance:snapshot?.supportBalance;
  return Number.isSafeInteger(value)&&value>=0?value:null;
}

// A pending explicit tap holds its own immutable intent; no new tap can be
// accepted until that request resolves. The elapsed ring always follows wall-clock time.
export function startRepeat(record,now=Date.now()){return {...record,pending:false,expires:now+giftRepeatMs};}
export function pendingRepeat(record,now=Date.now()){return record&&!record.pending&&record.expires>now?{...record,pending:true,submittedAt:now}:null;}
export function resumeRepeat(record,now=Date.now()){return record?.pending&&record.expires>now?{...record,pending:false}:null;}
export function repeatElapsed(record,now=Date.now()){return record?Math.min(1,Math.max(0,1-(record.expires-now)/giftRepeatMs)):1;}
export function repeatRingSegments(progress,count=60){return Array.from({length:count},(_,i)=>({angle:i*360/count,elapsed:i<count*Math.min(1,Math.max(0,progress))}));}
