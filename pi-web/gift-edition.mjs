// Gifts may be purchased only for accounts belonging to the sender's edition.
// The authenticated server independently checks the recipient before any write.
export function sameGiftEdition(sender,recipient){
  return typeof sender==='string'&&sender.length>0&&typeof recipient==='string'&&recipient.length>0&&sender.startsWith('pi:')===recipient.startsWith('pi:');
}
export function giftEditionMessage(locale){
  return String(locale||'').toLowerCase().startsWith('ar')?'الهدايا متاحة فقط لحسابات نفس النسخة.':'Gifts are available only between accounts in the same edition.';
}
