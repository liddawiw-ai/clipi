const noDocument = {data:()=>undefined};

function decode(value) {
  if ('nullValue' in value) return null;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return value.doubleValue;
  if ('stringValue' in value) return value.stringValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('timestampValue' in value) return new Date(value.timestampValue);
  if ('mapValue' in value) return decodeFields(value.mapValue.fields);
  return undefined;
}
function decodeFields(fields={}) {
  return Object.fromEntries(Object.entries(fields).map(([key,value])=>[key,decode(value)]));
}
function encode(value) {
  if (value===null) return {nullValue:null};
  if (value instanceof Date) return {timestampValue:value.toISOString()};
  if (typeof value==='string') return {stringValue:value};
  if (typeof value==='boolean') return {booleanValue:value};
  if (Number.isSafeInteger(value)) return {integerValue:String(value)};
  if (value && typeof value==='object') return {mapValue:{fields:encodeFields(value)}};
  throw new TypeError('Unsupported wallet field');
}
function encodeFields(data) {
  return Object.fromEntries(Object.entries(data).filter(([,value])=>value!==undefined)
    .map(([key,value])=>[key,encode(value)]));
}

export function walletFirestore(project,token) {
  const documents='projects/'+project+'/databases/(default)/documents';
  const root='https://firestore.googleapis.com/v1/'+documents;
  async function service(url,body) {
    const response=await fetch(url,{
      method:body?'POST':'GET', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined, signal:AbortSignal.timeout(8000)
    });
    if (!response.ok) {
      const error=new Error('Wallet storage request failed');
      error.status=response.status;
      throw error;
    }
    return response.json();
  }
  function snapshot(document) {
    return document?{data:()=>decodeFields(document.fields)}:noDocument;
  }
  function collection(path) {
    return {doc:id=>document(path+'/'+encodeURIComponent(id))};
  }
  function document(path) {
    return {name:documents+'/'+path,collection:id=>collection(path+'/'+id),async get(){
      try{return snapshot(await service(root+'/'+path));}
      catch(error){if(error.status===404)return noDocument;throw error;}
    }};
  }
  async function runTransaction(callback) {
    for(let attempt=0;attempt<3;attempt++) {
      const {transaction}=await service(root+':beginTransaction',{options:{readWrite:{}}});
      const writes=[];
      let committed=false;
      const write=(ref,data,merge,required)=>writes.push({
        update:{name:ref.name,fields:encodeFields(data)},
        ...(merge?{updateMask:{fieldPaths:Object.keys(data)}}:{}),
        ...(required?{currentDocument:{exists:true}}:{})
      });
      try {
        const result=await callback({
          async get(ref){
            const [row]=await service(root+':batchGet',{documents:[ref.name],transaction});
            if(!row||(!row.found&&!row.missing))throw new Error('Wallet document unavailable');
            return snapshot(row.found);
          },
          set:(ref,data,options)=>write(ref,data,options?.merge,false),
          update:(ref,data)=>write(ref,data,true,true),
          delete:ref=>writes.push({delete:ref.name})
        });
        await service(root+':commit',{transaction,writes});
        committed=true;
        return result;
      } catch(error) {
        if(error.status!==409||attempt===2)throw error;
      } finally {
        if(!committed)await service(root+':rollback',{transaction}).catch(()=>{});
      }
    }
  }
  return {collection,runTransaction};
}
