import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

export async function checkPkPanel(browser){
  const appDir=fileURLToPath(new URL('../../',import.meta.url));
  const bundle=await build({
    absWorkingDir:appDir,write:false,bundle:true,loader:{'.js':'jsx'},
    alias:{'react-native':'react-native-web'},
    define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},
    stdin:{resolveDir:appDir,loader:'jsx',contents:`
      import React,{useEffect,useState} from 'react';
      import {createRoot} from 'react-dom/client';
      import {setInterfaceLanguage} from './interface-language.mjs';
      import PkChallenges from './PkChallenges';
      setInterfaceLanguage('ar');
      function Host(){
        const [open,setOpen]=useState(false),[room,setRoom]=useState({});
        useEffect(()=>{window.roomUpdate=setRoom},[]);
        return <><button onClick={()=>setOpen(true)}>PK menu</button>
          <PkChallenges uid={window.host} act={window.roomAction} open={open}
            onOpen={()=>setOpen(true)} onClose={()=>setOpen(false)} {...room}/></>;
      }
      createRoot(document.querySelector('main')).render(<Host/>);
    `}
  });
  const controls=page=>page.locator('[aria-modal="true"]');
  let challenge=null,failAccept=false,autoAvailable=false,round=0;
  const actions=[];
  let holdList=false,releaseList;

  async function openHost(uid){
    const page=await browser.newPage();
    await page.exposeFunction('roomAction',(op,extra)=>{
      actions.push([uid,op]);
      if(uid==='host'&&op==='pkList'&&holdList){
        holdList=false;
        const old={challenge,serverTime:1000,hosts:[]};
        return new Promise(resolve=>{releaseList=()=>resolve(old);});
      }
      if(op==='pkInvite')challenge={id:'round-'+(++round),toUid:'guest',state:'pending',expires:1060};
      if(op==='pkAuto'&&autoAvailable&&!challenge)challenge={id:'auto-'+(++round),fromUid:uid,toUid:'guest',state:'pending',expires:1060};
      if(op==='pkAccept'){
        assert.equal(extra.id,challenge.id);
        if(failAccept)throw Error('Connection failed');
        challenge={...challenge,state:'active',expires:1300};
      }
      if(op==='pkEnd')challenge=null;
      return {challenge,serverTime:1000,hosts:[{room:'room-b',name:'Guest'}]};
    });
    await page.setContent('<main></main>');
    await page.evaluate(host=>{window.host=host},uid);
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    await page.waitForFunction(()=>typeof window.roomUpdate==='function');
    return page;
  }
  const host=await openHost('host'),guest=await openHost('guest');
  try{
    for(const source of ['room','list']){
      await host.getByText('PK menu',{exact:true}).click();
      await host.getByText('دعوة PK',{exact:true}).click();
      await host.getByText(/بانتظار قبول الدعوة/).waitFor();
      await guest.evaluate(id=>window.roomUpdate({invitationId:id}),challenge.id);
      const accept=guest.getByText('قبول',{exact:true});
      await accept.waitFor();
      if(source==='room'){
        failAccept=true;await accept.click();
        await guest.getByText('Connection failed',{exact:true}).waitFor();
        failAccept=false;
      }
      await accept.click();
      await controls(guest).waitFor({state:'detached',timeout:3000});
      const snapshot={activePk:{...challenge,serverTime:1000}};
      if(source==='room')await host.evaluate(state=>window.roomUpdate(state),snapshot);
      await controls(host).waitFor({state:'detached',timeout:6500});
      assert.equal(challenge.state,'active');
      const endCount=actions.filter(([,op])=>op==='pkEnd').length;
      assert.equal(endCount,source==='room'?0:1);
      // Opening management is deliberate. Later polls for this round must leave it open.
      await guest.getByText('PK menu',{exact:true}).click();
      await guest.evaluate(state=>window.roomUpdate(state),snapshot);
      await guest.getByText('إنهاء',{exact:true}).waitFor();
      await guest.getByText('إغلاق',{exact:true}).click();
      assert.equal(challenge.state,'active');
      await host.evaluate(state=>window.roomUpdate(state),snapshot);
      await host.getByText('PK menu',{exact:true}).click();
      await host.getByText('إنهاء',{exact:true}).click();
      await host.getByText('دعوة PK',{exact:true}).waitFor();
      await host.getByText('إغلاق',{exact:true}).click();
      for(const p of [guest,host])await p.evaluate(()=>window.roomUpdate({}));
    }
    holdList=true;
    await host.getByText('PK menu',{exact:true}).click();
    await host.waitForFunction(()=>document.querySelector('[aria-modal="true"]'));
    await host.getByText('دعوة PK',{exact:true}).click({timeout:2000});
    await host.getByText(/بانتظار قبول الدعوة/).waitFor();
    assert.equal(typeof releaseList,'function');
    releaseList();
    await host.getByText('إنهاء',{exact:true}).click();
    await host.getByText('دعوة PK',{exact:true}).waitFor();
    console.log('PASS a slow host list allows an invitation and cannot overwrite its newer result');
    const search=host.getByRole('button',{name:'بحث تلقائي عن منافس'});
    const stop=host.getByRole('button',{name:'إيقاف البحث'});
    await search.click();
    await host.getByText('جارٍ البحث عن مضيف متاح…').waitFor();
    await stop.click();
    await search.waitFor();
    autoAvailable=true;
    await search.click();
    await host.getByText(/بانتظار قبول الدعوة/).waitFor();
    await stop.click();
    await search.waitFor();
    assert.equal(challenge,null);
    await search.click();
    await host.getByText(/بانتظار قبول الدعوة/).waitFor();
    await guest.evaluate(id=>window.roomUpdate({invitationId:id}),challenge.id);
    await guest.getByText('قبول',{exact:true}).click();
    await controls(guest).waitFor({state:'detached'});
    await controls(host).waitFor({state:'detached',timeout:8000});
    assert.equal(challenge.state,'active');
    console.log('PASS auto PK search, stop, cancel invitation and accept on the other host');
    console.log('PASS both hosts return to the live PK after acceptance and retain manual end controls');
  }finally{await Promise.all([guest.close(),host.close()])}
}
