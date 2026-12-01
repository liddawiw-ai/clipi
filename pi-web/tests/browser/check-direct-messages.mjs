import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {directMessageSchema,directMessages} from '../../../worker/direct-messages.mjs';

export async function checkDirectMessages(browser){
  const dir=fileURLToPath(new URL('../../',import.meta.url));
  const bundle=await build({absWorkingDir:dir,write:false,bundle:true,minify:true,outfile:'direct.js',
    loader:{'.js':'jsx','.png':'dataurl','.jpg':'dataurl','.gif':'dataurl'},
    alias:{'react-native':'react-native-web'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},
    stdin:{resolveDir:dir,loader:'jsx',contents:`
      import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
      import DirectMessages from './DirectMessages';
      import {AccountHub} from './ClipiHub';
      import {accountLabels} from './AccountLabels';
      import {setInterfaceLanguage} from './interface-language.mjs';
      setInterfaceLanguage('ar');
      const uid=new URLSearchParams(location.search).get('uid');
      const owner=uid==='a'?'b':'a',name=owner==='a'?'Ali':'Rania';
      const request=async(path,body)=>{
        const value=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-Test-Account':uid},body:JSON.stringify(body)});
        const data=await value.json();if(!value.ok)throw Object.assign(Error(data.error),{status:value.status});return data;
      };
      function Fixture(){
        const [list,onList]=useState(null),[messages,setMessages]=useState(false),[peer,setPeer]=useState(null);
        const open=person=>{setPeer(person||null);setMessages(true)};
        if(messages)return <DirectMessages uid={uid} key={peer?.uid||'inbox'} peer={peer} onSelect={setPeer}
           request={request} onBack={()=>{if(peer)setPeer(null);else setMessages(false)}}/>;
        return <><button type="button" onClick={()=>open()}>Inbox</button>
          <AccountHub name={name} copy={accountLabels.ar} socialProfile={{request,owner:uid==='b'?uid:owner,viewer:uid,
           locale:'ar',list,onList,onFollowChange:()=>{},onPerson:()=>{},blocked:[],onMessages:open}}/></>;
      }createRoot(document.querySelector('#app')).render(<Fixture/>);`},
  });
  const db=new DatabaseSync(':memory:');
  db.exec("CREATE TABLE short_follow(viewer,owner,PRIMARY KEY(viewer,owner));CREATE TABLE short_profile(uid,name,avatar);INSERT INTO short_follow VALUES('a','b'),('b','a');INSERT INTO short_profile VALUES('a','Ali',''),('b','Rania','');");
  for(const sql of directMessageSchema)db.exec(sql);
  const q=(sql,...args)=>{const stmt=db.prepare(sql);return {
    first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args)
  }};
  async function open(uid){
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('https://direct.local/**',async route=>{
      if(route.request().method()==='GET')return route.fulfill({contentType:'text/html',body:'<div id="app"></div>'});
      const input=route.request().postDataJSON();
      const viewer=route.request().headers()['x-test-account'];
      if(input.op==='shortProfileSocial')return route.fulfill({json:{friendship:'friends',friends:1,following:true,followingCount:1,followers:1}});
      if(input.op==='shortProfilePeople')return route.fulfill({json:{people:[{uid:'a',name:'Ali'}],next:null}});
      if(!input.op.startsWith('dm'))return route.fulfill({json:{}});
      const response=await directMessages(q,viewer,input,(data,status=200)=>({json:data,status}));
      return route.fulfill(response);
    });
    await page.goto('https://direct.local/?uid='+uid);
    await page.addStyleTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.css')).text});
    await page.addScriptTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.js')).text});
    return page;
  }
  const alice=await open('a'),bob=await open('b');
  try{
    await alice.getByRole('button',{name:'الرسائل',exact:true}).click();
    await bob.getByRole('button',{name:'أصدقاء 1',exact:true}).click();
    await bob.getByRole('button',{name:'الرسائل · Ali',exact:true}).click();
    await bob.locator('.clipi-direct header').getByText('Ali').waitFor();
    const send=async(page,body)=>{
      await page.getByRole('textbox',{name:'اكتب رسالة',exact:true}).fill(body);
      await page.getByRole('button',{name:'إرسال',exact:true}).click();
    };
    await send(alice,'مرحبا من علي');
    await bob.locator('.direct-peer').getByText('مرحبا من علي').waitFor();
    await send(bob,'أهلًا يا علي');
    await alice.locator('.direct-peer').getByText('أهلًا يا علي').waitFor();
    await bob.getByRole('button',{name:'رجوع',exact:true}).click();
    await bob.getByRole('button',{name:/Ali/}).waitFor();
    await bob.getByRole('button',{name:/Ali/}).click();
    await bob.locator('.direct-mine').getByText('أهلًا يا علي').waitFor();
    assert.equal(await q('SELECT COUNT(*) as n FROM direct_message').first().n,2);
    console.log('PASS two browser accounts opened private messaging from profile and friends, exchanged messages, and reopened the thread from inbox');
  }finally{await Promise.all([alice.close(),bob.close()]);db.close()}
}
