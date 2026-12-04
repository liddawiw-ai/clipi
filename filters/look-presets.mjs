import {androidCameraFilterPresets} from '../android-camera-filter-presets.mjs';

const allowedIds=new Set(androidCameraFilterPresets.map(({id})=>id));

export function parseLookPresets(raw){
  if(typeof raw!=='string'||raw.length>8192)return androidCameraFilterPresets;
  try{
    const presets=JSON.parse(raw),ids=new Set();
    if(!Array.isArray(presets)||presets.length>allowedIds.size||presets[0]?.id!=='none')
      return androidCameraFilterPresets;
    for(const {id,ar,en,intensity,path} of presets){
      if(!allowedIds.has(id)||ids.has(id)||typeof ar!=='string'||!ar.trim()||ar.length>48||
        typeof en!=='string'||!en.trim()||en.length>48||!Number.isFinite(intensity)||
        intensity<.15||intensity>1||typeof path!=='string'||path.length>350||
        !/^M[0-9 .,+\-MmLlHhVvCcSsQqTtAaZz]+$/.test(path))return androidCameraFilterPresets;
      ids.add(id);
    }
    return presets;
  }catch{return androidCameraFilterPresets;}
}
