// Leave room for JSON delimiters within the server's 8,000,000-byte album limit.
export const photoUploadLimit=790_000;

export function photoFitsUpload(base64){
  return typeof base64==='string'&&base64.length<=photoUploadLimit&&base64.startsWith('/9j/');
}

export function photoUploadMode({hasJob,savedMode,hasExporter,canRenderCaptions=false,notes,soundtrack,localSoundtrack}){
  if(hasJob)return savedMode??(hasExporter?'video':'images');
  if(canRenderCaptions){
    if(localSoundtrack)return 'video';
    return notes.some(note=>note.trim())?'styled-images':'images';
  }
  return hasExporter&&(!!soundtrack||notes.some(note=>note.trim()))?'video':'images';
}
