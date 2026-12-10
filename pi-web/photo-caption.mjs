export const captionFonts=['sans-serif','serif','monospace','cursive'];
export const captionSizes=[32,44,56,68];
export const initialCaption={text:'',font:0,size:1,shaded:false,x:.5,y:.36};

export function drawPhotoCaption(context,caption,width,height){
  const text=caption?.text.trim();
  if(!text)return;
  context.save();
  const size=captionSizes[caption.size]*width/720;
  context.font='700 '+size+'px '+captionFonts[caption.font];
  context.textAlign='center';
  context.textBaseline='middle';
  const maxWidth=width*.72;
  const lines=[];
  let line='';
  for(const character of text){
    if(character==='\n'||(line&&context.measureText(line+character).width>maxWidth)){
      lines.push(line.trim());line='';
    }
    if(character!=='\n')line+=character;
  }
  lines.push(line.trim());
  const lineHeight=size*1.22;
  const x=caption.x*width,y=caption.y*height;
  const start=y-(lines.length-1)*lineHeight/2;
  if(caption.shaded){
    const padding=size*.25;
    const boxWidth=Math.max(...lines.map(value=>context.measureText(value).width))+2*padding;
    context.fillStyle='rgba(0,0,0,.48)';
    context.fillRect(x-boxWidth/2,start-lineHeight/2-padding,boxWidth,lineHeight*lines.length+2*padding);
  }
  context.fillStyle='#fff';
  for(const [index,value] of lines.entries())context.fillText(value,x,start+index*lineHeight,maxWidth);
  context.restore();
}
