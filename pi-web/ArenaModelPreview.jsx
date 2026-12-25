// True original in-game model, not an illustration, shown in the armory.
// Lazy studio renderer shares Arena's exact materials and anatomical rig.
import React,{useEffect,useRef,useState} from 'react';
import {arenaAppearance} from './arena-catalog.mjs';
export default function ArenaModelPreview({category,selection,fallback}){
  const canvas=useRef(null),settings=useRef({category,selection}),[ready,setReady]=useState(false);
  settings.current={category,selection};
  useEffect(()=>{
    let live=true,raf=0,renderer,kit,model,scene,caseMesh;
    Promise.all([import('three'),import('./arena-human-3d.mjs'),import('./arena-3d.mjs')]).then(async([T,H,A])=>{
      const assets=await A.preloadArena3D();if(!live||!canvas.current)return;
      const cv=canvas.current;renderer=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,2.0));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
      scene=new T.Scene();const camera=new T.PerspectiveCamera(37,1,.1,15);
      scene.add(new T.HemisphereLight('#eef5fa','#69685b',2.35));
      const key=new T.DirectionalLight('#fff2d8',3.2);key.position.set(2,5,-4);scene.add(key);
      const fill=new T.DirectionalLight('#a6c9db',.95);fill.position.set(-2,2,4);scene.add(fill);
      const floor=new T.Mesh(new T.CircleGeometry(1.3,48),new T.MeshStandardMaterial({color:'#364341',roughness:.88,transparent:true,opacity:.5}));floor.rotation.x=-Math.PI/2;floor.position.y=-.01;scene.add(floor);
      kit=H.makeHumanKit(assets);model=kit.make({name:'',appearance:settings.current.selection});scene.add(model.root);
      const caseBody=new T.MeshStandardMaterial({color:'#a0a79d',roughness:.75,map:assets.nylonTex,normalMap:assets.nylonN,normalScale:new T.Vector2(.20,.20)}),caseTrim=new T.MeshStandardMaterial({color:'#343b39',roughness:.8}),caseAccent=new T.MeshStandardMaterial({color:'#b05549',roughness:.8});
      caseMesh=new T.Group();const make=(w,h,d,x,y,z,m)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);caseMesh.add(mesh);};
      make(.58,.32,.38,0,.17,0,caseBody);make(.6,.045,.40,0,.351,0,caseTrim);
      for(const x of [-.19,.19])make(.055,.36,.40,x,.17,0,caseTrim);
      make(.20,.012,.052,0,.382,0,caseAccent);make(.052,.012,.20,0,.382,0,caseAccent);
      make(.16,.045,.04,0,.20,-.218,caseTrim);scene.add(caseMesh);
      let w=0,h=0,last=0;
      const frame=t=>{
       if(!live)return;raf=requestAnimationFrame(frame);if(t-last<50||document.hidden)return;last=t;
       const size={w:cv.clientWidth,h:cv.clientHeight};if(!size.w||!size.h)return;
       if(w!==size.w||h!==size.h){w=size.w;h=size.h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
       const current=settings.current,med=current.category==='medkit',weapon=['pistol','auto','shotgun','scout'].includes(current.category)?current.category:null;
       caseMesh.visible=med;model.root.visible=!med;
       const angle=.48+Math.sin(t*.00036)*.16;
       if(med){camera.position.set(1.55,1.30,-2.0);camera.lookAt(0,.21,0);camera.fov=27;const med=arenaAppearance(current.selection).medkit;caseBody.color.set(med.body);caseTrim.color.set(med.trim);caseAccent.color.set(med.accent);caseMesh.rotation.y=angle;}
       else {const close=current.category==='helmet';camera.position.set(Math.sin(angle)*(close?.93:3.05),close?1.68:1.39,-Math.cos(angle)*(close?.93:3.05));camera.lookAt(0,close?1.615:.90,0);camera.fov=close?29:37;model.pose({preview:true,name:'',health:100,shield:0,aim:-Math.PI/2,weapon,appearance:current.selection,vx:0,vy:0,travel:0},t,false);}
       camera.updateProjectionMatrix();renderer.render(scene,camera);
       if(!cv.dataset.ready){cv.dataset.ready='true';setReady(true);}
      };raf=requestAnimationFrame(frame);
    }).catch(()=>{if(live)setReady(false);});
    return()=>{live=false;cancelAnimationFrame(raf);model?.dispose();kit?.dispose();scene?.traverse(o=>{if(o.isMesh){o.geometry?.dispose();o.material?.dispose?.();}});renderer?.dispose();renderer?.forceContextLoss();};
  },[]);
  return <div className="aa-model-preview">{!ready&&fallback}<canvas ref={canvas} data-testid="arena-model-preview" className={ready?'aa-model-canvas aa-model-ready':'aa-model-canvas'} aria-label="Actual 3D Arena appearance preview"/></div>;
}
