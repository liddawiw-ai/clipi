// The build prepends the self-contained H.264 encoder to this worker.
let encoder;
let count=0,index=0,framesPerPhoto=0;
self.onmessage=async({data})=>{
  try{
    if(data.type==='start'){
      count=data.count;
      framesPerPhoto=data.seconds;
      encoder=await HME.createH264MP4Encoder();
      encoder.width=data.width;
      encoder.height=data.height;
      encoder.frameRate=data.frameRate||1;
      encoder.groupOfPictures=data.frameRate||framesPerPhoto;
      encoder.quantizationParameter=24;
      encoder.initialize();
    }else{
      const pixels=new Uint8Array(data.pixels);
      for(let frame=0;frame<framesPerPhoto;frame++)encoder.addFrameRgba(pixels);
      index++;
    }
    if(index<count){self.postMessage({index});return;}
    encoder.finalize();
    const output=encoder.FS.readFile(encoder.outputFilename).slice();
    encoder.delete();encoder=null;
    self.postMessage({output:output.buffer},[output.buffer]);
  }catch{
    self.postMessage({error:true});
  }
};
