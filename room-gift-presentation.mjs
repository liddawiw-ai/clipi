// Preserve already stored legacy quantities while offering the seven new presets.
export const giftQuantities=Object.freeze([1,2,4,6,8,10,16,20,32,64]);
export const giftQuantityPresets=Object.freeze([1,2,4,8,16,32,64]);
export function giftQuantityCost(unitPrice,quantity){
  const cost=unitPrice*quantity;
  return giftQuantities.includes(quantity)&&Number.isSafeInteger(unitPrice)&&unitPrice>0&&Number.isSafeInteger(cost)&&cost>0?cost:null;
}

// Presentation only: never generate a result or infer any award locally.
export function verifiedTrialGiftOutcome(receipt,expected){
  if(!receipt||receipt.nonce!==expected.nonce||receipt.gift!==expected.gift||receipt.cost!==expected.cost)return null;
  if(![receipt.multiplier,receipt.award,receipt.hostShare,receipt.platformShare].every(n=>Number.isSafeInteger(n)&&n>=0))return null;
  if(receipt.award!==expected.cost*receipt.multiplier)return null;
  return {multiplier:receipt.multiplier,award:receipt.award,hostShare:receipt.hostShare,platformShare:receipt.platformShare};
}

export function roomGiftLabel(event,gift,viewer,translate){
  const sender=event.senderName||translate('مستخدم كليبي');
  const recipient=event.recipientName||translate('المستلم');
  const name=translate(gift[1]);
  const quantity=giftQuantities.includes(event.quantity)?event.quantity:1;
  const label=quantity>1?quantity.toLocaleString()+' × '+name:name;
  const template=event.recipient===viewer
    ?translate('{sender} أهداك {gift}')
    :translate('قام {sender} بإهداء {gift} إلى {recipient}');
  return template.replace(/\{(sender|gift|recipient)\}/g,(_,key)=>({sender,gift:label,recipient})[key]);
}

export function roomChatRows(legacy,comments=[],gifts,blocked){
  const rows=legacy.map(message=>({key:'legacy:'+message.id,message}));
  const giftsInOrder=[...gifts].sort((a,b)=>a.afterId-b.afterId);
  let giftIndex=0;
  for(const message of comments){
    while(giftIndex<giftsInOrder.length&&giftsInOrder[giftIndex].afterId<message.id)rows.push(giftsInOrder[giftIndex++]);
    rows.push({key:'room:'+message.id,message});
  }
  rows.push(...giftsInOrder.slice(giftIndex));
  return rows.filter(row=>!blocked.includes(row.message?.userUid??row.sender)).slice(-100);
}
