import * as FS from 'expo-file-system';
import {randomUUID} from 'expo-crypto';
import {Image} from 'react-native';
import {manipulateAsync,SaveFormat} from 'expo-image-manipulator';
import {photoFitsUpload} from './photo-upload.mjs';

async function convertPhoto(uri,actions,compress){
  const result=await manipulateAsync(uri,actions,{format:SaveFormat.JPEG,compress,base64:true});
  if(result.uri!==uri)await discardPhoto(result.uri);
  return result.base64;
}

export async function discardPhoto(uri){
  if(uri)await FS.deleteAsync(uri,{idempotent:true}).catch(()=>{});
}

export async function preparePhoto({uri,width,height},actions=[]){
  if(!width||!height)({width,height}=await Image.getSize(uri));
  const edge=width>=height?'width':'height';
  const longest=Math.max(width,height);
  for(const [limit,qualities] of [[1440,[.8,.6,.4]],[1080,[.7,.45]],[720,[.55,.3]]]){
    const resize=longest>limit?[{resize:{[edge]:limit}}]:[];
    for(const quality of qualities){
      const photo=await convertPhoto(uri,[...actions,...resize],quality);
      if(photoFitsUpload(photo))return photo;
    }
  }
  throw Error('حجم الصور كبير جدًا');
}

export async function prepareDraftPhoto(photo){
  if(photoFitsUpload(photo))return photo;
  const uri=FS.cacheDirectory+'clipi-photo-upload-'+randomUUID()+'.jpg';
  try{
    await FS.writeAsStringAsync(uri,photo,{encoding:FS.EncodingType.Base64});
    return await preparePhoto({uri});
  }finally{
    await discardPhoto(uri);
  }
}
