import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {roomStore} from '../../../worker/room-controls.mjs';
import {shortAccount} from '../../../worker/short-videos.mjs';
import {buildAppFixture} from './check-navigation.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CLIPI_PLAYWRIGHT_MODULE||'playwright');
const sql=new DatabaseSync(':memory:');
const db={prepare(query){return {bind(...args){return {run:()=>({meta:sql.prepare(query).run(...args)}),all:()=>({results:sql.prepare(query).all(...args)}),first:()=>sql.prepare(query).get(...args)}},query}},batch(stmts){return Promise.resolve(stmts.map(s=>s.all?s.all():sql.exec(s.query)))}};
const q=await roomStore(db),clip=crypto.randomUUID(),owner='pi:layout-fixture',viewer='pi:viewer-fixture';
const names=new Map([['legacy-pi','محمد'],['legacy-phone','أحمد']]);
async function api(uid,input){return shortAccount(q,uid,input,(value,status=200)=>({value,status}),true,!uid.startsWith('pi:'),uid.startsWith('pi:'),false,{resolveNames:async()=>names});}
await q('INSERT INTO short_clip VALUES(?,?,?,?)',clip,owner,'Fixture video','photos/fixture').run();
await q('INSERT INTO short_album VALUES(?,?,?)',clip,'[""]',1).run();
for(const uid of names.keys())await q('INSERT INTO short_like VALUES(?,?)',clip,uid).run();
for(const [uid,name,kind] of [['pi:laila','ليلى','like'],['phone-noor','Noor','like'],['pi:samir','Samir','like'],['phone-lina','Lina','love']])await api(uid,{op:'shortReaction',clip,reaction:kind,publicReaction:true,profile:{name,avatar:'🌟'}});
await api('phone-comment',{op:'shortComment',clip,nonce:crypto.randomUUID(),body:'Public comment',profile:{name:'Commenter'}});
const bundle=await buildAppFixture(),html=readFileSync(new URL('../../index.html',import.meta.url));
const photo=readFileSync(new URL('../../assets/arena/ludo.jpg',import.meta.url));
const browser=await chromium.launch({headless:true,executablePath:process.env.CLIPI_CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
  for(const [user,lang] of [[owner,'en'],[owner,'ar'],[viewer,'en']]){
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 PiBrowser'});
    const errors=[],reads=[],writes=[];page.on('pageerror',e=>errors.push(e.message));
    try{
      await page.addInitScript(({user,lang})=>{
        localStorage.setItem('clipi.language.v2',lang);
        sessionStorage.setItem('fixturePlayer',user.slice(3));
        sessionStorage.setItem('clipi.welcome.user',user);
      },{user,lang});
      await page.route('**/*',async route=>{
        const path=new URL(route.request().url()).pathname,host=new URL(route.request().url()).hostname;
        if(!['clipi.local','clipi-mainnet.liddawiw.workers.dev'].includes(host))return route.abort();
        if(path==='/room')return route.fulfill({contentType:'text/html',body:html});
        if(bundle.has(path))return route.fulfill({contentType:path.endsWith('.css')?'text/css':'application/javascript',body:Buffer.from(bundle.get(path))});
        if(path.startsWith('/shorts/media/'))return route.fulfill({contentType:'image/jpeg',body:photo});
        const input=route.request().postDataJSON(),op=input?.op;
        if(['shortList','shortLookup','shortState','shortComments','shortReactions','shortLike','shortReaction','shortProfileFollow'].includes(op)){
          assert.equal(route.request().headers().authorization,'Bearer fixture');
          if(op==='shortReactions')reads.push(input.kind);
          if(['shortLike','shortReaction'].includes(op))writes.push(input);
          const {status,value}=await api(user,input);
          return route.fulfill({status,json:value});
        }
        return route.fulfill({json:path==='/active-rooms'?{rooms:[]}:
          ({read:{number:'1234567'},wallet:{diamonds:0,history:[]},shortProfileList:{clips:[],nextCursor:null},profilePhotoRead:{avatar:null},dmInbox:{threads:[],next:null},roomInviteInbox:{invites:[]}}[op]||{})});
      });
      await page.goto('https://clipi.local/room');
      await page.getByRole('button',{name:lang==='ar'?'التعليقات':'Comments',exact:true}).tap();
      const sheet=page.getByTestId('short-comments-sheet');
      await sheet.getByText('Public comment',{exact:true}).waitFor({timeout:10000});
      assert.equal(reads.length,0);
      const tabs=sheet.locator('[role=tablist]');
      const tab=key=>tabs.getByRole('tab').nth(key);
      await tab(1).tap();
      if(user===owner){
        for(const name of ['محمد','أحمد','ليلى','Noor','Samir'])await sheet.getByText(name,{exact:true}).waitFor({timeout:10000});
        assert.equal(await sheet.locator('.clipi-reaction-person').count(),5);
        if(lang==='ar')assert.equal(await tabs.getAttribute('dir'),'rtl');
        assert.deepEqual(reads,['like']);
      }else{
        for(const name of ['ليلى','Noor','Samir'])await sheet.getByText(name,{exact:true}).waitFor();
        assert.equal(await sheet.locator('.clipi-reaction-person').count(),3);
        assert.equal(await sheet.getByText('محمد',{exact:true}).count(),0);
        assert.deepEqual(reads,['like']);
        await sheet.locator('.clipi-reaction-people').getByRole('button',{name:'Follow',exact:true}).first().tap();
        await sheet.locator('.clipi-reaction-people').getByRole('button',{name:'Following',exact:true}).first().waitFor();
        assert.equal((await q('SELECT COUNT(*) count FROM short_follow WHERE viewer=?',user).first()).count,1);
      }
      await tab(2).tap();
      if(user===owner){
        await sheet.getByText('Lina',{exact:true}).waitFor();
        assert.equal(await sheet.locator('.clipi-reaction-person').count(),1);
        assert.deepEqual(reads,['like','love']);
      }else{await sheet.getByText('Lina',{exact:true}).waitFor();assert.deepEqual(reads,['like','love']);}
      assert.equal(writes.length,0,'navigation must not change reaction');
      await tab(0).tap();await sheet.getByText('Public comment',{exact:true}).waitFor();
      assert.deepEqual(errors,[]);
      console.log('PASS Pi mobile',user===owner?'owner':'viewer',lang,'comments and separate reaction names');
    }finally{await page.close();}
  }
}finally{await browser.close();sql.close();}
