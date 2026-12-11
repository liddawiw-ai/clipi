// The right half of the H.264 frame carries an alpha matte, encoded as grayscale.
export function paintEntranceMatte(video,canvas,onError){
  const scratch=document.createElement('canvas');
  const decoder=scratch.getContext('2d',{willReadFrequently:true});
  const output=canvas.getContext('2d');
  if(!decoder||!output){onError();return;}
  const useVideoFrames=typeof video.requestVideoFrameCallback==='function';
  let frame=0,last=-1,bitmap=null;
  function schedule(){
    frame=useVideoFrames?video.requestVideoFrameCallback(draw):requestAnimationFrame(draw);
  }
  function draw(){
    if(video.readyState>=2&&last!==video.currentTime){
      try{
        const width=video.videoWidth/2,height=video.videoHeight;
        if(!bitmap){
          [canvas.width,canvas.height]=[width,height];
          [scratch.width,scratch.height]=[width*2,height];
          bitmap=output.createImageData(width,height);
        }
        decoder.drawImage(video,0,0);
        const {data}=decoder.getImageData(0,0,width*2,height);
        for(let row=0;row<height;row++){
          let color=row*width*8,alpha=color+width*4,target=row*width*4;
          for(let x=0;x<width;x++,color+=4,alpha+=4,target+=4){
            bitmap.data[target]=data[color];
            bitmap.data[target+1]=data[color+1];
            bitmap.data[target+2]=data[color+2];
            bitmap.data[target+3]=data[alpha]<7?0:data[alpha]>249?255:data[alpha];
          }
        }
        output.putImageData(bitmap,0,0);last=video.currentTime;
      }catch{onError();return;}
    }
    schedule();
  }
  schedule();
  return ()=>{if(useVideoFrames)video.cancelVideoFrameCallback(frame);else cancelAnimationFrame(frame);};
}
