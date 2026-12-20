import test from 'node:test';
import assert from 'node:assert/strict';
import {photoFitsUpload,photoUploadLimit,photoUploadMode} from '../photo-upload.mjs';

test('a full album fits the upload request, photo storage and slideshow limits',()=>{
  const photo='/9j/'+ 'A'.repeat(photoUploadLimit-4);
  assert.equal(photoFitsUpload(photo),true);
  assert.equal(photoFitsUpload(photo+'AAAA'),false);
  assert.equal(photoFitsUpload('iVBORw0KGgo='),false);
  assert.ok(Buffer.from(photo,'base64').length<=600_000);
  assert.ok(Buffer.byteLength(JSON.stringify(Array(10).fill(photo)))<=8_000_000);
});

test('plain photos upload as images and styled or scored albums preserve native export',()=>{
  const options={hasExporter:true,notes:[' ',''],soundtrack:null};
  assert.equal(photoUploadMode(options),'images');
  assert.equal(photoUploadMode({...options,notes:['النص على الصورة']}),'video');
  assert.equal(photoUploadMode({...options,soundtrack:'file://music.mp3'}),'video');
  assert.equal(photoUploadMode({...options,hasExporter:false,notes:['A caption']}),'images');
});

test('Android publishes captions as images and only encodes local soundtracks',()=>{
  const options={hasExporter:true,canRenderCaptions:true,notes:['نص الصورة'],soundtrack:null};
  assert.equal(photoUploadMode(options),'styled-images');
  assert.equal(photoUploadMode({...options,soundtrack:'https://example.test/music'}),'styled-images');
  assert.equal(photoUploadMode({...options,notes:[''],soundtrack:'https://example.test/music'}),'images');
  assert.equal(photoUploadMode({...options,localSoundtrack:'file://music.mp3'}),'video');
  assert.equal(photoUploadMode({...options,hasJob:true,savedMode:'styled-images'}),'styled-images');
  assert.equal(photoUploadMode({...options,hasJob:true,savedMode:'video'}),'video');
});

test('retry keeps the format of both legacy and newly prepared photo posts',()=>{
  const options={hasJob:true,hasExporter:true,notes:[''],soundtrack:null};
  assert.equal(photoUploadMode(options),'video');
  assert.equal(photoUploadMode({...options,savedMode:'images'}),'images');
  assert.equal(photoUploadMode({...options,hasExporter:false}),'images');
});
