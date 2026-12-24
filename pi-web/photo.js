import {ui} from './interface-language.mjs';

export async function choosePhoto(max,{withThumbnail=false,maxDataLength=620000}={}){
  const picker=document.createElement('input');
  picker.type='file';
  picker.accept='image/*';
  picker.style.display='none';
  document.body.appendChild(picker);
  let file;
  let returnTimer;
  // Older embedded pickers return focus without firing a cancel event.
  let onReturn;

  try{
    file=await new Promise((resolve,reject)=>{
      onReturn=()=>{
        clearTimeout(returnTimer);
        returnTimer=setTimeout(()=>resolve(picker.files?.[0]||null),600);
      };
      window.addEventListener('focus',onReturn);
      picker.onchange=()=>resolve(picker.files?.[0]);
      picker.oncancel=()=>resolve(null);
      try{picker.click()}catch(error){reject(error)}
    });
  }finally{
    clearTimeout(returnTimer);
    window.removeEventListener('focus',onReturn);
    picker.remove();
  }
  if(!file)return null;
  return encodePhotoFile(file,max,{withThumbnail,maxDataLength});
}

export async function encodePhotoFile(file,max,{withThumbnail=false,maxDataLength=620000}={}){
  if(!file)return null;
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();
    await new Promise((resolve,reject)=>{
      img.onload=resolve;
      img.onerror=()=>reject(Error(ui("تعذّرت قراءة الصورة. اختر صورة JPEG أو PNG.")));
      img.src=url;
    });
    if(maxDataLength<620000&&img.naturalWidth*img.naturalHeight>50_000_000)throw Error(ui('اختر صورة أصغر'));
    const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    let data=canvas.toDataURL('image/jpeg',0.68);
    if(maxDataLength<620000&&data.length>maxDataLength){
      for(const quality of [.56,.44,.32]){data=canvas.toDataURL('image/jpeg',quality);if(data.length<=maxDataLength)break;}
      for(let pass=0;data.length>maxDataLength&&pass<3;pass++){
        canvas.width=Math.max(1,Math.round(canvas.width*.8));canvas.height=Math.max(1,Math.round(canvas.height*.8));
        ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
        data=canvas.toDataURL('image/jpeg',.48);
      }
    }
    if(!data.startsWith('data:image/jpeg;base64,')||data.length>maxDataLength)throw Error(ui("اختر صورة أصغر"));
    if(!withThumbnail)return data;
    if(data.length<=36000)return {avatar:data,thumbnail:data};

    const preview=document.createElement('canvas');
    const ratio=72/Math.max(canvas.width,canvas.height);
    preview.width=Math.max(1,Math.round(canvas.width*ratio));
    preview.height=Math.max(1,Math.round(canvas.height*ratio));
    preview.getContext('2d').drawImage(canvas,0,0,preview.width,preview.height);
    const thumbnail=preview.toDataURL('image/jpeg',0.65);
    if(!thumbnail.startsWith('data:image/jpeg;base64,')||thumbnail.length>36000)
      throw Error(ui("تعذّر حفظ صورة الحساب"));
    return {avatar:data,thumbnail};
  }finally{URL.revokeObjectURL(url)}
}

export async function shortProfile(viewer){
  const {name,avatar}=viewer||{};
  if(!avatar?.startsWith('data:image/')||avatar.length<=36000)return {name,avatar};
  try{const img=new Image();img.src=avatar;await img.decode();const canvas=document.createElement('canvas');
    const ratio=72/Math.max(img.naturalWidth,img.naturalHeight);
    canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);return {name,avatar:canvas.toDataURL('image/jpeg',.65)};
  }catch{return {name,avatar:''};}
}
