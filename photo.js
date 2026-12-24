import {ui as appText} from './interface-language.mjs';
import {Image} from 'react-native';
import * as FileSystem from 'expo-file-system';
import {chatPhotoData,CHAT_PHOTO_MAX_EDGE} from './chat-photo.mjs';
import {launchImageLibraryAsync,UIImagePickerPreferredAssetRepresentationMode} from 'expo-image-picker';
import {manipulateAsync,SaveFormat} from 'expo-image-manipulator';

export async function choosePhoto(max,{withThumbnail=false}={}){
  const result=await launchImageLibraryAsync({mediaTypes:['images'],quality:0.85,
    preferredAssetRepresentationMode:UIImagePickerPreferredAssetRepresentationMode.Compatible});
  const asset=result.assets?.[0];
  if(result.canceled||!asset?.uri)return null;
  let {width,height}=asset;
  if(!(width>0&&height>0)){
    ({width,height}=await new Promise((resolve,reject)=>Image.getSize(asset.uri,(w,h)=>resolve({width:w,height:h}),reject)));
  }
  const size=Math.min(max,Math.max(width,height));
  const resize=width>=height?{width:size}:{height:size};
  const image=await manipulateAsync(asset.uri,[{resize}],{format:SaveFormat.JPEG,compress:0.68,base64:true});
  if(!image.base64||image.base64.length>610000)throw Error(appText('تعذّرت معالجة الصورة. اختر صورة أخرى.'));
  const avatar='data:image/jpeg;base64,'+image.base64;
  if(!withThumbnail)return avatar;
  if(avatar.length<=36000)return {avatar,thumbnail:avatar};

  const preview=await manipulateAsync(image.uri,[{resize:image.width>=image.height?{width:72}:{height:72}}],
    {format:SaveFormat.JPEG,compress:0.65,base64:true});
  const thumbnail='data:image/jpeg;base64,'+preview.base64;
  if(!preview.base64||thumbnail.length>36000)
    throw Error(appText('تعذّرت معالجة الصورة. اختر صورة أخرى.'));
  return {avatar,thumbnail};
}

export async function shortProfile(viewer){
  const {name,avatar}=viewer||{};
  if(!avatar?.startsWith('data:image/')||avatar.length<=36000)return {name,avatar};
  try{const photo=await manipulateAsync(avatar,[{resize:{width:72}}],{format:SaveFormat.JPEG,compress:.65,base64:true});
    return {name,avatar:'data:image/jpeg;base64,'+photo.base64};
  }catch{return {name,avatar:''};}
}


// Dedicated bounded chat-photo encoder. Original library media is selected with
// the OS picker; only the resized JPEG is transmitted to the authenticated API.
export async function chooseChatPhoto(){
  const result=await launchImageLibraryAsync({mediaTypes:['images'],quality:0.85,
    preferredAssetRepresentationMode:UIImagePickerPreferredAssetRepresentationMode.Compatible});
  const asset=result.assets?.[0];
  if(result.canceled||!asset?.uri)return null;
  let {width,height}=asset;
  if(!(width>0&&height>0)){
    ({width,height}=await new Promise((resolve,reject)=>Image.getSize(asset.uri,(w,h)=>resolve({width:w,height:h}),reject)));
  }
  for(const [edge,quality] of [[CHAT_PHOTO_MAX_EDGE,.72],[1100,.64],[900,.57],[640,.5]]){
    const size=Math.max(1,Math.min(edge,Math.max(width,height)));
    const resize=width>=height?{width:size}:{height:size};
    const image=await manipulateAsync(asset.uri,[{resize}],{format:SaveFormat.JPEG,compress:quality,base64:true});
    const photo=chatPhotoData(image.base64);
    if(image.uri&&image.uri!==asset.uri)await FileSystem.deleteAsync(image.uri,{idempotent:true}).catch(()=>{});
    if(photo&&Math.max(image.width||0,image.height||0)<=CHAT_PHOTO_MAX_EDGE)return photo;
  }
  throw Error(appText('تعذّرت معالجة الصورة. اختر صورة أخرى.'));
}
