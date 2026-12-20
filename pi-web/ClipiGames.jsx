import React,{Suspense,useState} from 'react';
import './clipi-games.css';

const skyGuardian=React.lazy(()=>import('./ClipiSkyGuardian'));
const games=[
  {
    id:'sky-guardian',
    name:'حارس سماء كليبي',
    englishName:'Clipi Sky Guardian',
    description:'لعبة إطلاق ممتعة، أكمل المراحل وواجه الزعيم',
    image:'/game-art/sky-guardian.svg',
    recommended:true,
    Component:skyGuardian,
  },
];

export default function ClipiGames({userName,onBack}){
  const [selected,setSelected]=useState(null);
  const game=games.find(item=>item.id===selected);
  if(game){
    const Game=game.Component;
    return <Suspense fallback={<main className="clipi-games-loading" dir="rtl">جارٍ تحميل اللعبة…</main>}>
      <Game userName={userName} onExit={()=>setSelected(null)}/>
    </Suspense>;
  }
  return <main className="clipi-games" dir="rtl">
    <header className="clipi-games-heading">
      <button className="clipi-games-back" type="button" onClick={onBack}>‹ العودة للرئيسية</button>
      <div>
        <p className="clipi-games-eyebrow">CLIPI · PLAY</p>
        <h1>قسم الألعاب</h1>
        <p className="clipi-games-intro">استراحة صغيرة، متعة كبيرة.</p>
      </div>
    </header>
    <section className="clipi-games-grid" aria-label="الألعاب المتاحة">
      {games.map(item=><article className="clipi-game-card" key={item.id}>
        <div className="clipi-game-art">
          <img src={item.image} alt="" loading="lazy" decoding="async"/>
          {item.recommended&&<span className="clipi-game-recommended">⭐ موصى به</span>}
        </div>
        <div className="clipi-game-content">
          <p className="clipi-games-eyebrow">{item.englishName}</p>
          <h2>{item.name}</h2>
          <p>{item.description}</p>
          <button type="button" className="clipi-game-start" onClick={()=>setSelected(item.id)}>ابدأ اللعب</button>
        </div>
      </article>)}
    </section>
  </main>;
}
