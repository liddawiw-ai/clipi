// Original adult facial and garment contour functions in meter space.
// These only affect visible mesh vertices; no hitbox, position or combat changes.
import {ACTOR_SHOULDER_M} from './arena-world.mjs';
export function adultFacialPoint(x,y,z){
 const ax=Math.abs(x),side=x<0?-1:1;
 const g=(cx,cy,cz,sx,sy,sz)=>Math.exp(-((ax-cx)**2/sx+(y-cy)**2/sy+(z-cz)**2/sz));
 const jaw=g(.058,1.559,-.085,.00085,.00075,.0042);
 const chin=g(.024,1.536,-.123,.00072,.00026,.0015);
 const cheek=g(.064,1.625,-.116,.00056,.00033,.0012);
 const brow=g(.032,1.659,-.132,.00061,.00020,.0012);
 const nose=g(.008,1.624,-.157,.00016,.00065,.00038);
 const tip=g(.012,1.611,-.170,.00025,.00035,.00033);
 const temple=g(.072,1.673,-.065,.00065,.00042,.0019);
 const mouth=g(.012,1.568,-.151,.00065,.00016,.00055),mouthClose=(y<1.568?1:-1)*mouth*.0014;
 return [x+side*(.010*jaw+.0045*chin+.0054*cheek+.002*temple+.003*tip),y-.006*chin+.0025*cheek+mouthClose,z-.0065*chin-.004*jaw-.005*cheek-.007*brow-.0075*nose-.0025*tip];
}
export function adultTorsoPoint(x,y,z){
 const ax=Math.abs(x);if(ax>=.205||y<=1.00||y>=1.47)return[x,y,z];
 const chest=Math.exp(-((y-1.295)**2/.023+(ax-.075)**2/.012));
 const waist=Math.exp(-((y-1.045)**2/.009));
 const nx=x*(1-waist*.035);
 return [y>1.33?Math.max(-ACTOR_SHOULDER_M/2,Math.min(ACTOR_SHOULDER_M/2,nx)):nx,y,z+(z<-.035?-1:1)*chest*.016];
}
