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
          <div className="clipi-audio-game-flow">
            <header data-testid="room-mic-stage">Room microphone</header>
            {enabled&&<div data-testid="room-game-panel" data-game-kind={kind} className={game?.winner!=null?undefined:'clipi-audio-game-panel'}>
              <AudioRoomGame key={kind} table={{kind,players,game,rev,owned:[],looks:[]}} uid={'p'+viewer}
                owner="p0" people={people} act={act} renderSeat={(person)=><button onClick={()=>{window.lastMic=person.uid}}>{person.name}</button>}/>
            </div>}
            <aside>Comments</aside>
          </div>
          <footer><input aria-label="Room comment"/><button type="button">Gifts</button>
          <button type="button" onClick={()=>setEnabled(false)}>Normal room</button></footer>
        </main>;
      }
      createRoot(document.querySelector('#app')).render(<Fixture/>);
    `},
  });
  const page=await browser.newPage({viewport:{width:360,height:640}});
  try{
    await page.setContent('<style>body{margin:0}.fixture{height:100dvh;display:flex;flex-direction:column}.fixture header,.fixture aside,.fixture footer{box-sizing:border-box;padding:8px;min-height:40px;flex-shrink:0}</style><div id="app"></div>');
    await page.addStyleTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.css')).text});
    await page.addScriptTag({content:bundle.outputFiles.find(f=>f.path.endsWith('.js')).text});
    async function fitsRoom(kind){
      const surface=page.getByTestId(kind+'-board-surface');
      await page.waitForFunction(kind=>{
        const board=document.querySelector('[data-testid="'+kind+'-board-surface"]')?.getBoundingClientRect();
        return board?.width>=125&&board.height>=90;
      },kind);
      const [board,panel]=await Promise.all([surface.boundingBox(),page.getByTestId('room-game-panel').boundingBox()]);
      assert.ok(board.x>=panel.x-1&&board.x+board.width<=panel.x+panel.width+1,kind+' fits the room width');
      assert.ok(board.y>=panel.y-1&&board.y+board.height<=panel.y+panel.height+1,kind+' fits the game panel height');
      await surface.scrollIntoViewIfNeeded();
      assert.equal(await surface.evaluate(element=>{
        const viewport=element.closest('.clipi-audio-game-flow').getBoundingClientRect();
        const board=element.getBoundingClientRect();
        return board.top>=viewport.top-1&&board.bottom<=viewport.bottom+1;
      }),true,kind+' can be viewed whole inside the room');
    }
    const table=page.getByTestId('room-ludo-table');
    await table.waitFor();
    await fitsRoom('ludo');
    assert.equal(await table.locator('[data-seat=bottom]').getAttribute('data-player'),'p0');
    assert.equal(await table.locator('[data-seat=top]').getAttribute('data-player'),'p1');
    assert.equal(await table.locator('[data-turn]').count(),0);
    await page.getByRole('button',{name:'ابدأ الجولة',exact:true}).click();
    await page.getByRole('button',{name:'ارمِ النرد',exact:true}).click();
    await page.waitForFunction(()=>window.lastMove==='roll');
    const legal=table.locator('button[aria-label]').first();
    await legal.click();
    await page.waitForFunction(()=>window.lastMove==='move');
    await page.setViewportSize({width:320,height:475});
    await fitsRoom('ludo');
    assert.equal(await page.locator('.clipi-audio-game-flow').evaluate(e=>e.scrollHeight>e.clientHeight),true);
    await page.setViewportSize({width:360,height:640});
    await page.evaluate(()=>window.configure(4,1));
    await table.locator('[data-seat=bottom][data-player=p1]').waitFor();
    for(const [position,id] of [['left','p2'],['top','p3'],['right','p0']])
      assert.equal(await table.locator('[data-seat='+position+']').getAttribute('data-player'),id);
    await table.getByRole('button',{name:'Player 2',exact:true}).click();
    assert.equal(await page.evaluate(()=>window.lastMic),'p2');
    const board=await table.boundingBox(),chat=await page.locator('aside').boundingBox();
    assert.ok(board.height>160&&board.y+board.height<=chat.y+1);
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
    await fitsRoom('jackaroo');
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
    await fitsRoom('pool');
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
