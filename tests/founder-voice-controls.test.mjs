import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../pi-web/App.js',import.meta.url),'utf8');
const policy=source.match(/  const canModerate=uid=>[^\n]+\n  const canManageRoomPresence=person=>[^\n]+\n  const canRemoveVoiceParticipant=person=>[^\n]+/)[0];
const menu=source.match(/  function micOptions\(\)\{[\s\S]*?\n    return options;\n  \}/)[0];
const controls=new Function('audio','membership','room','canApprove','seatMenu','menuPerson','userId','act','isHost',`
  const ui=x=>x,appText=ui,menuLocked=false,requests=[],blocked=[],canVisitParticipant=()=>false,
    visitRoomPerson=()=>{},openGifts=()=>{},visitParticipant=()=>{},confirmRoomBan=()=>{},startReport=()=>{},blockUser=()=>{};
  ${policy}\n${menu}\nreturn {options:micOptions(),canRemoveVoiceParticipant};`);
test('actual microphone menu and participant list gate founder-only voice demotion and ejection',()=>{
  const calls=[];
  const run=(role,target,voice=true)=>controls(voice,{state:{appStaff:role==='founder'||role==='staff'}},
    {id:'active-room',ownerUid:'host'},role!=='guest',{slot:1,uid:target.uid},target,'actor',(...args)=>calls.push(args),role==='host');
  const protectedHost={uid:'host',removalProtected:1,founderRoomRemovalAllowed:1};
  const founder=run('founder',protectedHost);
  assert.equal(founder.canRemoveVoiceParticipant(protectedHost),true);
  for(const title of ['إنزال','طرد'])founder.options.find(x=>x.text===title).onPress();
  assert.deepEqual(calls,[['demote',{uid:'host'}],['eject',{uid:'host'}]]);
  assert.ok(!founder.options.some(x=>['كتم','حظر من الغرفة'].includes(x.text)));
  for(const role of ['guest','staff','roomAdmin','host']){
    const target={...protectedHost,founderRoomRemovalAllowed:0};
    const result=run(role,target);
    assert.equal(result.canRemoveVoiceParticipant(target),false);
    assert.ok(!result.options.some(x=>['إنزال','طرد'].includes(x.text)));
  }
  const protectedOwner={uid:'founder-two',removalProtected:1,founderRoomRemovalAllowed:0};
  assert.equal(run('founder',protectedOwner).canRemoveVoiceParticipant(protectedOwner),false);
  const ordinary={uid:'guest',removalProtected:0};
  assert.equal(run('host',ordinary).canRemoveVoiceParticipant(ordinary),true);
  assert.equal(run('guest',ordinary).canRemoveVoiceParticipant(ordinary),false);
  assert.equal(run('founder',protectedHost,false).canRemoveVoiceParticipant(protectedHost),false);
  assert.match(source,/audio&&canRemoveVoiceParticipant\(p\)/);
});
