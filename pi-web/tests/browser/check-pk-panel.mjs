import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

export async function checkPkPanel(browser){
 const dir=fileURLToPath(new URL('../../',import.meta.url));
 const bundle=await build({absWorkingDir:dir,write:false,bundle:true,outfile:'pk.js',
  loader:{'.js':'jsx','.mp3':'dataurl','.jpg':'dataurl','.png':'dataurl','.gif':'dataurl'},
  alias:{'react-native':'react-native-web'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},
  stdin:{resolveDir:dir,loader:'jsx',contents:`
   import React,{useState} from 'react';
   import {createRoot} from 'react-dom/client';
   import {setInterfaceLanguage} from './interface-language.mjs';
   import PkChallenges from './PkChallenges';
   setInterfaceLanguage('ar');
   function Room(){
    const [count,setCount]=useState(0);
    window.roomCount=setCount;
    return <PkChallenges uid="self" count={count} act={async(op,input)=>{
     const result=await window.requestPk(op,input);setCount(result.incoming.length);return result;
    }}/>;
   }createRoot(document.querySelector('main')).render(<Room/>);`}});

 const page=await browser.newPage({viewport:{width:360,height:640}});
 const calls=[],hosts=[{uid:'sam',room:'r1',name:'Sam',friend:1,avatar:'🌹'},{uid:'ali',room:'r2',name:'Ali',number:'7654321'}];
 let incoming=[],challenge=null,hold=false,release;
 await page.exposeFunction('requestPk',async(op,input)=>{
  calls.push(op);assert.equal(input.series,true);
  if(op==='pkList'&&hold){
   hold=false;const snapshot={hosts,incoming:[],challenge:null,serverTime:1000};
   return new Promise(resolve=>{release=()=>resolve(snapshot)});
  }
  if(op==='pkInvite'){assert.equal(input.targetRoom,'r2');challenge={id:'r',state:'pending',fromUid:'self',expires:1060};}
  if(op==='pkReject')incoming=incoming.filter(p=>p.id!==input.id);
  if(op==='pkAccept'){assert.equal(input.id,'3');incoming=[];challenge={id:'3',state:'active',fromUid:'p3',expires:1300};}
  if(op==='pkEnd')challenge=null;
  return {hosts,incoming,challenge,serverTime:1000};
 });
 try{
  await page.setContent('<html dir="rtl"><main style="position:fixed;right:12px;bottom:12px"></main></html>');
  await page.addStyleTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.css')).text});
  await page.addScriptTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.js')).text});
  const button=page.getByRole('button',{name:'PK',exact:true}),dialog=page.getByRole('dialog');
  await button.click();
  await dialog.getByRole('button',{name:/Sam/}).waitFor();
  await dialog.getByText('Ali').waitFor();
  await dialog.getByRole('button',{name:'الأصدقاء المتاحون'}).click();
  assert.equal(await dialog.getByText('Ali').count(),0);
  await dialog.getByRole('button',{name:'الأصدقاء المتاحون'}).click();
  const a=await button.boundingBox(),b=await dialog.boundingBox();
  assert.ok(b.x>=0&&b.x+b.width<=360&&Math.abs(a.y-b.y-b.height)<=10);
  assert.equal(await dialog.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
  await dialog.getByRole('button',{name:'بحث',exact:true}).click();
  await dialog.getByRole('searchbox').fill('٧٦٥٤٣٢١');
  await dialog.getByText('Ali').waitFor();
  assert.equal(await dialog.getByText('Sam').count(),0);
  hold=true;
  for(let i=0;i<70&&!release;i++)await page.waitForTimeout(100);
  assert.ok(release);
  await dialog.getByRole('button',{name:'Ali',number:'7654321'}).click();
  await dialog.getByText(/بانتظار قبول الدعوة/).waitFor();
  release();
  await dialog.getByRole('button',{name:'إنهاء'}).click();
  await dialog.getByRole('button',{name:'بحث',exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'detached'});
  incoming=[1,2,3].map(id=>({id:String(id),fromUid:'p'+id,name:'Caller '+id,avatar:'🌿'}));
  await page.evaluate(()=>window.roomCount(3));await page.getByRole('status').filter({hasText:'3'}).waitFor();
  assert.equal(await dialog.count(),0);
  await button.click();
  const row=name=>dialog.locator('.pk-person').filter({hasText:name});
  await row('Caller 1').getByText('رفض').click();
  await page.getByRole('status').filter({hasText:'2'}).waitFor();
  await row('Caller 3').getByText('قبول').click();
  await dialog.waitFor({state:'detached'});assert.equal(await page.getByRole('status').count(),0);
  await button.click();await dialog.getByText('إنهاء').click();
  await dialog.getByRole('button',{name:'بحث',exact:true}).waitFor();
  assert.equal(calls.filter(op=>op==='pkInvite').length,1);
  console.log('PASS anchored Pi PK chooser, manual search, friend identity, badge, reject one, select and accept, and end the round');
 }finally{await page.close()}
}
