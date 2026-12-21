import test from 'node:test';
import assert from 'node:assert/strict';
import {chromaKeyVideoHtml} from '../chroma-key-video.mjs';

test('chroma-key video keeps dark subjects opaque while keying black',()=>{
  const html=chromaKeyVideoHtml({
    source:'https://media.example/ship.mp4',muted:true,volume:1,durationFallbackMs:12000
  });
  assert.match(html,/dot\(color\.rgb,vec3\(0\.2126,0\.7152,0\.0722\)\)/);
  assert.match(html,/smoothstep\(0\.001,0\.008,luminance\)/);
  assert.doesNotMatch(html,/mix-blend-mode/);
});

test('chroma-key video contains playback, fit, input and end safeguards',()=>{
  const html=chromaKeyVideoHtml({
    source:'https://media.example/ship.mp4',muted:false,volume:.76,durationFallbackMs:12000
  });
  assert.match(html,/video\.loop=false/);
  assert.match(html,/video\.addEventListener\('ended'/);
  assert.match(html,/durationMs\)\+500/);
  assert.match(html,/gl_Position=vec4\(aPosition\*uScale/);
  assert.match(html,/videoAspect\/viewAspect/);
  const script=html.match(/<script>([\s\S]*)<\/script>/)?.[1];
  assert.ok(script,'Missing shader player script');
  assert.doesNotThrow(()=>new Function(script));
});
