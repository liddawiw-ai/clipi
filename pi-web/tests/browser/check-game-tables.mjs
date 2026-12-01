import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import {profileTables,tableSchema} from '../../../worker/profile-tables.mjs';

export async function checkGameTables(browser) {
  const root=new URL('../../',import.meta.url).pathname;
  const built=await build({
    absWorkingDir:root,entryPoints:['main.jsx'],bundle:true,minify:true,write:false,outfile:'clipi-app.js',
    loader:{'.js':'jsx','.jpg':'dataurl','.png':'dataurl','.gif':'dataurl','.mp3':'dataurl'},
    alias:{'react-native':'react-native-web'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},
    plugins:[{name:'test-auth',setup(b){b.onResolve({filter:/^\.\/services$/},()=>({path:path.join(root,'tests/browser/session-fixture.js')}));}}]
  });
  const files=new Map(built.outputFiles.map(f=>['/'+path.basename(f.path),Buffer.from(f.contents)]));
  const db=new DatabaseSync(':memory:');tableSchema.forEach(sql=>db.exec(sql));
  const q=(sql,...args)=>{const statement=db.prepare(sql);return {
    first:()=>statement.get(...args),all:()=>({results:statement.all(...args)}),run:()=>({meta:statement.run(...args)})
  };};
  const errors=[],contexts=[];
  async function open(player,signedOut=false){
    const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,userAgent:"Mozilla/5.0 PiBrowser"});
    contexts.push(ctx);
    const page=await ctx.newPage();
    await page.addInitScript(({player,signedOut})=>{
      if(!sessionStorage.getItem('fixturePlayer')){
        sessionStorage.setItem('fixturePlayer',player);
        if(signedOut)sessionStorage.setItem('fixtureSignedOut','1');
      }
      localStorage.setItem('clipi.language.v2','en');
      Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
    },{player,signedOut});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url()),file=url.pathname;
      if(!['arena.local','clipi-mainnet.liddawiw.workers.dev'].includes(url.hostname))return route.abort();
      if(files.has(file))return route.fulfill({contentType:file.endsWith('.css')?'text/css':'application/javascript',body:files.get(file)});
      if(file==='/room')return route.fulfill({contentType:'text/html',body:await readFile(path.join(root,'index.html'))});
      if(file.startsWith('/game-art/'))return route.fulfill({contentType:'image/jpeg',body:await readFile(path.join(root,'assets/arena',path.basename(file)))});
      if(file.startsWith('/shorts/starter/'))return route.fulfill({contentType:file.endsWith('.jpg')?'image/jpeg':'video/mp4',body:await readFile(path.join(root,'assets/shorts',path.basename(file)))});
      const input=route.request().postDataJSON()||{};
      if(file==='/account-number'&&input.op?.startsWith('table')&&input.op!=='tableCosmetics'){
        const response=await profileTables(q,player,input,(json,status=200)=>({json,status}));
        return route.fulfill(response);
      }
      const fixtures={tableCosmetics:{catalog:[],owned:[]},roomInviteInbox:{invitations:[]},read:{number:'1234567'},shortList:{clips:[]},shortProfileList:{clips:[]}};
      return route.fulfill({json:file==='/active-rooms'?{rooms:[]}:fixtures[input.op]||{}});
    });
    return page;
  }
  async function games(page){
    await page.goto('https://arena.local/room?open=account');
    await page.getByRole('button',{name:/Games/}).first().click();
    const tiles=page.getByTestId('game-folder').getByRole('button');
    await tiles.first().waitFor();
    assert.equal(await tiles.count(),3);
    const bounds=await tiles.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
    assert.ok(bounds.every(box=>Math.abs(box.y-bounds[0].y)<1 && box.height<120));
    assert.equal(await tiles.nth(0).locator('svg').count(),1);
    assert.equal(await tiles.nth(2).locator('svg').count(),1);
    await tiles.nth(1).locator('img').evaluate(img=>img.decode());
  }
  const button=(p,name)=>p.getByRole('button',{name,exact:true});
  async function login(p){
    await p.getByRole('checkbox').click();
    await button(p,'Sign in with PI').click();
  }
  try{
    const host=await open('Host',true);
    await host.goto('https://arena.local/room');await login(host);
    await host.locator('.clipi-welcome img').waitFor();
    assert.equal(await host.locator('video').count(),0);
    await host.locator('.clipi-dock').waitFor();
    for(const [kind,label,count] of [['ludo','Ludo',2],['jackaroo','Jackaroo',4],['pool','Billiards',2]]){
      await games(host);await button(host,label).click();
      await button(host,'Play with a friend').click();
      await button(host,'Share table link').click();
      const url=await host.getByRole('textbox',{name:'Table link'}).inputValue();
      assert.equal(new URL(url).searchParams.get('game'),kind);
      const guests=[];
      for(let i=1;i<count;i++){
        const guest=await open(kind+i,true);guests.push(guest);
        await guest.goto(url);await login(guest);
        await button(guest,'Join this table').click();
        await guest.getByText('Host',{exact:false}).last().waitFor();
      }
      await button(host,'Start round').click();
      const gameState=()=>JSON.parse(db.prepare("SELECT data FROM game_tables WHERE kind=? AND phase='playing'").get(kind).data).game;
      for(const page of [host,...guests])await page.getByText(/60s|59s|Turn time/).first().waitFor();
      if(kind==='ludo'){
        const roll=button(host,'Roll the dice');
        assert.equal(await roll.locator('svg').count(),1);
        assert.equal(await button(guests[0],'Roll the dice').count(),0);
        await roll.locator('svg').click();
      }
      if(kind==='pool')await host.getByRole('button',{name:/Shoot|Strike/}).first().click();
      if(kind==='jackaroo'){
        const card=host.getByRole('button',{name:/Card /i,disabled:false}).first();await card.click();
        const action=host.getByRole('button',{name:/piece|pawn|pass/i,disabled:false}).first();await action.click();
      }
      await guests[0].waitForFunction(kind=>{
        const text=document.body.innerText;
        return kind==='ludo'?/Dice result/i.test(text):kind==='jackaroo'?/Last card/i.test(text):/Foul|pocket|turn passed|Turn changed/i.test(text);
      },kind);
      assert.ok(gameState().note);
      await guests[0].reload();
      await guests[0].getByText(/Turn time|\d+s/).first().waitFor();
      console.log('PASS signed-in private link, synchronized move and reconnect:',kind);
    }
    for(const [kind,label,count] of [['ludo','Ludo',2],['jackaroo','Jackaroo',4],['pool','Billiards',2]]){
      const rivals=await Promise.all(Array.from({length:count},(_,i)=>open(kind+'-world-'+i)));
      await Promise.all(rivals.map(async page=>{await games(page);await button(page,label).click();}));
      await button(rivals[0],'Play worldwide').click();
      await rivals[0].getByText(/Waiting for online players/).first().waitFor();
      // Simulate the server expiring the seat during a mobile connection interruption.
      db.prepare("DELETE FROM game_tables WHERE kind=? AND phase='lobby'").run(kind);
      await Promise.all(rivals.slice(1).map(page=>button(page,'Play worldwide').click()));
      for(const page of rivals)await page.getByText(/Turn time/).first().waitFor();
      const worldwide=await profileTables(q,kind+'-world-0',{op:'tableList',kind},v=>v);
      assert.equal(worldwide.table.quick,true);
      assert.equal(worldwide.table.players.length,count);
      console.log('PASS worldwide search recovers and starts across mobile browsers:',kind);
    }
    assert.deepEqual(errors,[]);
  }finally{await Promise.all(contexts.map(c=>c.close()));db.close();}
}
