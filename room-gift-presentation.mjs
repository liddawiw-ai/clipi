export const giftQuantities=Object.freeze([1,2,4,6,8,10,20]);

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
