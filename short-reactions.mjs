export const reactions=Object.freeze({like:['👍','إعجاب'],love:['❤️','أحببته'],laugh:['😂','ضحك'],wow:['😮','مذهل'],sad:['😢','حزين'],angry:['😡','غاضب']});
export const validReaction=value=>value===null||Object.hasOwn(reactions,value);
export function reactionSnapshot(data){
 const own=validReaction(data?.reaction)?data.reaction:data?.liked?'like':null;
 const total=Number.isSafeInteger(data?.reactions)?data.reactions:Number.isSafeInteger(data?.likes)?data.likes:null;
 const counts=Object.fromEntries(Object.keys(reactions).map(key=>[key,Number.isSafeInteger(data?.reactionCounts?.[key])?Math.max(0,data.reactionCounts[key]):0]));
 if(!data?.reactionCounts&&Number.isSafeInteger(data?.likes))counts.like=data.likes;
 return {reaction:own,total,counts};
}
export function optimisticReaction(saved,wanted){
 const counts={...saved.counts};
 if(saved.reaction!==wanted){
   if(saved.reaction)counts[saved.reaction]=Math.max(0,(counts[saved.reaction]||0)-1);
   if(wanted)counts[wanted]=(counts[wanted]||0)+1;
 }
 return {reaction:wanted,total:saved.total==null?null:Math.max(0,saved.total+Number(wanted!==null)-Number(saved.reaction!==null)),counts};
}
export const mayViewReactions=(owner,viewer)=>typeof owner==='string'&&!!owner&&owner===viewer;
