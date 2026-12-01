import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {roomControls} from './room-controls.mjs';
test('audio broadcast tables share seats, private hands, paid perks and membership across visits',async()=>{
  const sql=new DatabaseSync(':memory:');
  const db={prepare(query){return {query,bind(...args){const stmt=sql.prepare(query);return {run:()=>({meta:stmt.run(...args)}),first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)})};}};},async batch(items){return items.map(x=>x.query?sql.exec(x.query):x.all());}};
  const sessions=new Map();
  async function call(user,op,props={},room='music'){
    if(!sessions.has(user))sessions.set(user,crypto.randomUUID());
    return roomControls({env:{PI_GIFTS_DB:db},input:{op,name:user,session:sessions.get(user),...props},room,user,host:user==='owner',ownerUid:'owner',type:'audio',path:'/room-control',json:(data,status=200)=>({status,...data}),disconnect:async()=>{}});
  }
  const host=await call('owner','join',{initialGame:'jackaroo'});
  assert.equal(host.audioTable.kind,'jackaroo');
  let rev=host.audioTable.rev;
  const action=async(user,op,extra={})=>{const result=await call(user,op,{rev,...extra});if(result.audioTable)rev=result.audioTable.rev;return result;};
  await call('viewer','join',{initialGame:'pool'});
  assert.equal((await action('viewer','audioMode',{kind:'pool'})).status,403);
  assert.equal((await action('viewer','audioJoin')).status,409);
  const players=['owner','north','east','west'];
  for(const [i,id] of players.entries()){
    if(i){await call(id,'join');await call(id,'move',{slot:i});}
    assert.equal((await action(id,'audioJoin')).status,200);
  }
  let round=await action('owner','audioStart');
  assert.equal(round.audioTable.game.hands[0].length,4);
  assert.deepEqual(round.audioTable.game.hands[1],[]);
  const spectator=(await call('viewer','poll')).audioTable;
  assert.deepEqual(spectator.game.hands,[[],[],[],[]]);assert.equal(spectator.game.deck,undefined);
  assert.equal((await action('viewer','audioMove',{action:{type:'exchange',cardIndex:0}})).status,409);
  assert.equal((await action('owner','audioMove',{action:{type:'exchange',cardIndex:0}})).status,200);
  assert.equal((await action('owner','audioMode',{kind:'pool'})).status,409);
  const nonce=crypto.randomUUID(),pay=(uid,item,key=nonce)=>action(uid,'audioPerk',{nonce:key,item,color:'#56baff'});
  assert.equal((await pay('north','rental')).status,403);
  assert.equal((await pay('owner','kit')).status,409);
  sql.prepare('INSERT INTO diamond_purchase VALUES(?,?,?,?)').run('paid','owner',1500,'verified');
  for(const [item,expected] of [['frame',1450],['effect',1330],['kit',1030],['rental',930],['table',330]]){
    const id=crypto.randomUUID();
    const purchased=await pay('owner',item,id);
    assert.equal(purchased.supportBalance,expected);
    assert.equal((await pay('owner',item,id)).supportBalance,expected);
    assert.equal((await pay('owner',item,crypto.randomUUID())).supportBalance,expected);
  }
  round=await call('viewer','poll');
  assert.equal(round.audioTable.theme,true);assert.equal(round.audioTable.looks.length,3);
  assert.equal(round.audioTable.game.turn,1);
  assert.equal((await action('owner','audioClassic')).audioTable.theme,false);
  await action('owner','audioMode',{kind:'pool',confirm:true});
  assert.equal((await action('owner','audioJoin')).audioTable.players.length,1);
  await action('north','audioJoin');assert.equal((await action('east','audioJoin')).status,409);
  assert.equal((await action('owner','audioStart')).audioTable.game.kind,'pool');
  await call('north','stepDown');
  const after=await call('owner','poll');rev=after.audioTable.rev;
  assert.equal(after.audioTable.game,null);assert.deepEqual(after.audioTable.players,['owner']);
  await action('owner','audioMode',{kind:null});
  assert.equal((await call('owner','join',{initialGame:'jackaroo'})).audioTable.kind,null);
  await action('owner','audioMode',{kind:'ludo'});
  await action('owner','audioJoin');
  await call('north','move',{slot:1});
  await action('north','audioJoin');
  const ludo=(await action('owner','audioStart')).audioTable;
  const roller=ludo.players[ludo.game.turn];
  const opponent=ludo.players[1-ludo.game.turn];
  assert.deepEqual(await call(opponent,'ludoSync',{rev:ludo.rev}),{status:200});
  assert.equal((await call('unjoined','ludoSync',{rev:ludo.rev})).status,403);
  const roll=await action(roller,'audioMove',{tableOnly:true,action:{type:'roll'}});
  assert.equal(roll.status,200);
  assert.equal(roll.people,undefined);
  assert.equal(roll.audioTable.rev,ludo.rev+1);
  const synced=await call(opponent,'ludoSync',{rev:ludo.rev});
  assert.deepEqual(synced.audioTable.game,roll.audioTable.game);
  assert.deepEqual(await call(opponent,'ludoSync',{rev:roll.audioTable.rev}),{status:200});
  const elsewhere=await call('owner','join',{initialGame:'jackaroo'},'next-broadcast');
  assert.deepEqual(elsewhere.audioTable.owned.map(x=>x.item).sort(),['effect','frame','kit','table']);
  sql.exec("UPDATE audio_perk SET until=1 WHERE item IN ('frame','effect')");
  assert.deepEqual((await call('owner','poll',{},'next-broadcast')).audioTable.owned.map(x=>x.item).sort(),['kit','table']);
  sql.close();
});
