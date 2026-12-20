import {createAudioPlayer} from 'expo-audio';
const sounds={
  dice:require('./assets/game-sounds/dice.wav'),
  card:require('./assets/game-sounds/card.wav'),
  piece:require('./assets/game-sounds/piece.wav'),
  capture:require('./assets/game-sounds/capture.wav'),
  shot:require('./assets/game-sounds/shot.wav'),
  collision:require('./assets/game-sounds/collision.wav'),
  pocket:require('./assets/game-sounds/pocket.wav'),
  turn:require('./assets/game-sounds/turn.wav'),
  win:require('./assets/game-sounds/win.wav'),
  perk:require('./assets/game-sounds/perk.wav'),
};
let enabled=true;
export const soundEnabled=()=>enabled;
export function setGameSound(on){enabled=!!on;}
export function gameSound(kind,strength=1){
  if(!enabled||!sounds[kind])return;
  const player=createAudioPlayer(sounds[kind]);player.volume=Math.max(.1,Math.min(.55,strength*.45));
  try{player.play();}finally{setTimeout(()=>player.remove(),1200);}
}
