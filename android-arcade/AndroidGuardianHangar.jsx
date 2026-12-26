// No wallet, purchases, Pi SDK, prices or paid entitlements on Android.
import {defaultAircraft} from './source/sky-guardian-catalog.mjs';
import {ui} from './source/interface-language.mjs';
import React from 'react';
export function useGuardianHangar(){return {selected:defaultAircraft,owned:[defaultAircraft],enabled:false,loading:false}}
export default function GuardianHangar({onBack}){
 return <section className="clipi-sky-dialog clipi-hangar"><h1>{ui('حظيرة الطائرات')}</h1><p>{ui('مجاني')}</p><button type="button" className="clipi-sky-primary" onClick={onBack}>{ui('العودة')}</button></section>
}
