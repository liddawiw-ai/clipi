const tx=async(uid,mode,fn)=>{
 if(!uid)throw Error('Missing account');
 const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('clipi-advanced-video-editor',1);r.onupgradeneeded=()=>r.result.createObjectStore('drafts');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 try{return await new Promise((resolve,reject)=>{const t=db.transaction('drafts',mode),r=fn(t.objectStore('drafts'),uid);t.oncomplete=()=>resolve(r.result);t.onabort=()=>reject(t.error||r.error);t.onerror=()=>reject(t.error||r.error);});}
 finally{db.close();}
};
export const loadAdvancedDraft=uid=>tx(uid,'readonly',(s,k)=>s.get(k));
export const saveAdvancedDraft=(uid,value)=>tx(uid,'readwrite',(s,k)=>s.put(value,k));
export const clearAdvancedDraft=uid=>tx(uid,'readwrite',(s,k)=>s.delete(k));
