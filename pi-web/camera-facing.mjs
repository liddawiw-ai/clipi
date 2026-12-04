export function isFrontCamera(track,fallback){
  const settings=track?.getSettings?.().facingMode;
  if(settings)return settings==='user';
  const constraint=track?.getConstraints?.().facingMode;
  const facing=typeof constraint==='string'?constraint:constraint?.exact||constraint?.ideal;
  if(Array.isArray(facing)&&facing.length===1)return facing[0]==='user';
  return (typeof facing==='string'?facing:fallback)==='user';
}
