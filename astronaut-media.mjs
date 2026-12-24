// Owner-provided legacy gift revision 0. The video is the original 96-frame
// 4-second upload; the alpha derivatives isolate its original pixels only.
export const astronautId='b397a600-4be3-4915-a588-f5df2fd21b27';
export const astronautName='رائد الفضاء';
export const astronautOriginalPath='/custom-gift-media/'+astronautId;
export const astronautAlphaPath='/gift-scenes/astronaut-alpha-v1.webp';
export const astronautMattePath='/gift-scenes/astronaut-matte-v1.png';
export const astronautMatteFrames=96;
export const astronautFramesPerSecond=24;
export const astronautMatteWidth=180;
export const astronautMatteHeight=320;
export const astronautMatteColumns=12;
export function isOriginalAstronaut(row){
  return row?.id===astronautId&&row.name===astronautName&&row.mime==='video/mp4'&&Number(row.revision??0)===0&&row.media_id==null;
}
