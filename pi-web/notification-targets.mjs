// Never treat server-supplied notification data as a URL, command, or pathname.
// A tap resolves only a known internal destination; existing screens re-check
// visibility, blocks, membership and current authentication.
const idPattern=/^[A-Za-z0-9_:-]{1,128}$/;
// Notice IDs are opaque, server-authored JSON tuples, not route identifiers.
const validNoticeId=value=>typeof value==='string'&&value.length>0&&value.length<=1024&&!/[\x00-\x1f\x7f]/.test(value);
export const noticeKinds=Object.freeze(['like','comment','follow','video','audioLive','videoLive','invite','message','gift','event']);
export const noticeCategories=Object.freeze([
 ['reactions','التفاعلات'],['comments','التعليقات'],['follows','المتابعات'],['videos','الفيديوهات'],
 ['live','البث المباشر'],['invites','الدعوات'],['messages','الرسائل'],['gifts','الهدايا'],['events','المناسبات والإعلانات']
]);
export function notificationDestination(item){
 const target=item?.target,kind=item?.kind;
 if(typeof target!=='string'||!idPattern.test(target)||!noticeKinds.includes(kind))return null;
 if(['like','comment','video'].includes(kind)){
  const tab=kind==='like'&&['like','love','laugh','wow','sad','angry'].includes(item.reaction)?item.reaction:'comments';
  return {page:'video',id:target,comments:kind!=='video',...(kind==='like'?{tab}:{})};
 }
 if(kind==='follow')return {page:'profile',id:target};
 if(kind==='message')return {page:'message',id:target};
 if(['audioLive','videoLive','invite','gift'].includes(kind))return {page:'room',id:target};
 if(kind==='event'&&!target.startsWith('founder:')&&!String(item.id||'').startsWith('founder:'))return {page:'event',id:target};
 return null;
}
export function notificationLink(location){
 const url=new URL(location.href);
 if(!['/','/room','/room/'].includes(url.pathname)||url.searchParams.get('open')!=='notifications')return null;
 const id=url.searchParams.get('notification');
 return {id:validNoticeId(id)?id:null,url};
}
export function mergeNoticeItems(current,latest){
 return Array.from(new Map([...current,...latest].filter(item=>validNoticeId(item?.id)).map(item=>[item.id,item])).values()).sort((a,b)=>Number(b.created)-Number(a.created));
}
