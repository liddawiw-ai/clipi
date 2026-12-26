import {giftQuantityPresets} from '../room-gift-presentation.mjs';
export const repeatGiftDuration=3000;

// Freeze the context of the verified receipt. Changes in a room's admitted
// participants, guest seats or restrictions must not change a repeat target.
export function repeatContextKey({roomId,ownerUid,userId,session,recipientId,state,roomType,resumeRevision=0}){
  const people=state?.people;
  if(!Array.isArray(people)||!roomId||!session||!userId||!recipientId)return null;
  const sender=people.find(p=>p.uid===userId),recipient=people.find(p=>p.uid===recipientId);
  if(!sender||!recipient||sender.banned||recipient.banned||(recipientId===userId&&ownerUid!==userId))return null;
  const shape=p=>[p.uid,p.name,p.seat??null,!!p.muted,!!p.banned,!!p.videoMicLocked,!!p.videoCameraLocked,!!p.videoCommentsLocked];
  const guests=people.filter(p=>p.uid!==ownerUid&&p.seat>0).map(shape).sort((a,b)=>a[0].localeCompare(b[0]));
  return JSON.stringify([roomId,ownerUid,userId,session,roomType,resumeRevision,shape(sender),shape(recipient),
    !!state.locked,!!state.protected,state.micFree!==false,[...(state.lockedSlots??[])].sort(),state.pk?.id??null,state.audioTable?.kind??null,guests]);
}
export function makeRepeatGift(gift,quantity,moral,context,now=Date.now(),defer=false,waitEffect=null){
  if(!Array.isArray(gift)||typeof gift[1]!=='string'||typeof gift[3]!=='string'||gift[4]==='هدايا الحظ'||
    !giftQuantityPresets.includes(quantity)||!Number.isSafeInteger(gift[2])||gift[2]<=0||
    !Number.isSafeInteger(gift[2]*quantity)||typeof moral!=='boolean'||!context?.key||!context.recipientId)return null;
  return {gift,id:gift[3],name:gift[1],unit:gift[2],quantity,total:gift[2]*quantity,moral,
    contextKey:context.key,recipientId:context.recipientId,recipientName:context.recipientName,expiresAt:defer?null:now+repeatGiftDuration,pendingUntil:defer?now+60000:null,waitEffect:defer?waitEffect:null};
}
export const repeatFraction=(offer,now=Date.now())=>offer?.expiresAt!=null?Math.max(0,Math.min(1,(offer.expiresAt-now)/repeatGiftDuration)):0;
export const repeatSeconds=(offer,now=Date.now())=>offer?.expiresAt!=null?Math.max(0,Math.ceil((offer.expiresAt-now)/1000)):0;
export const repeatMatchesContext=(offer,key,now=Date.now())=>!!offer&&!!key&&offer.contextKey===key&&offer.expiresAt!=null&&offer.expiresAt>now;
export const repeatBalanceAllows=(offer,balance)=>!!offer&&Number.isSafeInteger(balance)&&balance>=offer.total;
export function repeatCatalogGift(offer,items){
  if(!offer||!Array.isArray(items))return null;
  return items.find(gift=>Array.isArray(gift)&&gift[3]===offer.id&&gift[1]===offer.name&&gift[2]===offer.unit&&gift[4]!=='هدايا الحظ')??null;
}
export const giftAttemptKey=(roomId,recipientId,gift,moral,quantity)=>JSON.stringify([roomId,recipientId,gift[1],moral,quantity,gift[2]*quantity]);

export function nextGiftAttempt(previous,roomId,recipientId,gift,moral,quantity,makeNonce=()=>crypto.randomUUID()){
  const key=giftAttemptKey(roomId,recipientId,gift,moral,quantity);
  return previous?.key===key?previous:{key,nonce:makeNonce()};
}

// Full-screen/large media can occupy the lower corner. Small built-in and
// mic-sized effects leave it free. A not-yet-visible offer starts once, at
// safe reveal; an already-started countdown is never paused or restarted.
export function repeatEffectBlocks(gift){
  return !!gift&&(gift[7]?gift[7].size!=='mic':gift[4]==='فاخر');
}
export function activateRepeatGift(offer,key,now=Date.now()){
  if(!offer||offer.expiresAt!=null||offer.contextKey!==key||offer.pendingUntil<=now)return null;
  return {...offer,expiresAt:now+repeatGiftDuration,pendingUntil:null,waitEffect:null};
}

// Fresh server data is required even for an existing offer. The caller still
// checks current UI/account context after this await and uses the existing
// authoritative room gift operation to debit atomically.
export async function preflightRepeatGift(offer,{stillValid,readRoom,readCatalog,contextInput,baseGifts}){
  if(!stillValid())return {cancelled:true};
  const [snapshot,catalog]=await Promise.all([readRoom(),readCatalog()]);
  if(!stillValid())return {cancelled:true};
  const freshKey=repeatContextKey({...contextInput(),state:snapshot});
  const gift=Array.isArray(catalog?.gifts)?repeatCatalogGift(offer,[...catalog.gifts,...baseGifts]):null;
  if(!gift||freshKey!==offer.contextKey||!repeatBalanceAllows(offer,offer.moral?snapshot?.moralBalance:snapshot?.supportBalance))return {stale:true};
  return {gift};
}
export function giftReceiptMatches(receipt,{nonce,recipientId,gift,cost,moral}){
  return receipt?.nonce===nonce&&receipt.recipient===recipientId&&receipt.diamonds===cost&&receipt.gift===gift&&(receipt.moral===true)===moral;
}
