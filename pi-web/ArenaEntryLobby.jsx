import React from 'react';
import {ui,isRTL} from './interface-language.mjs';
import badge from './assets/arena/arena-game-tile.webp';
import './arena-menu.css';
export default function ArenaEntryLobby({rooms,activeRoom,hostBlocked,roomError,onEnter,onResume,onCreate,onStandalone}){
 return <section className="arena-entry" dir={isRTL()?'rtl':'ltr'} data-testid="arena-entry-lobby">
   <div className="arena-entry-hero"><img src={badge} alt="" aria-hidden="true"/><div><small>CLIPI ARENA · LIVE</small><h1>{ui('ساحة كليبي')}</h1><p>{ui('العب داخل غرفة بث حقيقية مع لاعبين آخرين، أو شاهد الجولة.')}</p></div></div>
   <div className="arena-entry-facts"><span><b>20</b>{ui('لاعبًا')}</span><span><b>8:00</b>{ui('المدة القصوى')}</span><span><b>LIVE</b>{ui('بث صوتي أو مرئي')}</span></div>
   {hostBlocked?<p className="arena-entry-notice" role="status">{ui('أنهِ بثك الحالي قبل فتح بث آخر أو الانضمام إلى غرفة أخرى.')}</p>:null}
   {activeRoom&&<button className="arena-entry-primary" type="button" data-testid="arena-resume-room" onClick={onResume}>🎮 {ui('العودة إلى الساحة في غرفتك الحالية')}</button>}
   <button className="arena-entry-primary" type="button" data-testid="arena-public-open" onClick={onStandalone}>🎮 {ui('العب عبر الإنترنت دون فتح بث')}</button>
   <h2>{ui('اختر غرفة بث للانضمام إلى الساحة')}</h2>
   {roomError?<p className="arena-entry-notice" role="status">{roomError}</p>:null}
   {!rooms.length?<p className="arena-entry-empty">{ui('لا توجد غرف باي مؤهلة متاحة الآن. يمكنك فتح بثك الخاص أو العودة لاحقًا.')}</p>:
   <div className="arena-entry-rooms">{rooms.map(room=><button type="button" className="arena-entry-room" data-testid={'arena-join-room-'+room.id} key={room.id} disabled={hostBlocked} onClick={()=>onEnter(room)}>
    <span className="arena-entry-mode">{room.type==='video'?'📹':'🎙'}</span><span><b>{room.name||room.ownerName||ui('الغرفة')}</b><small>{room.type==='video'?ui('بث مباشر'):ui('غرفة صوتية')}{room.ownerName?' · '+room.ownerName:''}</small></span><span className="arena-entry-join">{ui('انضم')}</span>
   </button>)}</div>}
   <button type="button" className="arena-entry-primary" disabled={hostBlocked} data-testid="arena-create-broadcast" onClick={onCreate}>{ui('افتح بثك للعب في الساحة')}</button>
   <p className="arena-entry-note">{ui('لن يبدأ البث أو الميكروفون أو الكاميرا إلا من خلال إعدادات فتح الغرفة المعتادة. المضيف هو الذي يفتح جولة الساحة.')}</p>
   <p className="arena-entry-note"><a href="/game-art/arena-model-credits.txt">{ui('مصادر النماذج ثلاثية الأبعاد')}</a></p>
 </section>;
}
