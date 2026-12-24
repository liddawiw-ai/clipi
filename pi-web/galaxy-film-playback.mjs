// The original owner film includes its own entrance, two wing poses, exit,
// then the exhaust tail. A wall-clock timeout must not cut its decoded media
// or its original audio while playback buffers on a phone.
export const galaxyWingFilmDurationMs=12011;
export const galaxyWingFilmStallMs=10000;
export function createGalaxyFilmProgressTracker(now=0){
  let last=0,lastAdvance=now;
  return (sample,clock)=>{
    const current=Number(sample.currentTime)||0;
    if(current>last+.001||current<last-.2){
      last=current;lastAdvance=clock;
    }
    if(sample.ended)return 'ended';
    const duration=Number.isFinite(sample.duration)&&sample.duration>0
      ?sample.duration:galaxyWingFilmDurationMs/1000;
    // Native ended is authoritative. This is only a guard for a lost end
    // event after actual playback reaches the last frame and audio tail.
    if(current>=duration-.025&&clock-lastAdvance>=500)return 'ended';
    if(clock-lastAdvance>=galaxyWingFilmStallMs)return 'stalled';
    return 'active';
  };
}
