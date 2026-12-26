import {roomGiftRecipient} from './room-gift-recipient.mjs';
// Client-side guard only. The authenticated server must independently bind
// the payer, target and ledger edition. Do not reuse this as authentication.
const accountUid=value=>typeof value==='string'&&value.length>0&&value.length<=128&&!/\s|[\x00-\x1f\x7f]/.test(value);
const uidOf=target=>typeof target==='string'?target:target?.uid;
export const phoneOnlyGiftMessage='لا يمكن إرسال الهدايا بين نسخة الهاتف ونسخة Pi. اختر حسابًا من نسخة الهاتف.';
export const phoneOnlyGiftNotice='الهدايا متاحة لحسابات نسخة الهاتف فقط.';
export const oppositeEditionGift=(platform,sender,target)=>platform==='android'&&accountUid(sender)&&!sender.startsWith('pi:')&&
  accountUid(uidOf(target))&&uidOf(target).startsWith('pi:');
export function giftEditionAllowed(platform,sender,target){
  if(platform!=='android')return true;
  const recipient=uidOf(target);
  return accountUid(sender)&&!sender.startsWith('pi:')&&accountUid(recipient)&&!recipient.startsWith('pi:')&&target?.giftAllowed!==false;
}
export function giftEditionPeople(platform,sender,people){
  return people.filter(person=>giftEditionAllowed(platform,sender,person));
}

export function giftRoomRecipient(platform,people,options){
  if(!options.targetUid&&oppositeEditionGift(platform,options.userId,options.ownerUid))return null;
  const selected=roomGiftRecipient(giftEditionPeople(platform,options.userId,people),options);
  return selected&&giftEditionAllowed(platform,options.userId,selected)?selected:null;
}
