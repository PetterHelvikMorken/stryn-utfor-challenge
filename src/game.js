
import { createRenderer } from './renderer.js';
import { createFallPose } from './fall-pose.js';

(()=>{'use strict';
const roster=[['Petter','dark blond',0,1],['Kristina','dark blond',0,1],['Olai','blond',10,1],['Ebba','blond',7,1],['Henny','blond',2,1],['Kåre','dark',0,1.1],['Lisa','dark blond',0,1.1],['Oskar','dark blond',12,1.1],['Astrid','dark',9,1.1],['Gustav','blond',5,1.1],['Solveig','blond',0,1.1],['Kristian','black',0,1.1],['Vilje','blond',6,1],['Hedvig','dark',4,1],['Martine','dark',1,1],['Malene','dark blond',0,1],['Peter','blond',0,1],['Sigurd','blond',7,1],['Ada','blond',5,1],['Oline','blond',1,1],['Birte','blond',0,1],['Tilde','blond',0,1],['Tore','grey',0,1],['Mette','grey',0,1]];
const $=id=>document.getElementById(id),sel=$('character');if(!sel.options.length)roster.forEach((c,i)=>{let o=document.createElement('option');o.value=i;o.textContent=c[0]+' · '+(c[2]?'Barn':'Voksen');sel.appendChild(o)});
const canvas=document.createElement('canvas');document.body.insertBefore(canvas,document.body.firstChild);const ctx=canvas.getContext('2d');let W=0,H=0,scale=1;function resize(){W=innerWidth;H=innerHeight;scale=Math.min(W/480,H/720);canvas.width=Math.round(W*Math.min(devicePixelRatio,2));canvas.height=Math.round(H*Math.min(devicePixelRatio,2));canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)}addEventListener('resize',resize);resize();
const LENGTH=900,colors=['#ec5e61','#24a4a1','#f2ae3f','#6c75cc','#c764a5','#68a85d'];let fallEntrySpeed=20;let worldX=0,speed=20,bestTime=Infinity,offTrack=false;let wobbleStart=-1;let running=false,chosen,progress=0,px=1.5,vx=0,input=0,elapsed=0,last=0,fall=0,cause='',fallAt=Infinity,kids=[],hindringer=[],fartsfaktor=1,treffTid=0,drag=null,camLean=0,particles=[];
// Sammenhengende S-kurver med roligere start og flere skarpe svingkombinasjoner.
function bend(z){let a=Math.max(0,Math.min(1,(z-38)/70));a=a*a*(3-2*a);return a*(8*Math.sin(z/48)+5*Math.sin(z/95+1.4)+2.5*Math.sin(z/27));}function hill(z){return -.24*z-1.8*Math.sin(z/78)-.75*Math.sin(z/31)}function rand(n){return (Math.sin(n*127.1+13.7)*43758.5453)%1}function height(c){return (c[2]?(.43+Math.min(c[2],12)*.038):1)*c[3]}
function project(x,y,z){let dz=z-progress+11;if(dz<=.2)return null;let xx=x-(bend(progress)+px)+camLean*.25, yy=y-(hill(progress)+5.7);let focal=Math.min(W*1.0,H*.8);let k=focal/dz;return [W*.5+xx*k,H*.52-yy*k,k]}
const gpuCanvas=document.createElement('canvas');gpuCanvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';canvas.after(gpuCanvas);
let renderer;
if (gpuCanvas.getContext('webgl2', {alpha:true, antialias:true})) {
 renderer=createRenderer(gpuCanvas);
} else {
 console.warn('WebGL 2 er ikke tilgjengelig; bruker enkel Canvas-grafikk.');
 gpuCanvas.remove();
 $('error').textContent='WebGL 2 er ikke tilgjengelig. Spillet bruker enklere grafikk.';
}
function poly(points,color){if(!renderer){const p=points.map(v=>project(...v));if(p.some(v=>!v))return;ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0],p[i][1]);ctx.closePath();ctx.fill();return;}if(points.some(p=>p[2]-progress+11<.25))return;for(let i=1;i<points.length-1;i++)renderer.triangle(points[0],points[i],points[i+1],color)}
function line(points,color,width){if(points.length<2)return;for(let i=0;i<points.length-1;i++){let a=points[i],b=points[i+1],w=width*.5;poly([[a[0]-w,a[1],a[2]],[a[0]+w,a[1],a[2]],[b[0]+w,b[1],b[2]],[b[0]-w,b[1],b[2]]],color)}}
function rect3(x,y,z,w,h,d,color){let a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y+h,z-d/2],e=[x-w/2,y+h,z-d/2];poly([a,b,c,e],color);poly([b,[x+w/2,y,z+d/2],[x+w/2,y+h,z+d/2],c],shade(color,.83));poly([e,c,[x+w/2,y+h,z+d/2],[x-w/2,y+h,z+d/2]],shade(color,1.15))}
function shade(hex,f){let n=parseInt(hex.slice(1),16);return '#'+[n>>16&255,n>>8&255,n&255].map(c=>Math.max(0,Math.min(255,Math.round(c*f))).toString(16).padStart(2,'0')).join('')}
function disk(x,y,z,r,color){let pts=[];for(let i=0;i<13;i++){let a=i*Math.PI*2/12;pts.push([x+Math.cos(a)*r,y+Math.sin(a)*r,z])}poly(pts,color)}
function flushGPU(){if(renderer)renderer.render(W,H,worldX-camLean*.25,hill(progress)+5.7,progress-11)}
// Avrundede 3D-kropper med bevegelige ledd. Bruker samme WebGL/Canvas-renderer.
function ellipsoid(x,y,z,rx,ry,rz,color){
 const rings=7,sides=12;
 for(let j=0;j<rings;j++){
  let t0=-Math.PI/2+j*Math.PI/rings,t1=-Math.PI/2+(j+1)*Math.PI/rings;
  for(let i=0;i<sides;i++){
   let a=i*2*Math.PI/sides,b=(i+1)*2*Math.PI/sides;
   const v=(t,u)=>[x+rx*Math.cos(t)*Math.cos(u),y+ry*Math.sin(t),z+rz*Math.cos(t)*Math.sin(u)];
   let shadeFactor=.82+.18*Math.cos(a-.6);
   poly([v(t0,a),v(t0,b),v(t1,b),v(t1,a)],shade(color,shadeFactor));
  }
 }
}
function posedEllipsoid(P,x,y,z,rx,ry,rz,color){
  const rings=8,sides=12;
  for(let j=0;j<rings;j++){
   const t0=-Math.PI/2+j*Math.PI/rings,t1=-Math.PI/2+(j+1)*Math.PI/rings;
   for(let i=0;i<sides;i++){
    const a=i*2*Math.PI/sides,b=(i+1)*2*Math.PI/sides;
    const v=(t,u)=>P(x+rx*Math.cos(t)*Math.cos(u),y+ry*Math.sin(t),z+rz*Math.cos(t)*Math.sin(u));
    poly([v(t0,a),v(t0,b),v(t1,b),v(t1,a)],shade(color,.85+.15*Math.cos(a-.6)));
   }
  }
}
function limb(a,b,r0,r1,color){
 const n=10,dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz)||1;
 let ux=dy/len,uy=-dx/len,uz=0;
 if(Math.hypot(ux,uy)<.01){ux=1;uy=0}
 let ul=Math.hypot(ux,uy);ux/=ul;uy/=ul;
 let vx=uy*dz/len,vy=-ux*dz/len,vz=(ux*dy-uy*dx)/len;
 let vl=Math.hypot(vx,vy,vz)||1;vx/=vl;vy/=vl;vz/=vl;
 const pt=(p,r,t)=>[p[0]+r*(ux*Math.cos(t)+vx*Math.sin(t)),p[1]+r*(uy*Math.cos(t)+vy*Math.sin(t)),p[2]+r*(uz*Math.cos(t)+vz*Math.sin(t))];
 for(let i=0;i<n;i++){let t=i*2*Math.PI/n,u=(i+1)*2*Math.PI/n;poly([pt(a,r0,t),pt(a,r0,u),pt(b,r1,u),pt(b,r1,t)],shade(color,.83+.17*Math.cos(t)))}
}
function skier(c,x,z,up=false,dramatic=0){
 if(up&&z-progress>75)return;
 let h=height(c),y=hill(z)+.11,coat=colors[roster.indexOf(c)%6];
 let hair={'blond':'#e8c66d','dark blond':'#9b7845','dark':'#382a25','black':'#191d26','grey':'#a6aab1'}[c[1]];
 // Hele figuren roteres som én sammenhengende kropp ved fall.
 // Vanlig kollisjon: sideveis velt. Kristian: forlengs salto, rulling og landing.
 const t=dramatic||0, kristian=dramatic>0&&c[0]==='Kristian';
 // Fall: miste balansen, treffe snøen, rulle i fart, bremse, sette seg opp.
 const rollingEnd=kristian?4.25:2.95;
 const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
 const sit=smooth((t-rollingEnd)/.85);
 const pose=createFallPose(t,kristian);
 const P=(a,b,d=0)=>{
   const p=pose(a,b,d);
   return [x+p[0]*h,y+p[1]*h,z+p[2]*h];
 };
 let step=up?Math.sin(elapsed*7+z*.08)*.20:Math.sin(elapsed*4)*.055;
 let roll=up?0:Math.max(-.14,Math.min(.14,vx*.035));
 // Kristian kjemper i seks sekunder for å holde seg på beina mens han fortsatt sklir.
 let wobble=!up&&c[0]==='Kristian'&&wobbleStart>=0&&!dramatic?Math.min(1,(elapsed-wobbleStart)/4):0;
 if(wobble){roll+=Math.sin(elapsed*12)*(.25+.5*wobble);step+=Math.sin(elapsed*17)*(.12+.38*wobble)}
 if(dramatic){roll=Math.sin(dramatic*8)*.16;step=Math.sin(dramatic*11)*.16}
 const torso=P(roll*.12,1.17,-.11-wobble*.22),neck=P(roll*.14,1.63,-.17-wobble*.34);
 // ski og støvler
 for(let side of [-1,1]){
  let foot=P(side*.18,.12,side*step);
  limb(P(side*.18,.035,side*step-.85),P(side*.18,.035,side*step+.85),.055*h,.055*h,side===1?'#d94b40':'#cc3d35');
  ellipsoid(foot[0],foot[1],foot[2],.13*h,.13*h,.20*h,'#253746');
  let knee=P(side*.18+roll*.07,.51,side*step*.5-.11);
  let hip=P(side*.17,.87);
  limb(hip,knee,.13*h,.115*h,'#283e59');limb(knee,foot,.12*h,.085*h,'#26384d');
 }
 // Jakke med rundere kropp og skuldre
 posedEllipsoid(P,roll*.12,1.17,-.11-wobble*.22,.31,.43,.22,coat);
 // Sømmer, glidelås og brystpanel på jakken
 limb(P(0,1.55,-.235),P(0,.89,-.235),.014*h,.012*h,'#dce6e7');
 limb(P(-.24,1.18,-.22),P(-.10,1.18,-.24),.013*h,.013*h,shade(coat,.62));
 limb(P(.10,1.18,-.24),P(.24,1.18,-.22),.013*h,.013*h,shade(coat,.62));
 ellipsoid(torso[0],P(0,1,0)[1],torso[2],.28*h,.13*h,.21*h,shade(coat,.72));
 ellipsoid(neck[0],neck[1],neck[2],.16*h,.12*h,.17*h,'#dce3e5');
 // Refleksstripe over skuldrene
 limb(P(-.31,1.46,-.13),P(.31,1.46,-.13),.022*h,.022*h,'#e3e9e4');
 for(let side of [-1,1]){
  let shoulder=P(side*.35+roll*.12,1.44,-.14-wobble*.2);
  let elbow=P(side*(.46+Math.sin(elapsed*6+side)*.055)+roll*.12,1.12,up?side*step:-.08);
  let hand=P(side*.49+roll*.1,.91,up?side*step*1.7:-.13);
  if(wobble){elbow=P(side*(.58+Math.sin(elapsed*19+side)*.23),1.25+Math.sin(elapsed*11+side)*.32,-.2);hand=P(side*(.75+Math.sin(elapsed*23+side)*.32),1.5+Math.sin(elapsed*15+side)*.38,-.25)}if(dramatic){elbow=P(side*(.52+Math.sin(dramatic*12)*.15*(1-sit)),1.55-.4*sit,0);hand=P(side*(.7+Math.cos(dramatic*15)*.2*(1-sit)),1.83-.85*sit,0)}
  limb(shoulder,elbow,.14*h,.11*h,coat);limb(elbow,hand,.105*h,.075*h,coat);
  ellipsoid(hand[0],hand[1],hand[2],.105*h,.12*h,.10*h,'#23374d');
  limb(hand,P(side*.64,.20,up?side*step*1.6:-.28),.024*h,.018*h,'#66747c');
 }
 let head=P(roll*.17,1.89,-.18);
 posedEllipsoid(P,roll*.17,1.89,-.18,.225,.27,.22,'#e9b995');
 posedEllipsoid(P,roll*.17,2.075,-.162,.23,.13,.225,hair);
 // Hår langs bakhodet, øre og en diskret luekant
 posedEllipsoid(P,roll*.17,2.0,.03,.20,.16,.055,hair);
 for(let side of [-1,1])posedEllipsoid(P,roll*.17+side*.225,1.875,-.18,.045,.075,.055,'#d9a989');
 limb(P(roll*.17-.22,2.03,-.18),P(roll*.17+.22,2.03,-.18),.022*h,.022*h,shade(hair,.78));
 // nese og ansikt for barna som kommer mot kameraet
 if(up){
  ellipsoid(head[0],head[1]-.015*h,head[2]-.255*h,.062*h,.072*h,.055*h,'#dca987');
  for(let side of [-1,1]){
   ellipsoid(head[0]+side*.10*h,head[1]+.045*h,head[2]-.242*h,.033*h,.035*h,.018*h,'#293442');
   limb([head[0]+side*.065*h,head[1]+.13*h,head[2]-.23*h],[head[0]+side*.15*h,head[1]+.13*h,head[2]-.21*h],.014*h,.014*h,shade(hair,.65));
  }
  limb([head[0]-.065*h,head[1]-.125*h,head[2]-.21*h],[head[0]+.065*h,head[1]-.125*h,head[2]-.21*h],.011*h,.011*h,'#a16b60');
 }
}
function tree(x,z){
 const y=hill(z), v=Math.abs(rand(z+x)), h=3.8+v*3.1, layers=6;
 limb([x,y,z],[x,y+h*.86,z],.14,.045,'#5b5148');
 for(let j=0;j<layers;j++){
  const level=j/(layers+1), base=y+h*(.12+level*.76), top=base+h*.26;
  const r=h*(.25-level*.18);
  for(let i=0;i<7;i++){
   const a=i*Math.PI*2/7,b=(i+1)*Math.PI*2/7;
   const uneven=.85+Math.abs(rand(x+z+j*13+i))*.3;
   const p=[x+Math.cos(a)*r*uneven,base,z+Math.sin(a)*r*uneven];
   const q=[x+Math.cos(b)*r,base+h*.025,z+Math.sin(b)*r];
   const tip=[x,top,z];
   poly([p,q,tip],i%2?'#244d3d':'#315c48');
   const snow=.28+Math.abs(rand(z+j*9+i))*.22;
   const s=[p[0]*.80+x*.20,p[1]+(top-p[1])*.20+.015,p[2]*.80+z*.20];
   const t=[q[0]*.80+x*.20,q[1]+(top-q[1])*.20+.015,q[2]*.80+z*.20];
   const mid=[x+(s[0]-x)*snow,base+(top-base)*(1-snow*.8)+.015,z+(s[2]-z)*snow];
   poly([s,t,mid],i%2?'#d7e5e6':'#f1f5f2');
  }
 }
}
function tegnHindring(h){let x=bend(h.z)+h.x,y=hill(h.z);if(h.type===0){ // snøhaug
poly([[x-.72,y,h.z-.65],[x+.72,y,h.z-.65],[x+.42,y+.75,h.z],[x-.3,y+.7,h.z]],'#d2e5ef');poly([[x-.3,y+.7,h.z],[x+.42,y+.75,h.z],[x+.72,y,h.z+.65],[x-.72,y,h.z+.65]],'#f8fdff');
}else if(h.type===1){ // granbarhaug
rect3(x,y,h.z,1.15,.43,.85,'#286d5d');rect3(x,y+.33,h.z,.8,.28,.65,'#39866a');
}else{ // rund trestubbe
rect3(x,y,h.z,.85,.65,.85,'#866449');disk(x,y+.7,h.z,.43,'#cba77b')}
}
function particleBurst(x,z){for(let i=0;i<18;i++){let a=Math.random()*Math.PI*2,sp=1+Math.random()*3;particles.push({x:bend(z)+x,z,y:hill(z)+.3,vx:Math.cos(a)*sp,vz:Math.sin(a)*sp,vy:2+Math.random()*3,t:0})}}
let mountainLayers;
function mountainLayer(seed,near){
 const w=768,h=320, layer=document.createElement('canvas');
 layer.width=w;layer.height=h;
 const context=layer.getContext('2d'),image=context.createImageData(w,h),ridge=new Float32Array(w);
 const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7+seed*74.7)*43758.5453;return v-Math.floor(v)};
 const noise=(x,y)=>{
  const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
  const sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
  const a=hash(ix,iy)*(1-sx)+hash(ix+1,iy)*sx;
  const b=hash(ix,iy+1)*(1-sx)+hash(ix+1,iy+1)*sx;
  return a*(1-sy)+b*sy;
 };
 for(let x=0;x<w;x++){
  const n=x/w;
  const peaks=.55*noise(n*6,0)+.29*noise(n*15,1)+.12*noise(n*40,2)+.04*noise(n*100,3);
  ridge[x]=h*((near?.83:.70)-(near?.55:.58)*peaks);
 }
 for(let x=0;x<w;x++){
  const top=ridge[x], slope=(ridge[Math.min(w-1,x+2)]-ridge[Math.max(0,x-2)])/4;
  for(let y=Math.max(0,Math.floor(top));y<h;y++){
   if(y<top)continue;
   const depth=(y-top)/(h-top);
   const broad=noise(x*.023+y*.008,y*.024);
   const detail=noise(x*.11+y*.035,y*.09);
   const grain=hash(x,y);
   const rock=Math.max(0,Math.min(1,(broad*.65+detail*.35+depth*.20-.53)*3.2));
   const illumination=Math.max(-20,Math.min(20,slope*9));
   const snow=225+illumination+(detail-.5)*16+(grain-.5)*8;
   const stone=126+illumination+(detail-.5)*38+(grain-.5)*12;
   const value=snow*(1-rock)+stone*rock;
   const haze=(near?.12:.35)+depth*.24;
   const i=(y*w+x)*4;
   image.data[i]=value*(1-haze)+193*haze;
   image.data[i+1]=(value+6)*(1-haze)+211*haze;
   image.data[i+2]=(value+10)*(1-haze)+220*haze;
   image.data[i+3]=255;
  }
 }
 context.putImageData(image,0,0);
 return layer;
}
function render(){if(renderer)renderer.clear();let sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#7eafcf');sky.addColorStop(.62,'#d3e8f2');sky.addColorStop(1,'#ffffff');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
if(!mountainLayers)mountainLayers=[mountainLayer(3,false),mountainLayer(8,true)];
function drawMountains(layer,y,h){const sourceWidth=Math.min(layer.width,layer.height*W/h);ctx.drawImage(layer,(layer.width-sourceWidth)/2,0,sourceWidth,layer.height,0,y,W,h)}
drawMountains(mountainLayers[0],H*.16,H*.60);
drawMountains(mountainLayers[1],H*.28,H*.49);
let sun=ctx.createRadialGradient(W*.78,H*.15,1,W*.78,H*.15,W*.33);sun.addColorStop(0,'#fffdf5a0');sun.addColorStop(1,'#fffdf500');ctx.fillStyle=sun;ctx.fillRect(0,0,W,H);
let far=Math.min(LENGTH,progress+145);for(let z=far;z>progress-10.5;z-=5){let z0=Math.max(progress-10.5,z-5),x=bend(z),x0=bend(z0),y=hill(z),y0=hill(z0);poly([[-90,y-.15,z],[90,y-.15,z],[90,y0-.15,z0],[-90,y0-.15,z0]],'#edf7fb');poly([[x-4.5,y,z],[x+4.5,y,z],[x0+4.5,y0,z0],[x0-4.5,y0,z0]],Math.floor(z/10)%2?'#e4f0f5':'#e9f4f8');poly([[x-4.1,y+.025,z],[x-2.55,y+.025,z],[x0-2.55,y0+.025,z0],[x0-4.1,y0+.025,z0]],'#c7dce7');for(let o of [-3.75,-3.07])line([[x+o,y+.04,z],[x0+o,y0+.04,z0]],'#89b2ca',.075)}
// Korte tverrstriper og piler gir farts- og helningsfølelse.
for(let z=Math.floor(far/12)*12;z>progress-6;z-=12){for(let side of [-1,1]){tree(bend(z)+side*(7+Math.abs(rand(z+side))*5),z);if(z-progress<95)tree(bend(z)+side*(14+Math.abs(rand(z+side+41))*9),z+4)}}
// snøreflekser og ujevne skispor
for(let z=Math.floor(far/9)*9;z>progress;z-=9){let x=bend(z),y=hill(z);for(let i=0;i<3;i++){let o=-1.5+i*1.7+rand(z+i)*.22;line([[x+o,y+.018,z],[x+o+.25,y+.018,z+1.5]],'#ffffff',.022)}}
for(let h of hindringer){if(h.z>progress-4&&h.z<far)tegnHindring(h)}
for(let p of particles){if(p.z>progress-6&&p.z<far)disk(p.x,p.y,p.z,.045,'#ffffff')}for(let k of kids){if(k.z>progress-4&&k.z<far)skier(k.c,bend(k.z)-3.35,k.z,true)}if(progress+110>LENGTH-12){let z=LENGTH-12,y=hill(z),x=bend(z);for(let s of [-1,1])rect3(x+s*4.4,y,z,.18,4,.18,'#e44d52');rect3(x,y+4,z,9,.65,.2,'#f8cb47')}
skier(chosen,bend(progress)+px,progress,false,fall);flushGPU();}
function start(){$('kristianBubble').style.display='none';$('kristianReplay').style.display='none';$('kristianHome').style.display='none';chosen=roster[+sel.value];running=true;wobbleStart=-1;progress=0;px=1.3;worldX=bend(0)+px;speed=20;offTrack=false;vx=0;elapsed=0;fall=0;fallEntrySpeed=20;cause='';input=0;fallAt=chosen[0]==='Kristian'?5+Math.random()*13:Infinity;camLean=0;particles=[];fartsfaktor=1;treffTid=0;hindringer=[];
if(chosen[0]!=='Kristian'){for(let z=125;z<LENGTH-45;z+=36+Math.random()*20){hindringer.push({z,x:-1.7+Math.random()*5.5,type:Math.floor(Math.random()*3),truffet:false})}}
kids=[];let childList=roster.filter(c=>c[2]);for(let z=65;z<LENGTH-25;z+=32)kids.push({z,c:childList[Math.floor(Math.random()*childList.length)],speed:1.5+Math.random()*.8});$('panel').style.display='none';$('hud').style.display='flex';$('steer').style.display='flex';$('hint').style.display='block';$('who').textContent=chosen[0];last=performance.now();requestAnimationFrame(loop)}
function end(msg,win){if(win){try{let key='stryn-v15-best-'+chosen[0];let old=Number(localStorage.getItem(key))||Infinity;if(elapsed<old){localStorage.setItem(key,elapsed.toFixed(2));msg+=' · NY PERSONLIG REKORD!'}else msg+=' · Personlig rekord: '+old.toFixed(2)+' s'}catch(e){}}running=false;$('kristianBubble').style.display='none';$('kristianReplay').style.display='none';$('kristianHome').style.display='none';$('panel').style.display='flex';$('hud').style.display='none';$('steer').style.display='none';$('hint').style.display='none';$('result').textContent=(win?'🏆 ':'❌ MISLYKKET · ')+msg;$('start').textContent='PRØV IGJEN'}
function loop(now){let dt=Math.min((now-last)/1000,.04);last=now;if(!running)return;elapsed+=dt;if(!fall){let adult=!chosen[2],steer=adult?16:20;
 // Ski glir videre i verdenskoordinater: løypen svinger, spilleren må styre etter.
 vx+=(input*steer-vx)*Math.min(1,dt*(adult?3.1:4.2));
 worldX+=vx*dt+(wobbleStart>=0?Math.sin(elapsed*10)*dt*.85:0);
 px=worldX-bend(progress);if(chosen[0]==='Kristian'){worldX+=(bend(progress)-worldX+1.5)*Math.min(1,dt*1.7);px=worldX-bend(progress)}
 camLean+=(vx-camLean)*Math.min(1,dt*2.5);
 offTrack=Math.abs(px)>4.25;
 let isKristian=chosen[0]==='Kristian';
 // Skrensing i brå svinger og dyp snø bremser, men gir aldri fall.
 let curvature=Math.abs(bend(progress+8)-2*bend(progress)+bend(progress-8))/64;
 let drift=Math.abs(px);
 let scrub=(Math.abs(input)*Math.abs(vx)*.016+curvature*speed*.13)*(adult?1:.65);
 let target=isKristian?26:(offTrack?Math.max(7,14-2*Math.max(0,drift-4.25)):Math.max(24,47-scrub*15));
 speed+=(target-speed)*Math.min(1,dt*(offTrack?2.2:.43));
 if(!isKristian&&Math.abs(px)>3.3&&!offTrack)speed-=dt*(adult?1.7:1.1);
 speed=Math.max(6,Math.min(48,speed));
 fartsfaktor+=(1-fartsfaktor)*Math.min(1,dt*.43);
 progress+=speed*fartsfaktor*dt;
 px=worldX-bend(progress);
 for(let h of hindringer){if(!h.truffet&&Math.abs(h.z-progress)<1.3&&Math.abs(px-h.x)<.9){h.truffet=true;fartsfaktor=Math.max(.3,fartsfaktor*.45);speed=Math.max(8,speed*.75);treffTid=elapsed;particleBurst(px,progress)}}
for(let k of kids){k.z-=k.speed*dt;if(Math.abs(k.z-progress)<1.3&&Math.abs(px+3.35)<(adult?.85:.53)){cause='collision';fall=.001;fallEntrySpeed=Math.max(22,speed);particleBurst(px,progress)}}if(chosen[0]==='Kristian'&&elapsed>=fallAt&&wobbleStart<0){wobbleStart=elapsed}if(wobbleStart>=0&&elapsed-wobbleStart>6){cause='Kristian';fall=.001;fallEntrySpeed=Math.max(22,speed);particleBurst(px,progress)}if(progress>=LENGTH-12&&chosen[0]!=='Kristian')end('Du kom deg i mål på '+elapsed.toFixed(2)+' sekunder!',true)}else{
 fall+=dt;
 // Fortsetter å skli og rulle nedover mens farten gradvis avtar.
 const stopAt=cause==='Kristian'?4.25:2.95;
 if(fall<stopAt){const fraction=Math.max(0,1-fall/stopAt);speed=fallEntrySpeed*Math.pow(fraction,.72);progress+=speed*dt;worldX=bend(progress)+px;
   if(Math.random()<.55)particleBurst(px,progress);
 }else speed=0;
 if(cause==='Kristian'&&fall>5.2){$('kristianBubble').style.display='block';if(fall>6.3){$('kristianReplay').style.display='block';$('kristianHome').style.display='block'}}
 else if(cause!=='Kristian'&&fall>5.0)end('Du krasjet i et barn!',false)
 }for(let p of particles){p.t+=dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;p.vy-=9.8*dt}particles=particles.filter(p=>p.t<1.3&&p.y>hill(p.z));
$('distance').textContent=Math.max(0,Math.round(LENGTH-12-progress))+' m til mål · '+Math.round(Math.atan2(hill(progress)-hill(progress+5),5)*180/Math.PI)+'° nedover · '+Math.round(speed*3.6)+' km/t · '+elapsed.toFixed(1)+' s'+(offTrack?' · LØSSNØ!':fartsfaktor<.8?' · Bremset!':'');render();if(running)requestAnimationFrame(loop)}
$('start').addEventListener('click',start);$('kristianReplay').addEventListener('click',start);$('kristianHome').addEventListener('click',()=>{running=false;fall=0;wobbleStart=-1;$('kristianBubble').style.display='none';$('kristianReplay').style.display='none';$('kristianHome').style.display='none';$('panel').style.display='flex';$('hud').style.display='none';$('steer').style.display='none';$('hint').style.display='none';$('result').textContent='';$('start').textContent='START Å GÅ PÅ SKI';});for(let [id,v] of [['left',-1],['right',1]]){let b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);input=v});b.addEventListener('pointerup',()=>input=0);b.addEventListener('pointercancel',()=>input=0)}addEventListener('keydown',e=>{if(['ArrowLeft','a','A'].includes(e.key)){input=-1;e.preventDefault()}if(['ArrowRight','d','D'].includes(e.key)){input=1;e.preventDefault()}});addEventListener('keyup',e=>{if(['ArrowLeft','ArrowRight','a','A','d','D'].includes(e.key))input=0});canvas.addEventListener('pointerdown',e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(drag!==null){input=Math.max(-1,Math.min(1,(e.clientX-drag)/35));drag=e.clientX}});canvas.addEventListener('pointerup',()=>{drag=null;input=0});$('instructions').textContent='Følg svingene i høy fart! Hold deg i skøytedelen, unngå barna i klassisksporet og kom raskest mulig i mål. Løssnø og skrensing bremser deg.';document.querySelector('small').innerHTML='Mobil: Dra fingeren mot venstre eller høyre, eller bruk pilknappene.<br>Datamaskin: Bruk piltastene ← → eller A/D.';
})();
