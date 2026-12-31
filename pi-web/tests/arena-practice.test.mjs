import test from 'node:test';
import assert from 'node:assert/strict';
import {createPracticeRound,createPracticeTransport,PRACTICE_BOTS} from '../arena-practice.mjs';
import {walkBlocked,PLAYER_RADIUS} from '../arena-world.mjs';
const base=1700000000000;
test('one human enters a local round with four clearly named moving opponents',()=>{
 const r=createPracticeRound({round:'practice-test',seed:731,now:base,name:'You',botName:'Bot'});
 assert.equal(r.state.status,'running');assert.equal(r.you,'you');assert.equal(r.state.players.length,1+PRACTICE_BOTS);
 assert.equal(r.snapshot(base).players.filter(p=>p.name.startsWith('Bot ')).length,4);
 const before=r.state.players.map(p=>({x:p.x,y:p.y}));
 for(let i=1;i<=25;i++){const now=base+i*100;r.command({round:'practice-test',op:'input',x:0,y:1,fire:false},now);r.tick(now);}
 assert.ok(r.state.players.some((p,i)=>i>0&&Math.hypot(p.x-before[i].x,p.y-before[i].y)>20),'a computer opponent actually moves');
 assert.ok(Math.hypot(r.state.players[0].x-before[0].x,r.state.players[0].y-before[0].y)>5,'solo human responds to input');
 assert.ok(r.state.players.every(p=>!walkBlocked(r.map,p.x,p.y,PLAYER_RADIUS)));
 assert.equal(r.command({round:'another-round',op:'input',x:1,y:0,fire:false},base+3000),false);
});
test('local result stays in local transport, without issuing network or rank calls',async()=>{
 const calls=[],orig=globalThis.fetch;globalThis.fetch=()=>{throw Error('Unexpected network')};
 try{
  const s=createPracticeTransport({round:'practice-boundary',name:'You',botName:'Bot',now:()=>base,randomSeed:()=>731,onHello:id=>calls.push(['hello',id]),onMap:m=>calls.push(['map',m.version]),onState:st=>calls.push(['state',st.status])});
  s.start();assert.equal(s.readyState,1);assert.deepEqual(calls[0],['hello','you']);assert.equal(calls[2][1],'running');
  s.send(JSON.stringify({round:'practice-boundary',op:'leave'}));assert.equal(s.readyState,1);s.close();assert.equal(s.readyState,3);
 }finally{globalThis.fetch=orig}
});
