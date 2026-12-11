const scenes={
 1:['crimson-court','#e65663',true],
 2:['silver-court','#eddabd',true],
 3:['storm-altitude','#b4dfff'],
 4:['sunrise-clouds','#ffc390'],
 6:['launch-sky','#b596ff'],
 8:['ember-cavern','#ff723c'],
 9:['midnight-court','#7be9ff',true,'royal-car',6500],
 10:['olive-drive','#a5d37d',true],
 11:['pearl-court','#c5ecff',true],
 12:['obsidian-tunnel','#bbcddb',true],
 13:['sapphire-court','#6cbaff',true],
 14:['gold-palace','#ffd27a',true],
 15:['cherry-tunnel','#ff638d',true],
 16:['imperial-court','#dbb770',true],
 17:['moonlit-ocean','#cfb882',false,'royal-ship',7300],
 18:['storm-cliffs','#ab92ff'],
 19:['fire-canyon','#ff7b3f'],
 20:['royal-jungle','#f4ca6e'],
 21:['star-field','#efc47d'],
 22:['light-portal','#80d9ff'],
};
export function entranceCinema(ride){
 const scene=scenes[ride];
 if(!scene)return null;
 const [background,accent,road,film,duration]=scene;
 return {image:'/entrance-cinema/'+background+'.webp',accent,road:Boolean(road),
  film:film?'/entrance-cinema/'+film+'.mp4':null,duration};
}

export function entranceApproach(t){
 const distance=1/(1.03-.90*t);
 const x=.5+.026*t*t;
 const contact=.47+.36*Math.min(1.62,(distance-1)/4.9);
 const width=.11*distance;
 return {x,contact,width};
}
