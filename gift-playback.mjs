export function configureGiftPlayer(player,muted){
  player.audioMixingMode='mixWithOthers';
  player.volume=1;player.muted=Boolean(muted);player.play();
}
export function watchGiftPlayer(player,{onUnavailable=()=>{},onDone=()=>{}}={}){
  let active=true,ended=false,retried=false;
  const finish=()=>{if(active&&!ended){ended=true;onDone();}};
  const status=({status})=>{
    if(!active||ended)return;
    if(status==='error'){ended=true;onUnavailable();return;}
    if(status==='readyToPlay'&&!retried&&!player.playing&&player.currentTime<.05){retried=true;player.play();}
  };
  const end=player.addListener('playToEnd',finish);
  const ready=player.addListener('statusChange',status);
  status(player);
  return ()=>{active=false;end.remove();ready.remove();player.pause();};
}
