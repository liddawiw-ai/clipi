import React,{Suspense,useState} from 'react';
import './clipi-games.css';
import moonRallyArt from './assets/arena/moon-rally.jpg';

const skyGuardian=React.lazy(()=>import('./ClipiSkyGuardian'));
const moonRally=React.lazy(()=>import('./ClipiMoonRally'));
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
  {
    id:'moon-rally',
    name:'رالي وادي القمر',
    englishName:'Moon Valley Rally',
    description:'ثلاث حلبات، طرق مختصرة وقفزات، وسباق ضد تسجيل أصحابك',
    image:moonRallyArt,
    Component:moonRally,
  },
];

export default function ClipiGames({userName,onBack}){
  const [initialChallenge,setInitialChallenge]=useState(()=>new URLSearchParams(location.hash.slice(1)).get('rally'));
  const [selected,setSelected]=useState(()=>initialChallenge?'moon-rally':null);
  const game=games.find(item=>item.id===selected);
  function exitGame(){
    if(initialChallenge){
      const url=new URL(location.href);
      const hash=new URLSearchParams(url.hash.slice(1));
      hash.delete('rally');
      url.hash=hash.toString();
      history.replaceState(history.state,'',url);
      setInitialChallenge(null);
    }
    setSelected(null);
  }
  if(game){
    const Game=game.Component;
    return <Suspense fallback={<main className="clipi-games-loading" dir="rtl">جارٍ تحميل اللعبة…</main>}>
      <Game userName={userName} initialChallenge={game.id==='moon-rally'?initialChallenge:null} onExit={exitGame}/>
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
        </div>
        <div className="clipi-game-content">
          <p className="clipi-games-eyebrow">{item.englishName}</p>
          <h2>{item.name}</h2>
          {item.recommended&&<span className="clipi-game-recommended">⭐ موصى به</span>}
          <p>{item.description}</p>
          <button type="button" className="clipi-game-start" onClick={()=>setSelected(item.id)}>ابدأ اللعب</button>
        </div>
      </article>)}
    </section>
  </main>;
}
