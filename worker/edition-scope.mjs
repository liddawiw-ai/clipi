// The Worker has already authenticated the sender's edition. Public presence,
// profiles, media and friendship remain shared; financial sends do not.
export const sameGiftEdition=(sender,recipient)=>typeof sender==='string'&&sender.length>0&&typeof recipient==='string'&&recipient.length>0&&sender.startsWith('pi:')===recipient.startsWith('pi:');
export const crossEditionGiftError='إرسال الهدايا متاح بين حسابات النسخة نفسها فقط';
