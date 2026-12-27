import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateEditProject,editDuration} from './short-edit-manifest.mjs';
const sources=[{kind:'video',size:100,duration:5},{kind:'audio',size:50,duration:10}];
const manifest={version:1,segments:[{source:0,in:0,out:4,speed:2,volume:0,filter:'cinematic',effect:'fade'}],
 overlays:[{kind:'text',text:"مرحبا Clipi: [%] 'quoted'",start:0,end:1,x:.5,y:.5,size:.07,font:'bold',color:'#ffffff'}],
 audio:[{kind:'source',source:1,at:0,in:0,out:1,volume:.5},{kind:'sfx',effect:'impact',at:1,volume:.5}],
 cover:{time:1,title:'جوهرة التنين',font:'sans',color:'#FFFFFF',x:.5,y:.8,size:.08}};
test('editor manifest grammar admits shaped user text but rejects external sources, filters, invalid ranges, and quota bypass',()=>{
 assert.ok(validateEditProject(sources,manifest,150));assert.equal(editDuration(manifest),2);
 assert.equal(validateEditProject(sources,manifest,149),false);
 assert.equal(validateEditProject([...sources,{kind:'video',size:1,duration:1,url:'https://external.example'}],manifest,151),false);
 for(const patch of [{filter:'movie=https://bad.example'},{effect:'drawtext=foo'},{source:1},{out:9},{speed:10},{volume:2}]){
  assert.equal(validateEditProject(sources,{...manifest,segments:[{...manifest.segments[0],...patch}]},150),false);
 }
 assert.equal(validateEditProject(sources,{...manifest,overlays:Array.from({length:21},()=>manifest.overlays[0])},150),false);
 assert.equal(validateEditProject(sources,{...manifest,cover:{...manifest.cover,time:3}},150),false);
 assert.equal(validateEditProject(sources,{...manifest,audio:[{kind:'url',url:'https://bad.example',volume:1,at:0}]},150),false);
 assert.equal(validateEditProject(sources,{...manifest,overlays:[{...manifest.overlays[0],text:'bad\u0000text'}]},150),false);
});
