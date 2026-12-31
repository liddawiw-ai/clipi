import test from 'node:test';
import assert from 'node:assert/strict';
import {arenaViewport,canArenaFullscreen,enterArenaFullscreen,exitArenaFullscreen} from '../arena-fullscreen.mjs';
test('native request, ownership, exit and no fullscreen theft',async()=>{
 const doc={fullscreenEnabled:true,fullscreenElement:null,exitFullscreen(){this.fullscreenElement=null;}};
 const own={requestFullscreen(){doc.fullscreenElement=this;}};
 assert.equal(canArenaFullscreen(own,doc),true);
 assert.equal(await enterArenaFullscreen(own,doc),true);
 assert.equal(await exitArenaFullscreen({},doc),false);
 assert.equal(await exitArenaFullscreen(own,doc),true);
 doc.fullscreenElement={external:true};
 assert.equal(await enterArenaFullscreen(own,doc),false);
 assert.equal(await exitArenaFullscreen(own,doc),false);
});
test('unavailable or denied native fullscreen is a normal fallback',async()=>{
 const doc={fullscreenEnabled:false,webkitFullscreenEnabled:false,fullscreenElement:null};
 const own={requestFullscreen(){throw Error('Should not invoke');}};
 assert.equal(canArenaFullscreen(own,doc),false);
 assert.equal(await enterArenaFullscreen(own,doc),false);
 assert.equal(await enterArenaFullscreen({requestFullscreen(){return Promise.reject(Error('denied'));}},{fullscreenEnabled:true}),false);
});
test('prefixed fullscreen and visual viewport dimensions',async()=>{
 const doc={webkitFullscreenEnabled:true,webkitExitFullscreen(){this.webkitFullscreenElement=null}};
 const own={webkitRequestFullscreen(){doc.webkitFullscreenElement=this}};
 assert.equal(await enterArenaFullscreen(own,doc),true);assert.equal(await exitArenaFullscreen(own,doc),true);
 assert.deepEqual(arenaViewport({innerWidth:390,innerHeight:844,visualViewport:{width:390,height:730,offsetLeft:0,offsetTop:15}}),{width:390,height:730,left:0,top:15});
 assert.deepEqual(arenaViewport({innerWidth:844,innerHeight:390}),{width:844,height:390,left:0,top:0});
});
