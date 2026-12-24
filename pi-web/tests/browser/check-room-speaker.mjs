import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

export async function checkRoomSpeaker(browser){
  const dir=fileURLToPath(new URL('../../',import.meta.url));
  const built=await build({absWorkingDir:dir,bundle:true,write:false,outfile:'speaker.js',
    loader:{'.js':'jsx'},define:{'process.env.NODE_ENV':'"production"'},
    plugins:[{name:'sdk-gesture-fixture',setup(b){
      b.onResolve({filter:/^@livekit\/components-react$/},()=>({namespace:'audio-fixture',path:'sdk'}));
      b.onLoad({filter:/.*/,namespace:'audio-fixture'},()=>({loader:'jsx',resolveDir:dir,contents:`
        import React,{createContext,useContext,useEffect,useState,useCallback} from 'react';
        const Context=createContext();
        export function LiveKitRoom({children,token}){
          const room=React.useMemo(()=>({id:token,remoteParticipants:new Map(),on(){return this},off(){return this}}),[token]);
          return <Context.Provider value={room}>{children}</Context.Provider>
        }
        export const useRoomContext=()=>useContext(Context);
        export function useAudioPlayback(room){
          const [ready,setReady]=useState(false);
          useEffect(()=>{window.blockPlayback[room.id]=()=>setReady(false);return()=>delete window.blockPlayback[room.id]},[room]);
          const startAudio=useCallback(()=>{
            window.audioAttempts.push([room.id,window.inGesture===true]);
            if(!window.inGesture)return Promise.reject(Error('Browser requires gesture'));
            setReady(true);return Promise.resolve();
          },[room]);
          return {canPlayAudio:ready,startAudio}
        }
        export const useLocalParticipant=()=>({isMicrophoneEnabled:false});
        export const RoomAudioRenderer=({muted})=><span data-speaker-mute={String(muted)}/>;
        export const useTracks=()=>[];
        export const AudioTrack=()=>null;
        export const useDataChannel=()=>{};
        export const VideoTrack=()=>null;
        export const useConnectionState=()=>undefined,useLocalParticipantPermissions=()=>undefined,useParticipants=()=>[],isTrackReference=()=>true;
      `}));
    }}],stdin:{resolveDir:dir,loader:'jsx',contents:`
      import React from 'react';import {createRoot} from 'react-dom/client';
      import {LiveKitRoom} from './media';import {useRoomSpeakerControls} from './room-speaker-controls';
      function App(){
        const state=useRoomSpeakerControls();
        return <><button onClick={state.toggleSpeaker}>Speaker {state.speakerOff?'off':'on'}</button>
          <output>{String(state.speakerMuted)}</output>
          <LiveKitRoom token="primary" voice={window.audioRoom} mutedSources={window.audioRoom?undefined:[]} speakerMuted={state.speakerMuted} registerPlayback={state.registerPlayback}/>
          {window.pkRoom&&<LiveKitRoom token="opponent" speakerMuted={state.speakerMuted} registerPlayback={state.registerPlayback}/>}</>
      }
      createRoot(document.querySelector('main')).render(<App/>);
    `}});
  const code=built.outputFiles.find(f=>f.path.endsWith('.js')).text;
  for(const mode of ['voice','video','pk']){
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    try{
      await page.setContent('<main></main>');
      await page.evaluate(mode=>{
        window.audioRoom=mode==='voice';window.pkRoom=mode==='pk';window.blockPlayback={};window.audioAttempts=[];
        window.addEventListener('click',event=>{if(event.isTrusted){window.inGesture=true;setTimeout(()=>window.inGesture=false,0)}},true);
      },mode);
      await page.addScriptTag({content:code});
      await page.getByRole('button',{name:'Speaker off'}).waitFor();
      await page.getByRole('button',{name:'Speaker off'}).tap();
      await page.getByRole('button',{name:'Speaker on'}).waitFor();
      // Ordinary mute remains an intentional action and does not restart the mic.
      await page.getByRole('button',{name:'Speaker on'}).tap();
      await page.locator('output').getByText('true',{exact:true}).waitFor();
      await page.evaluate(()=>{for(const block of Object.values(window.blockPlayback))block();window.audioAttempts=[]});
      // Muted sessions no longer have the old global gesture listener. The
      // direct speaker tap must start them all while the gesture is still live.
      await page.getByRole('button',{name:'Speaker off'}).tap();
      await page.locator('output').getByText('false',{exact:true}).waitFor();
      await page.getByRole('button',{name:'Speaker on'}).waitFor();
      const direct=await page.evaluate(()=>window.audioAttempts.filter(([,gesture])=>gesture).map(([id])=>id));
      assert.ok(direct.includes('primary'));if(mode==='pk')assert.ok(direct.includes('opponent'));
    }finally{await page.close();}
  }
  console.log('PASS voice, video and dual PK speaker buttons unlock playback within the actual tap, including after mute');
}
