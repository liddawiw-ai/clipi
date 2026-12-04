import * as FS from 'expo-file-system';
import {randomUUID} from 'expo-crypto';
import {Image} from 'react-native';
import {manipulateAsync, SaveFormat} from 'expo-image-manipulator';

export async function editPhoto(base64, edit) {
  const source = FS.cacheDirectory+'clipi-photo-edit-'+randomUUID()+'.jpg';
  let edited;
  try {
    await FS.writeAsStringAsync(source, base64, {encoding:FS.EncodingType.Base64});
    let actions = [{rotate:90}];
    if (typeof edit === 'number') {
      const {width,height} = await Image.getSize(source);
      const cropWidth = Math.min(width, Math.floor(height*edit));
      const cropHeight = Math.min(height, Math.floor(width/edit));
      actions = [{crop:{
        originX:Math.floor((width-cropWidth)/2), originY:Math.floor((height-cropHeight)/2),
        width:cropWidth, height:cropHeight,
      }}];
    }
    for (const compress of [.8,.6,.4,.25]) {
      edited = await manipulateAsync(source, actions, {format:SaveFormat.JPEG,compress,base64:true});
      if (edited.uri) await FS.deleteAsync(edited.uri,{idempotent:true}).catch(()=>{});
      if (edited.base64 && edited.base64.length <= 4*Math.floor(640*1024/3)) return edited.base64;
    }
    throw Error('حجم الصور كبير جدًا');
  } finally {
    await FS.deleteAsync(source,{idempotent:true}).catch(()=>{});
  }
}

export async function trimVideo(uri,start,end) {
  const {File} = require('expo-file-system/next');
  const {trimMp4} = require('./ShortVideoTrim.mjs');
  const input = new File(uri);
  const size = input.size;
  if (!size || size > 50*1024*1024) throw Error('اختر فيديو حجمه حتى ٥٠ ميغابايت');
  const handle = input.open();
  const destination = new File(FS.cacheDirectory+'clipi-trim-'+randomUUID()+'.mp4');
  try {
    const {bytes,...range} = await trimMp4({
      size,
      read(from,to) {
        handle.offset = from;
        return handle.readBytes(to-from);
      },
    },start,end);
    if (!bytes.length || bytes.length > 50*1024*1024) throw Error('تعذّر قص الفيديو');
    destination.create();
    const writer = destination.open();
    try {
      for (let offset=0;offset<bytes.length;offset+=1024*1024) {
        writer.writeBytes(bytes.slice(offset,offset+1024*1024));
      }
    } finally {
      writer.close();
    }
    return {...range,uri:destination.uri};
  } catch (error) {
    await FS.deleteAsync(destination.uri,{idempotent:true}).catch(()=>{});
    throw error;
  } finally {
    handle.close();
  }
}

export function releaseEditedVideo(uri) {
  if (uri?.startsWith(FS.cacheDirectory+'clipi-trim-') || uri?.startsWith(FS.cacheDirectory+'clipi-filter-video-')) {
    void FS.deleteAsync(uri,{idempotent:true}).catch(()=>{});
  }
}
