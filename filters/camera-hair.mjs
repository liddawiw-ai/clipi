export const cameraHairStyles={
  hair:{width:1,volume:1},
  'hair-fade':{width:1,volume:.83},
  'hair-curly':{width:1.045,volume:1.05},
  'hair-gray':{width:1,volume:1.02},
};

export const isHairLook=id=>Object.hasOwn(cameraHairStyles,id);
export const hairScale=value=>Number.isFinite(value)?Math.min(1.4,Math.max(.7,value)):1;

const ready=new Map(),pending=new Map();
export const getHairPhoto=id=>ready.get(id);

export function prepareHairPhoto(id){
  if(!isHairLook(id)||ready.has(id))return;
  if(!pending.has(id)){
    const image=new Image();
    image.src='/clipi-filters/hair-v1/'+id+'.webp';
    pending.set(id,image.decode().then(()=>{ready.set(id,image);}).finally(()=>pending.delete(id)));
  }
  return pending.get(id);
}
