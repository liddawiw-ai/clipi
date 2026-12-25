export const notificationCategories=Object.freeze({reactions:'الإعجابات والتفاعلات',comments:'التعليقات',follows:'المتابعات',videos:'الفيديوهات الجديدة',live:'البث المباشر',invites:'دعوات الغرف',messages:'الرسائل الخاصة',gifts:'الهدايا',events:'الأحداث والإعلانات'});
export const notificationKinds=Object.freeze({like:'تفاعل',comment:'تعليق',follow:'متابعة',video:'فيديو جديد',audioLive:'بث صوتي',videoLive:'بث فيديو',invite:'دعوة للغرفة',message:'رسالة',gift:'هدية',event:'حدث',announcement:'إعلان'});
const targetId=value=>typeof value==='string'&&/^[A-Za-z0-9_:-]{1,128}$/.test(value);
export function notificationDestination(row){
 // Pi relay banners contain no Pi identity or content destination. Never route into a phone account's private pages.
 if(row?.kind==='piRelay')return {page:'piRelay'};
 // Legacy authenticated Expo ownerNotice contains only a target, not the authoritative announcement text.
 if(row?.kind==='ownerNotice')return targetId(row.target)?{page:'inbox'}:null;
 if(!row||!Object.hasOwn(notificationKinds,row.kind))return null;
 const {kind,target}=row;
 if(kind==='announcement'||kind==='event'&&(String(row.id).startsWith('founder:')||String(target).startsWith('founder:')))return {page:'announcement'};
 if(!targetId(target))return null;
 if(['like','comment','video'].includes(kind))return {page:'video',target};
 if(kind==='follow')return {page:'person',target};
 if(kind==='message')return {page:'message',target};
 if(['audioLive','videoLive','invite'].includes(kind))return {page:'room',target};
 if(kind==='event')return {page:'event',target};
 if(kind==='gift')return {page:'room',target};
 return null;
}
export function normalizeNotifications(data){
 if(!Array.isArray(data?.items)||!Number.isSafeInteger(data.unread)||data.unread<0)throw Error('Invalid notification list');
 return {items:data.items.filter(row=>row&&row.id!=null&&Object.hasOwn(notificationKinds,row.kind)),unread:data.unread,nextCursor:data.nextCursor??null};
}
export function notificationSettings(data){
 const result={};
 for(const key of Object.keys(notificationCategories)){
   if(typeof data?.settings?.[key]!=='boolean')throw Error('Invalid notification settings');
   result[key]=data.settings[key];
 }
 return result;
}
