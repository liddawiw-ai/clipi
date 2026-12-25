import {googleAccess} from './pi-login.mjs';

export const normalizedReactionName=value=>{
  if(typeof value!=='string')return '';
  const name=value.trim().slice(0,35);
  return ['','مستخدم','مستخدم كليبي','Clipi user','User'].some(item=>item.toLowerCase()===name.toLowerCase())?'':name;
};

// This runs ONLY after shortReactions has authorized the actual author,
// for reactor UIDs in that bounded page whose local public names are absent.
// Read only the public displayName field, never email, mobile, or account data.
// Never correlate accounts or IDs between Pi and Android.
export async function publicReactionNames(env,uids,{access=googleAccess,request=fetch}={}){
  const names=new Map();
  const ids=[...new Set(uids)].filter(uid=>typeof uid==='string'&&/^[\w:-]{1,128}$/.test(uid)).slice(0,20);
  if(!ids.length||!env?.FIREBASE_PROJECT_ID||!env?.PI_FIREBASE_SIGNER_EMAIL||!env?.PI_FIREBASE_SIGNER_KEY)return names;
  try{
    const token=await access(env,'https://www.googleapis.com/auth/datastore');
    if(!token)return names;
    const root='projects/'+env.FIREBASE_PROJECT_ID+'/databases/(default)/documents';
    const documents=ids.map(uid=>root+'/users/'+uid);
    const response=await request('https://firestore.googleapis.com/v1/'+root+':batchGet',{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({documents,mask:{fieldPaths:['displayName']}}),signal:AbortSignal.timeout(5000)
    });
    if(!response.ok)return names;
    const rows=await response.json();
    if(!Array.isArray(rows))return names;
    for(const row of rows){
      const found=row?.found,index=documents.indexOf(found?.name);
      const name=normalizedReactionName(found?.fields?.displayName?.stringValue);
      if(index>=0&&name)names.set(ids[index],name);
    }
  }catch{/* missing/unavailable public profiles stay unnamed; never invent one */}
  return names;
}
