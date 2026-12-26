// Private, cosmetic-free stage checkpoints. These values never award a payment,
// score, prize, currency, aircraft, or other entitlement.
const limits=Object.freeze({guardian:999999,rally:3});
export function arcadeStageLimit(kind){return Object.hasOwn(limits,kind)?limits[kind]:0}
export function validArcadeStage(kind,stage){return Number.isSafeInteger(stage)&&stage>=1&&stage<=arcadeStageLimit(kind)}
export function validArcadeNext(kind,stage){return Number.isSafeInteger(stage)&&stage>=1&&stage<=arcadeStageLimit(kind)+1&&arcadeStageLimit(kind)>0}
export function arcadeProgressKey(uid,kind){
  if(typeof uid!=='string'||!uid.startsWith('android:')||uid.length<=8||!arcadeStageLimit(kind))return null;
  return 'clipi.android.arcade.progress.v1.'+kind+'.'+encodeURIComponent(uid);
}
function readStage(storage,key,kind){
  if(!key)return 1;
  try{const raw=storage?.getItem(key);if(!/^[1-9]\d*$/.test(raw||''))return 1;const stage=Number(raw);return validArcadeNext(kind,stage)?stage:1}
  catch{return 1}
}
function writeStage(storage,key,kind,stage){
  if(!key)return;
  try{
    const latest=Math.max(readStage(storage,key,kind),stage);
    storage?.setItem(key,String(latest));
  }catch{/* Remote checkpoint remains available when browser storage is blocked. */}
}

// The caller captures the authenticated account. Every request includes that
// expected identity, and the Worker checks it against the verified bearer
// token so a late upload cannot land in the next person's account.
export function createArcadeProgressSession({uid,kind,storage,request,onChange=()=>{}}){
  const key=arcadeProgressKey(uid,kind);
  let nextStage=readStage(storage,key,kind),ready=!key||typeof request!=='function',pending=null,alive=true;
  const snapshot=()=>({nextStage,ready});
  const notify=()=>{if(alive)onChange(snapshot())};
  function merge(stage){
    if(!validArcadeNext(kind,stage))return;
    const next=Math.max(nextStage,readStage(storage,key,kind),stage);
    writeStage(storage,key,kind,next);
    if(next!==nextStage){nextStage=next;notify()}
  }
  async function ask(op,fields={}){
    const controller=new AbortController();
    let timer;
    try{
      const result=await Promise.race([
        request('/account-number',{op,kind,accountUid:uid,...fields},controller.signal),
        new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('arcade progress timeout'))},6500)})
      ]);
      if(!validArcadeNext(kind,result?.nextStage))throw Error('Invalid arcade checkpoint');
      return result.nextStage;
    }finally{clearTimeout(timer)}
  }
  function sync(){
    if(!key||!request||pending)return pending||Promise.resolve();
    pending=(async()=>{
      try{
        merge(readStage(storage,key,kind));
        let remote=await ask('arcadeProgress');
        merge(remote);
        if(!ready){ready=true;notify()}
        // Never jump the account's checkpoint. When offline, queue locally
        // completed stages and replay in order against the monotonic server.
        // Bound the work for a corrupted cache; normal play needs one request.
        for(let i=0;i<32&&remote<nextStage;i++){
          const updated=await ask('arcadeStageClear',{completedStage:remote});
          if(updated<=remote)break;
          remote=updated;merge(remote);
        }
      }catch{/* Existing per-account local checkpoint is usable offline. */}
      finally{if(!ready){ready=true;notify()}}
    })().finally(()=>{pending=null});
    return pending;
  }
  function completeStage(stage){
    if(!validArcadeStage(kind,stage))return nextStage;
    merge(readStage(storage,key,kind));
    if(stage===nextStage)merge(stage+1);
    // Save locally synchronously before the caller shows victory or exits.
    // A detached component's authenticated upload may still finish safely.
    void sync();
    return nextStage;
  }
  function dispose(){alive=false}
  return {snapshot,sync,completeStage,dispose};
}
