import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

export async function checkRoomGames(browser){
  const dir=fileURLToPath(new URL('../../',import.meta.url));
  const bundle=await build({absWorkingDir:dir,write:false,bundle:true,minify:true,outfile:'room-games.js',
    loader:{'.js':'jsx','.jpg':'dataurl','.png':'dataurl','.gif':'dataurl','.mp3':'dataurl'},
    alias:{'react-native':'react-native-web'},define:{global:'globalThis',__DEV__:'false','process.env.NODE_ENV':'"production"'},
    stdin:{resolveDir:dir,loader:'jsx',contents:`
      import React,{useState} from 'react';
      import {createRoot} from 'react-dom/client';
      import AudioRoomGame from './AudioRoomGame';
      import {match,move} from './TableRules.mjs';
      import {setInterfaceLanguage} from './interface-language.mjs';
      setInterfaceLanguage('ar');
      const people=Array.from({length:5},(_,i)=>({uid:'p'+i,name:'Player '+i,seat:i}));
      function Fixture(){
        const [kind,setKind]=useState('ludo'),[count,setCount]=useState(2),[viewer,setViewer]=useState(0),[enabled,setEnabled]=useState(true);
        const [game,setGame]=useState(null),[rev,setRev]=useState(1);
        const players=people.slice(0,count).map(p=>p.uid);
        window.configure=(n,v,k='ludo')=>{setCount(n);setViewer(v);setKind(k);setGame(null)};
        window.finish=()=>setGame(old=>({...old,winner:0}));
        const act=async(op,data)=>{
          if(op==='audioStart')setGame(match(kind,count,()=>.36,{partnerExchange:true}));
          if(op==='audioMove'){setGame(old=>move(old,data.action,()=>.95));window.lastMove=data.action.type;}
          setRev(old=>old+1);
        };
        return <main className="fixture">
          <header>Room microphone</header>
          {enabled&&<AudioRoomGame key={kind} table={{kind,players,game,rev,owned:[],looks:[]}} uid={'p'+viewer}
            owner="p0" people={people} act={act} renderSeat={(person)=><button onClick={()=>{window.lastMic=person.uid}}>{person.name}</button>}/>}
          <aside>Comments</aside><footer><input aria-label="Room comment"/><button type="button">Gifts</button>
          <button type="button" onClick={()=>setEnabled(false)}>Normal room</button></footer>
        </main>;
      }
      createRoot(document.querySelector('#app')).render(<Fixture/>);
    `},
  });
  const page=await browser.newPage({viewport:{width:360,height:640}});
  try{
    await page.setContent('<style>body{margin:0}.fixture{height:100dvh;display:flex;flex-direction:column}.fixture>header,.fixture>aside,.fixture>footer{padding:10px;min-height:34px}</style><div id="app"></div>');
    await page.addStyleTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.css')).text});
    await page.addScriptTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.js')).text});
    const table=page.getByTestId('room-ludo-table');
    await table.waitFor();
    assert.equal(await table.locator('[data-seat=bottom]').getAttribute('data-player'),'p0');
    assert.equal(await table.locator('[data-seat=top]').getAttribute('data-player'),'p1');
    assert.equal(await table.locator('[data-turn]').count(),0);
    await page.getByRole('button',{name:'ابدأ الجولة',exact:true}).click();
    await page.getByRole('button',{name:'ارمِ النرد',exact:true}).click();
    await page.waitForFunction(()=>window.lastMove==='roll');
    const legal=table.locator('button[aria-label]').first();
    await legal.click();
    await page.waitForFunction(()=>window.lastMove==='move');
    await page.evaluate(()=>window.configure(4,1));
    await table.locator('[data-seat=bottom][data-player=p1]').waitFor();
    for(const [position,id] of [['left','p2'],['top','p3'],['right','p0']])
      assert.equal(await table.locator('[data-seat='+position+']').getAttribute('data-player'),id);
    await table.getByRole('button',{name:'Player 2',exact:true}).click();
    assert.equal(await page.evaluate(()=>window.lastMic),'p2');
    const board=await table.boundingBox(),chat=await page.locator('aside').boundingBox();
    assert.ok(board.height>160&&board.y+board.height<=chat.y);
    await page.getByRole('textbox',{name:'Room comment'}).fill('مرحبا');
    await page.getByRole('button',{name:'Gifts'}).click();
    await page.evaluate(()=>window.configure(4,0));
    await page.getByRole('button',{name:'ابدأ الجولة',exact:true}).click();
    await table.locator('[data-turn=true][data-player=p0]').waitFor();
    await page.evaluate(()=>window.finish());
    await table.waitFor({state:'detached'});
    await page.getByText(/فاز.*Player 0/).waitFor();
    await page.evaluate(()=>window.configure(4,0,'jackaroo'));
    const jack=page.getByTestId('room-jackaroo-table');
    await jack.waitFor();
    for(const [position,id] of [['bottom','p0'],['left','p1'],['top','p2'],['right','p3']])
      assert.equal(await jack.locator('[data-seat='+position+']').getAttribute('data-player'),id);
    await page.getByRole('button',{name:'ابدأ الجولة',exact:true}).click();
    await jack.locator('[data-turn=true][data-player=p0]').waitFor();
    const card=page.getByText('اختر ورقة تمرّرها إلى شريكك',{exact:true}).locator('xpath=following-sibling::div[1]').getByRole('button').first();
    await card.click();
    await page.waitForFunction(()=>window.lastMove==='exchange');
    await jack.locator('[data-turn=true][data-player=p1]').waitFor();
    await page.evaluate(()=>window.finish());
    await page.getByText(/فاز.*Player 0.*Player 2/).waitFor();
    await page.setViewportSize({width:320,height:600});
    await page.evaluate(()=>window.configure(2,0,'pool'));
    const pool=page.getByTestId('room-pool-table');
    await pool.waitFor();
    assert.equal(await pool.locator('[data-seat=bottom]').getAttribute('data-player'),'p0');
    assert.equal(await pool.locator('[data-seat=top]').getAttribute('data-player'),'p1');
    assert.equal(await pool.locator('[data-seat]').count(),2);
    await page.getByRole('button',{name:'ابدأ الجولة',exact:true}).click();
    await pool.locator('[data-turn=true][data-player=p0]').waitFor();
    await pool.getByRole('button',{name:'اضرب',exact:true}).click();
    await page.waitForFunction(()=>window.lastMove==='shot');
    await pool.getByRole('button',{name:'إعادة مشاهدة الضربة'}).waitFor();
    await page.evaluate(()=>window.finish());
    await pool.waitFor({state:'detached'});
    await page.getByRole('button',{name:'Normal room'}).click();
    assert.equal(await page.getByText('Room microphone').count(),1);
    console.log('PASS embedded Ludo move, Jackaroo partner and card exchange, billiards shot and replay, with rotating microphones and room controls');
  }finally{await page.close()}
}
