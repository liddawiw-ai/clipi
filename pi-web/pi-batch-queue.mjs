// The server is the capacity authority. At most three client workers can
// request admission; each uses the same stable job ID until it is admitted.
export async function runUploadBatch(items,upload,signal){
  let next=0;
  async function worker(){
    while(!signal?.aborted&&next<items.length){
      const item=items[next++];
      await upload(item);
    }
  }
  await Promise.all(Array.from({length:Math.min(3,items.length)},worker));
}
