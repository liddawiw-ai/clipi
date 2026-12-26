import {isIlluminatedGift} from './gift-frame.mjs';
import {giftQuantityCost} from './room-gift-presentation.mjs';
export const giftRepeatMs=3000;
export const repeatFraction=(record,now=Date.now())=>record&&!record.pending?Math.max(0,Math.min(1,(record.expires-now)/giftRepeatMs)):0;
export function repeatSeconds(record,now=Date.now()){return record&&!record.pending?Math.max(0,Math.ceil((record.expires-now)/1000)):0}
export function repeatMatches(record,context,now=Date.now(),allowPicker=false){
  if(!record||!context||(record.pending?record.pendingUntil<=now:record.expires<=now)||context.blocked||(!allowPicker&&context.pickerOpen)||record.scope!==context.scope)return false;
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

// Custom compact gifts occupy [19%,81%] x [29%,71%]. Use conservative
// maximum repeat-card bounds (126 px right, 270 px from bottom).
export function repeatEffectOverlaps(gift,width,height){
  if(!gift)return false;
  if(!gift[7]||gift[4]==='فاخر'||isIlluminatedGift(gift))return true;
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return true;
  return width*.19<126&&height*.29<270;
}
export function activateRepeat(record,overlap,now=Date.now()){
  return record?.pending&&!overlap&&record.pendingUntil>now?{...record,pending:false,expires:now+giftRepeatMs}:record;
}
