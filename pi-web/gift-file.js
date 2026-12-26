export const giftFileMime=file=>/\.webm$/i.test(file.name)?'video/webm':file.type;

export function pickGiftFile(){
  return new Promise(resolve=>{
    const input=document.createElement('input');
    input.type='file';
    input.accept='image/jpeg,image/png,image/webp,video/mp4,video/webm,.webm';
    input.style.display='none';
    const finish=()=>{const file=input.files?.[0];input.remove();resolve(file);};
    input.addEventListener('change',finish,{once:true});
    input.addEventListener('cancel',finish,{once:true});
    document.body.append(input);
    input.click();
  });
}

export async function uploadGiftFile(endpoint,query,token,file){
  const response=await fetch(endpoint+'/custom-gifts?'+query,{
    method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream'},body:file
  });
  if(!response.ok){
    const data=await response.json().catch(()=>null);
    throw Error(data?.error??'تعذّر حفظ ملف الهدية');
  }
}
