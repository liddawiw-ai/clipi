// Only transport/unavailable failures can be retried. Permissions, account
// restrictions and explicit cancellation must remain authoritative.
export function transientOpeningError(error){
 const code=String(error?.code||'').toLowerCase();
 const status=Number(error?.status)||0;
 return [502,503,504].includes(status)||(!status&&(
   ['firestore/unavailable','firestore/deadline-exceeded','unavailable','deadline-exceeded'].includes(code)||
   error?.name==='TypeError'&&/network request failed|failed to fetch|load failed|networkerror/i.test(error.message||'')
 ));
}
export async function retryOpening(action,isCurrent,delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
 for(let attempt=0;;attempt++){
   if(!isCurrent())throw Object.assign(Error('Cancelled'),{name:'AbortError'});
   try{return await action();}
   catch(error){
     if(attempt>=2||!isCurrent()||!transientOpeningError(error))throw error;
     await delay([350,900][attempt]);
   }
 }
}
export async function createReservedRoom(db,ref,data){
 return db.runTransaction(async tx=>{
   const snapshot=await tx.get(ref);
   const exists=typeof snapshot.exists==='function'?snapshot.exists():snapshot.exists;
   if(exists){
     const existing=snapshot.data();
     if(existing.ownerUid!==data.ownerUid||existing.type!==data.type||existing.name!==data.name||existing.status!=='open')
       throw Error('Reserved room no longer available');
     return {...existing,id:ref.id};
   }
   tx.set(ref,data);
   return {...data,id:ref.id};
 });
}
