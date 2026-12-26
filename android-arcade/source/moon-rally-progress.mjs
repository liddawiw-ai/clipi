import {TRACKS} from './moon-rally.mjs';

// Progress is a 1-based next uncompleted course. TRACKS.length+1 means
// every existing course is complete, not a fourth (nonexistent) course.
export function rallyNextCourse(nextStage){
  return Math.max(0,Math.min(TRACKS.length-1,(Number.isInteger(nextStage)?nextStage:1)-1));
}
export function rallyClearedStage(race,nextStage){
  const course=Number.isInteger(race?.trackId)?TRACKS[race.trackId]:null;
  const stage=race?.trackId+1;
  // Free play, old-course replays and friend challenges remain available.
  // Only a completed *current* course advances the ordered campaign.
  return course&&race.finished===true&&race.timedOut!==true&&race.distance===course.length&&
    Number.isInteger(nextStage)&&stage===nextStage?stage:null;
}
export function rallyAccountKey(prefix,uid){
  // These local ghost records and preferences must not leak between Pi
  // accounts on a shared device. Leave old, unattributed keys untouched.
  return typeof uid==='string'&&uid.startsWith('android:')&&uid.length>8
    ?prefix+'.account.'+encodeURIComponent(uid):null;
}
