import {useEffect,useRef} from 'react';
import {effectsContext} from './effect-audio.mjs';
import {startGiftAudio} from './gift-playback.mjs';

export default function GiftAudio({source,startedAt,volume=1,onUnavailable,onAudible,onBlocked}){
  const callbacks=useRef({onUnavailable,onAudible,onBlocked});
  callbacks.current={onUnavailable,onAudible,onBlocked};
  useEffect(()=>startGiftAudio({source,startedAt,volume,context:effectsContext,
    onUnavailable:()=>callbacks.current.onUnavailable?.(),onAudible:()=>callbacks.current.onAudible?.(),onBlocked:()=>callbacks.current.onBlocked?.()
  }),[source,startedAt,volume]);
  return null;
}
