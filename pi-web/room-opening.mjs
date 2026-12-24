// Retry only short-lived connectivity errors; never bypass admission checks.
export function transientRoomOpeningError(error){
  if([408,500,502,503,504].includes(error?.status))return true;
  if(['unavailable','deadline-exceeded','network-request-failed','auth/network-request-failed','firestore/unavailable','firestore/deadline-exceeded'].includes(error?.code))return true;
  return error?.name==='TimeoutError'||
    (error instanceof TypeError&&/^(load failed|failed to fetch|networkerror when attempting to fetch resource\.?|network request failed)$/i.test(error.message||''));
}

export async function retryOpeningStep(attempt,active,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
  for(let count=0;;count++){
    if(!active())return null;
    try{return await attempt();}
    catch(error){
      if(!active())return null;
      if(count>=2||!transientRoomOpeningError(error))throw error;
      await wait([350,1100][count]);
    }
  }
}

// The document key belongs to this opening attempt, even if the network loses
// its acknowledgement. A transaction must never overwrite an existing room.
export async function createReservedRoom(db,ref,data){
  return db.runTransaction(async transaction=>{
    const snapshot=await transaction.get(ref);
    const exists=typeof snapshot.exists==='function'?snapshot.exists():snapshot.exists;
    if(exists){
      const room=snapshot.data();
      if(room.ownerUid!==data.ownerUid||room.status!=='open'||room.type!==data.type)throw new Error('ROOM_RESERVATION_CONFLICT');
      return {...room,id:ref.id};
    }
    transaction.set(ref,data);
    return {...data,id:ref.id};
  });
}
