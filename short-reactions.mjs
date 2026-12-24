export const reactions=Object.freeze({like:['👍','إعجاب'],love:['❤️','أحببته'],laugh:['😂','ضحك'],wow:['😮','مذهل'],sad:['😢','حزين'],angry:['😡','غاضب']});
export const validReaction=value=>value===null||Object.hasOwn(reactions,value);
export function reactionSnapshot(data){
 const own=validReaction(data?.reaction)?data.reaction:data?.liked?'like':null;
 const total=Number.isSafeInteger(data?.reactions)?data.reactions:Number.isSafeInteger(data?.likes)?data.likes:null;
 return {reaction:own,total};
}
export function optimisticReaction(saved,wanted){
 return {reaction:wanted,total:saved.total==null?null:Math.max(0,saved.total+Number(wanted!==null)-Number(saved.reaction!==null))};
}
export const mayViewReactions=(owner,viewer)=>typeof owner==='string'&&!!owner&&owner===viewer;
