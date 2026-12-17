const roomEntranceOverlays = {
  17: {id:'golden-ship-overlay',ms:16000},
  20: {id:'blazing-lion-overlay',ms:8000}
};

export function roomEntranceOverlay(ride){
  const entry=roomEntranceOverlays[ride];
  if(!entry)return null;
  const base='/entrance-fx/android-v1/'+entry.id;
  return {
    film:base+'.mp4',
    duration:entry.ms,
    startupMs:6200,
    recording:{...entry,roomSafe:true,openRoom:true,sound:base+'.mp3'},
    fallback:{...entry,roomSafe:true,openRoom:true,image:base+'-still.webp',sound:base+'.mp3'}
  };
}
