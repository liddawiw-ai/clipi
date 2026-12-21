const blackMatteMax=26;
const opaqueForegroundMin=60;

// The MP4 background decodes to a range of near-black values after compression.
// Use the strongest color channel so saturated engine glows retain their opacity.
const matteOpacity=Float32Array.from({length:256},(_,value)=>{
  const strength=Math.min(1,Math.max(0,(value-blackMatteMax)/(opaqueForegroundMin-blackMatteMax)));
  return strength*strength*(3-2*strength);
});

export function removeGalaxySweeperMatte(pixels){
  for(let offset=0;offset<pixels.length;offset+=4){
    const peak=Math.max(pixels[offset],pixels[offset+1],pixels[offset+2]);
    pixels[offset+3]*=matteOpacity[peak];
  }
}
