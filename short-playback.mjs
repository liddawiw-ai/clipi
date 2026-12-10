// Exactly one foreground video surface can hand playback to a clip.
let foreground=null;

export function stopShortPlayback(){
  const previous=foreground;
  foreground=null;
  previous?.sync();
}

export function createShortPlayback(){
  let selected=null,playing=null;
  const players=new Map();
  const session={
    focus(){
      if(foreground===session)return;
      stopShortPlayback();
      foreground=session;
      session.sync();
    },
    blur(){if(foreground===session)stopShortPlayback();},
    select(id){selected=id;session.sync();},
    isSelected(id){return foreground===session&&selected===id;},
    owns(player){return foreground===session&&playing===player;},
    attach(id,player){
      players.set(id,player);
      session.sync();
      return ()=>{
        if(players.get(id)===player){players.delete(id);session.sync();}
      };
    },
    sync(){
      const next=foreground===session?players.get(selected)??null:null;
      if(next===playing)return;
      const previous=playing;
      playing=null;
      previous?.stop();
      playing=next;
      next?.start();
    }
  };
  return session;
}

// The native player in these Android builds can report ready before a useful
// amount of video has arrived. Keep the wait bounded once frames are available.
export function shortBufferReady({buffered, position, duration, waited, target}) {
  const ahead = buffered - position;
  if (!Number.isFinite(ahead) || ahead <= 0) return false;
  const remaining = Number.isFinite(duration) && duration > 0 ? duration - position : Infinity;
  if (ahead >= target || (remaining > 0 && ahead >= remaining - 0.05)) return true;
  return waited >= 4500 && ahead >= 0.65;
}

// Start sooner when the open connection is delivering video ahead of real time.
export function shortBufferTarget({resuming, measuredRate}) {
  if (resuming) return 2.5;
  return measuredRate >= 1.8 ? 0.8 : 1.75;
}
