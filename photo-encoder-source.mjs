import {readFile} from 'node:fs/promises';

// Keep the encoder and its license in the on-demand worker, outside the startup bundle.
export async function photoEncoderSource(){
  const read=path=>readFile(new URL(path,import.meta.url),'utf8');
  const [license,encoder,handler]=await Promise.all([
    read('./node_modules/h264-mp4-encoder/LICENSE.md'),
    read('./node_modules/h264-mp4-encoder/embuild/dist/h264-mp4-encoder.web.js'),
    read('./photo-encoder.worker.js')
  ]);
  return '/*'+license+'*/\n'+encoder+'\n'+handler;
}
