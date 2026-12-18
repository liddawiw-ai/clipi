import {getDocumentAsync} from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';

export async function pickGiftFile(){
  const selection=await getDocumentAsync({type:['image/jpeg','image/png','image/webp','video/mp4'],copyToCacheDirectory:true});
  return selection.canceled?null:selection.assets[0];
}

export async function uploadGiftFile(endpoint,query,token,file){
  const response=await FileSystem.uploadAsync(endpoint+'/mobile-community/custom-gifts?'+query,file.uri,{
    httpMethod:'PUT',uploadType:FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream'}
  });
  if(response.status>=200&&response.status<300)return;
  let error;
  try{error=JSON.parse(response.body).error;}catch{}
  throw Error(error??'تعذّر حفظ ملف الهدية');
}
