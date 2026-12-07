import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {appOwnerSchema} from './app-owners.mjs';
import {communityPath} from './community-path.mjs';
import {rechargeAgentAccount, rechargeAgentDetailsSchema, rechargeAgentSchema} from './recharge-agents.mjs';

test('only verified Clipi owners can add contacts to the signed-in Android directory', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(appOwnerSchema);
    db.exec(rechargeAgentSchema);
    db.exec(rechargeAgentDetailsSchema);
    db.prepare('INSERT INTO clipi_app_owner(uid) VALUES(?)').run('additional-owner');
    const q = (sql, ...values) => {
      const statement = db.prepare(sql);
      return {
        first: () => statement.get(...values),
        all: () => ({results: statement.all(...values)}),
        run: () => statement.run(...values),
      };
    };
    const reply = (data, status = 200) => ({data, status});
    const call = (uid, op, fields) => {
      assert.equal(communityPath('/account-number', {op}), '/mobile-community/account-number');
      return rechargeAgentAccount(q, uid, 'owner', {op, ...fields}, reply);
    };

    const agent = {name:'Agent One', phone:'+12025550123'};
    assert.deepEqual((await call('viewer', 'rechargeAgentList')).data, {canAdd:false, agents:[]});
    assert.equal((await call('viewer', 'rechargeAgentAdd', {...agent, canAdd:true})).status, 403);
    assert.equal((await call('owner', 'rechargeAgentAdd', {...agent, phone:'https://example.com'})).status, 400);
    assert.equal((await call('additional-owner', 'rechargeAgentList')).data.canAdd, true);
    assert.equal((await call('additional-owner', 'rechargeAgentAdd', agent)).status, 200);
    assert.equal((await call('owner', 'rechargeAgentAdd', {...agent, phone:'12025550123'})).status, 200);
    assert.equal((await call('owner', 'rechargeAgentAdd', {...agent, name:'Other'})).status, 409);
    assert.deepEqual((await call('viewer', 'rechargeAgentList')).data, {
      canAdd:false, agents:[{name:agent.name, url:'https://wa.me/12025550123'}],
    });
    assert.equal((await call('viewer', 'rechargeAgentAdd', {...agent, publicId:'42'})).status, 403);
    assert.equal((await call('owner', 'rechargeAgentAdd', {...agent, countries:['invalid']})).status, 400);
    assert.equal((await call('owner', 'rechargeAgentAdd', {...agent, publicId:'42', countries:['JO','AE','JO']})).status, 200);
    assert.equal((await call('owner', 'rechargeAgentAdd', agent)).status, 200);
    assert.deepEqual((await call('viewer', 'rechargeAgentList')).data.agents[0], {
      name:agent.name, url:'https://wa.me/12025550123', publicId:'42', countries:['AE','JO'],
    });
  } finally {
    db.close();
  }
});
