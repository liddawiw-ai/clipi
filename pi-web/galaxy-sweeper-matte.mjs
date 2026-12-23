// Key only background connected to an outside edge. Dark hull panels enclosed
// by the silhouette must retain their original opacity (including black pixels).
export function createGalaxySweeperMatte(){
  let visited=new Uint8Array(0),queue=new Int32Array(0);
  return function removeMatte(pixels,width,height){
    const count=width*height;
    if(!count||pixels.length!==count*4)return;
    if(visited.length!==count){visited=new Uint8Array(count);queue=new Int32Array(count);}
    else visited.fill(0);
    const isGreen=i=>{
      const o=i*4,r=pixels[o],g=pixels[o+1],b=pixels[o+2];
      return g>55&&g-Math.max(r,b)>45&&g>1.4*Math.max(r,b);
    };
    const isBlue=i=>{
      const o=i*4,r=pixels[o],g=pixels[o+1],b=pixels[o+2];
      return b>55&&b-Math.max(r,g)>45&&b>1.4*Math.max(r,g);
    };
    // Detect a solid chroma backdrop only at the outer border, never from
    // blue engine highlights or green details inside the ship.
    const corners=[0,width-1,count-width,count-1];
    const green=corners.filter(isGreen).length>=3;
    const blue=!green&&corners.filter(isBlue).length>=3;
    const isBackground=green?isGreen:blue?isBlue:i=>{
      const o=i*4;
      const r=pixels[o],g=pixels[o+1],b=pixels[o+2],peak=Math.max(r,g,b);
      return peak<=12||(b>=g+4&&b>=r+7&&b>1.55*r&&b>1.25*g&&peak<72);
    };
    let head=0,tail=0;
    const visit=i=>{
      if(visited[i])return;
      visited[i]=1;
      if(!isBackground(i))return;
      queue[tail++]=i;
      const o=i*4;
      if(green||blue){pixels[o+3]=0;return;}
      const peak=Math.max(pixels[o],pixels[o+1],pixels[o+2]);
      // Feather only dim blue glow connected to the black backdrop.
      // Solid hull pixels and luminous blue exhaust keep full opacity.
      const t=Math.max(0,Math.min(1,(peak-12)/60));
      const alpha=t*t*(3-2*t);
      pixels[o+3]=Math.round(pixels[o+3]*alpha);
      if(alpha>0){
        const boost=Math.min(2.5,1/alpha);
        for(let c=0;c<3;c++)pixels[o+c]=Math.min(255,pixels[o+c]*boost);
      }
    };
    for(let x=0;x<width;x++){visit(x);visit(count-width+x);}
    for(let y=1;y<height-1;y++){visit(y*width);visit(y*width+width-1);}
    while(head<tail){
      const i=queue[head++],x=i%width;
      if(x>0)visit(i-1);
      if(x<width-1)visit(i+1);
      if(i>=width)visit(i-width);
      if(i<count-width)visit(i+width);
    }
  };
}
export const removeGalaxySweeperMatte=createGalaxySweeperMatte();
